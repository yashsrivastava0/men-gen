"""Engine ports: one Protocol per structured call, over DOMAIN types (not wire models), plus the service and
hand-off ports. This is what decouples the engine from the call folders (prompt section 7, ADR 0014):

* each ``calls/<name>/`` folder ships an adapter implementing its port (spec + schema + prompt + mock +
  deterministic fallback, run through ``CallRunner``);
* the engine consumes the ports and uses the deterministic fallbacks as its test doubles.

Control flow stays in code: the model never chooses what to do next, it fills schemas (prompt 7).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Generic, Literal, Protocol, TypeVar

from pydantic import Field, JsonValue

from mde_compass.domain.brief import Brief
from mde_compass.domain.cards import Card, CardOption, CardType
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.claims import Claim, Statement
from mde_compass.domain.common import Basis, Status, Strict
from mde_compass.domain.events import InboundEvent, StoredEvent
from mde_compass.domain.interview import (
    AuditVerdict,
    FactEffect,
    FactType,
    InputMode,
    InterviewSummary,
    NeedState,
    PlanMode,
    PlannedBatch,
)
from mde_compass.domain.research import ResearchRequest, SearchHints
from mde_compass.domain.session import Mode, SessionRecord
from mde_compass.domain.situation import (
    DepthProfile,
    DomainHypothesis,
    GlossaryCandidate,
    SituationProfile,
)
from mde_compass.engine.feature_wire import FeaturesInput, FeaturesOutput
from mde_compass.engine.look_wire import LookInput, LookOutput
from mde_compass.engine.package_wire import (
    PackagePlanInput,
    PackagePlanOutput,
    PackageReviewInput,
    PackageReviewOutput,
    PackageSliceInput,
    PackageSliceOutput,
)
from mde_compass.engine.structure_wire import (
    ModuleInput,
    ModuleOutput,
    OutlineInput,
    OutlineOutput,
    ReviewInput,
    ReviewOutput,
)

_Out = TypeVar("_Out")

# --- the compact context every call receives (never the whole chat) -------------------------------


class SlotView(Strict):
    slot_id: str
    value: JsonValue = None
    state: Status = "empty"
    confidence: float = 0.0


class TurnLine(Strict):
    role: Literal["user", "assistant"]
    text: str


class TurnContext(Strict):
    """The situation profile and the Brief so far, as slot views, plus at most a few recent turns."""

    session_id: str
    tenant_id: str
    language: str = "en"
    mode: Mode = "guided"
    depth: DepthProfile = "standard"
    profile: SituationProfile | None = None
    slots: list[SlotView] = Field(default_factory=list)
    recent_turns: list[TurnLine] = Field(
        default_factory=list
    )  # at most config.gate.history_slice_turns
    pending_card: Card | None = None
    question_n: int = 0


# --- understand_turn --------------------------------------------------------------------------------

Intent = Literal[
    "answer",
    "greeting",
    "you_decide",
    "finish_with_defaults",
    "change_request",
    "question",
    "off_topic",
    "confirm",
    "negate",
    "price_or_time",
    "tech_choice",
    "unsafe",
    "stop",
    "other",
]


class SlotUpdate(Strict):
    slot_id: str
    value: JsonValue
    quote: str = ""  # the user's words that justify it (evidence); empty means "assumed"
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    basis: Literal["user_text", "voice", "assumed", "model_knowledge"] = "user_text"
    remove: bool = False  # explicit negation clears the slot


class TurnUnderstanding(Strict):
    intent: Intent = "other"
    slot_updates: list[SlotUpdate] = Field(default_factory=list)
    references: list[str] = Field(default_factory=list)  # apps the user likes ("like X")
    language: str = "en"
    safety_flags: list[str] = Field(
        default_factory=list
    )  # secret, injection, unsafe, declined_category
    ambiguous: list[str] = Field(default_factory=list)  # slot ids needing an either/or
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    # --- understand_turn v2 (build prompt 02): facts, coverage of the answer_spec, flags -----------------
    facts: list[ExtractedFact] = Field(default_factory=list)
    flags: list[UnderstandFlag] = Field(default_factory=list)
    glossary_terms: list[GlossaryCandidate] = Field(default_factory=list)
    contradicts: list[str] = Field(
        default_factory=list
    )  # ids of earlier facts a new fact conflicts with


UnderstandFlag = Literal[
    "vague", "new_topic", "contradiction", "off_topic", "pivot", "declined_category", "unsafe"
]


class ExtractedFact(Strict):
    """One atomic statement the interpreter found, with the user's verbatim words. The engine verifies the quote
    against the source text, assigns the FCT id and stores it; the model never decides what is trusted."""

    type: FactType
    statement: str
    quote: str = ""
    topics: list[str] = Field(default_factory=list)
    entities: list[str] = Field(default_factory=list)
    consumers: list[str] = Field(default_factory=list)
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    aspects: list[str] = Field(default_factory=list)  # "need_id:aspect" this statement answers
    effects: list[FactEffect] = Field(default_factory=list)
    corrects: str | None = None  # id of an earlier fact it clearly corrects (code checks the claim)


class NeedBrief(Strict):
    """A need as the planner and the interpreter see it: what a sufficient answer is and what is still missing."""

    need_id: str
    label: str
    sufficient: str
    aspects: list[str] = Field(default_factory=list)
    state: NeedState = "missing"
    missing_aspects: list[str] = Field(default_factory=list)
    impact: int = Field(default=3, ge=1, le=5)
    assumed_value: JsonValue = None


class AnswerFocus(Strict):
    """The exact question-and-answer pair being interpreted, planned around or rephrased."""

    card_id: str
    question: str
    intent: str = ""
    need_ids: list[str] = Field(default_factory=list)
    selected_labels: list[str] = Field(default_factory=list)  # a tap's chosen option labels
    answer_text: str = ""
    input_mode: InputMode = "text"


class Understander(Protocol):
    async def understand(
        self,
        ctx: TurnContext,
        text: str,
        *,
        input_mode: Literal["text", "voice"] = "text",
        focus: AnswerFocus | None = None,
        needs: list[NeedBrief] | None = None,
        fact_digest: str = "",
    ) -> TurnUnderstanding: ...


# --- write_card -------------------------------------------------------------------------------------


class CardRequest(Strict):
    frame_id: str
    slots: list[str]
    card_type: CardType
    option_source: Literal["document", "family", "model", "fixed"] = "model"
    hints: list[str] = Field(
        default_factory=list
    )  # typical features/roles from families.yaml, document quotes
    evidence: list[str] = Field(
        default_factory=list
    )  # user's words and document quotes to ground options
    must_confirm: bool = False
    avoid_labels: list[str] = Field(default_factory=list)  # options already shown (no repeats)


class CardDraft(Strict):
    """What the card writer returns; the engine validates it, then makes it a ``Card`` (id, progress)."""

    question: str
    why_we_ask: str = ""
    options: list[CardOption] = Field(default_factory=list)
    placeholder: str = ""
    language: str = "en"


class CardWriter(Protocol):
    async def write(self, ctx: TurnContext, request: CardRequest) -> CardDraft: ...


# --- situate ----------------------------------------------------------------------------------------


class SituationResult(Strict):
    profile: SituationProfile
    hypothesis: DomainHypothesis
    one_line_idea: str = ""


class Situator(Protocol):
    async def situate(
        self, ctx: TurnContext, *, user_text: str, statements: list[Statement] | None = None
    ) -> SituationResult: ...


# --- compile_text -----------------------------------------------------------------------------------


class ItemDescription(Strict):
    item_id: str  # a path in the ChangeSet grammar, e.g. "scope.FTR-004"
    text: str


class CompiledText(Strict):
    summary: str  # one line
    pitch: str
    descriptions: list[ItemDescription] = Field(
        default_factory=list
    )  # plain-language row descriptions


class Compiler(Protocol):
    async def compile(self, ctx: TurnContext, brief: Brief) -> CompiledText: ...


# --- seed_research ----------------------------------------------------------------------------------


class SeedResult(Strict):
    requests: list[ResearchRequest]
    hints: SearchHints = Field(default_factory=SearchHints)


class ResearchSeeder(Protocol):
    async def seed(self, ctx: TurnContext, brief: Brief) -> SeedResult: ...


# --- probe_handoff ----------------------------------------------------------------------------------

ProbeKind = Literal["research", "blueprint", "design"]


class ProbeGap(Strict):
    question: str  # what the canary could not decide
    slot_id: str | None = None
    fix: Literal["assume", "ask"] = "ask"
    suggested_value: JsonValue = None  # for fix == "assume": the value to propose for approval


class ProbeResult(Strict):
    kind: ProbeKind
    passed: bool
    gaps: list[ProbeGap] = Field(default_factory=list)
    plan: list[str] = Field(
        default_factory=list
    )  # queries / journeys+screens / tone+direction it produced


class Prober(Protocol):
    async def probe(self, ctx: TurnContext, kind: ProbeKind, brief: Brief) -> ProbeResult: ...


# --- answer -----------------------------------------------------------------------------------------


class AnswerResult(Strict):
    text: str
    language: str = "en"
    grounded_in: list[str] = Field(
        default_factory=list
    )  # slot ids / catalog keys the answer relied on
    declined: bool = False  # price, time or capability it must not invent


class Answerer(Protocol):
    async def answer(self, ctx: TurnContext, question: str) -> AnswerResult: ...


# --- interpret_change / make_variants ---------------------------------------------------------------


class ResolvedTarget(Strict):
    kind: Literal["section", "row", "slot", "feature", "assumption", "unknown"] = "unknown"
    id: str = ""  # section key, item path or id


class HistoryLine(Strict):
    turn_id: str
    role: Literal["user", "assistant"]
    text: str
    path: str | None = None  # the item this line produced (value history)
    value: JsonValue = None


class ChangeInput(Strict):
    text: str
    target: ResolvedTarget
    history_slice: list[HistoryLine] = Field(default_factory=list)
    reason: str = ""  # feedback reason chip, if any


class ChangeProposal(Strict):
    understood: bool
    ops: list[PatchOp] = Field(default_factory=list)
    clarification: str = ""  # a small either/or question when the target or intent is ambiguous
    options: list[str] = Field(default_factory=list)
    touches_locked: list[str] = Field(
        default_factory=list
    )  # paths of Locked items the ops touch (flagged)
    confidence: float = 0.0


class ChangeInterpreter(Protocol):
    async def interpret(
        self, ctx: TurnContext, change: ChangeInput, brief: Brief
    ) -> ChangeProposal: ...


class Variant(Strict):
    label: str
    value: JsonValue
    reason: str = ""
    basis: Basis = "suggestion"


class VariantSet(Strict):
    variants: list[Variant]  # exactly three, no near-duplicates


class VariantMaker(Protocol):
    async def variants(
        self, ctx: TurnContext, *, path: str, current: JsonValue, reason: str
    ) -> VariantSet: ...


# --- intake-side calls (deferred phase; ports defined so the engine can already depend on them) ------


class MergeResult(Strict):
    claims: list[Claim]
    conflicts: list[tuple[str, str]] = Field(default_factory=list)  # claim id pairs
    tbd: list[str] = Field(default_factory=list)  # open issues that become questions
    coverage: float = 1.0
    statement_count: int = 0
    needs_confirming: int = 0


class AmbiguityFinding(Strict):
    slot_id: str | None
    text: str
    kind: Literal["vague", "conflicting", "undefined"]


class ChunkReader(Protocol):
    async def read(
        self, ctx: TurnContext, *, chunk_text: str, source_id: str, pointer: str
    ) -> list[Statement]: ...


class ClaimMerger(Protocol):
    async def merge(
        self, ctx: TurnContext, statements: list[Statement], *, source_id: str
    ) -> MergeResult: ...


class AmbiguityScanner(Protocol):
    async def scan(self, ctx: TurnContext, brief: Brief) -> list[AmbiguityFinding]: ...


# --- the AI-planned interview (build prompt 02) -----------------------------------------------------


class PlanContext(Strict):
    """The working context of a planner call, already budgeted by ``engine.context_pack`` (never the transcript)."""

    project_card: str = ""
    fact_digest: str = ""
    needs_table: str = ""  # compact text of the needs, for calls that take a table (audit, compile)
    asked_list: str = ""
    last_qa: str = ""


class ClosingContext(Strict):
    """What the closing planner mode is built from (ADR 0016): short statements taken from the slots and the
    ledger, so the last question can offer this project's own candidates, not a generic list."""

    features: list[str] = Field(default_factory=list)  # the person's own features, by name
    suggested_features: list[str] = Field(
        default_factory=list
    )  # from the domain hypothesis: label as suggestions
    roles: list[str] = Field(default_factory=list)
    goals: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)


class LineBrief(Strict):
    """One open line of the checklist for the planner of the package talk (``catalog/checklist.yaml``)."""

    id: str  # N08
    what: str
    mark: str  # only_user | half_sure
    cost: int = Field(default=3, ge=1, le=5)  # how much is built wrong if we guess wrong
    look_for: str = ""


class PackageAsk(Strict):
    """What the package talk adds to a planner or auditor call (prompt 14, 3.1 and 3.2). Absent in the tier talk."""

    part: Literal["idea", "first", "second", "last", "more"] = "first"
    user_words: list[str] = Field(default_factory=list)  # everything the person wrote, verbatim
    lines: list[LineBrief] = Field(default_factory=list)  # open lines, the most expensive first
    closed: list[str] = Field(default_factory=list)  # line ids that are never asked again
    settled: list[str] = Field(default_factory=list)  # the same in words, with what was said
    features: list[str] = Field(
        default_factory=list
    )  # "first|later: name", once the card is answered
    refused: list[str] = Field(default_factory=list)
    unclear: list[str] = Field(default_factory=list)  # "Q-004 | the question | their answer"
    unclear_needs: dict[str, list[str]] = Field(default_factory=dict)  # card id -> its need ids


class PlanRequest(Strict):
    mode: PlanMode
    language: str = "en"
    context: PlanContext
    needs: list[NeedBrief] = Field(
        default_factory=list
    )  # open needs first; the planner serves these
    # the project's own vocabulary: words from the idea, the facts and the glossary
    project_terms: list[str] = Field(default_factory=list)
    want_min: int = Field(
        default=3, ge=0
    )  # questions wanted in the batch (code decides the numbers)
    want_max: int = Field(default=7, ge=0)
    group_min: int = Field(default=2, ge=1)
    group_max: int = Field(default=3, ge=1)
    remaining_budget: int = Field(default=12, ge=0)
    focus_needs: list[str] = Field(
        default_factory=list
    )  # replan / deepen / probe gaps: needs to work on
    focus: AnswerFocus | None = None  # followup and simplify: the exact pair
    missing_aspects: list[str] = Field(
        default_factory=list
    )  # followup: what the answer still lacks
    pivot_from: str | None = None  # replan after a pivot: the old category
    followup_depth: int = Field(default=1, ge=0)  # followup: the depth of the question to write
    style_notes: list[str] = Field(
        default_factory=list
    )  # frame style guides and examples for the needs
    next_card_n: int = Field(default=1, ge=1)  # the planner numbers its questions from here (Q-###)
    # ADR 0016: needs whose last answer was thin; the next batch's single call may fold a follow-up for them in
    followup_candidates: list[str] = Field(default_factory=list)
    structure_focus: bool = (
        False  # ADR 0017: medium and large bands ask for what decides the app's structure
    )
    closing: ClosingContext | None = None  # mode "closing" only
    package: PackageAsk | None = None  # the package talk only (D-282)


class PlanResult(Strict):
    batch: PlannedBatch
    used_fallback: bool = False  # a fallback is a failure: flagged, counted, zero in live batches
    repaired: bool = False
    reason: str = ""


class QuestionPlanner(Protocol):
    async def plan(self, ctx: TurnContext, request: PlanRequest) -> PlanResult: ...

    async def fallback(self, ctx: TurnContext, request: PlanRequest) -> PlanResult:
        """The flagged last-resort batch from the Needs Registry (``used_fallback=True``), for when every planned
        question was rejected. Never invented; follow-up and simplify modes return nothing."""
        ...


class AuditRequest(Strict):
    language: str = "en"
    cards: list[Card]
    project_terms: list[str] = Field(default_factory=list)
    needs_table: str = ""
    asked_list: str = ""
    package: PackageAsk | None = None  # the package talk only (D-282)


class AuditResult(Strict):
    verdicts: list[AuditVerdict]
    used_fallback: bool = False
    reason: str = ""


class QuestionAuditor(Protocol):
    async def audit(self, ctx: TurnContext, request: AuditRequest) -> AuditResult: ...


# --- decide_answers (ADR 0016): "you decide" for questions without a usable recommendation --------------------


class DecideOption(Strict):
    id: str
    label: str
    basis: str = ""  # the option's basis (typical, your_words, ...): the deterministic choice prefers "typical"


class DecideItem(Strict):
    card_id: str
    question: str
    card_type: str
    need_ids: list[str] = Field(default_factory=list)
    answer_spec: str = ""
    options: list[DecideOption] = Field(default_factory=list)
    recommended_id: str = ""  # the planner's own recommendation, when it made one
    must_confirm: bool = (
        False  # a risky need: the answer is listed for approval, never silently kept
    )


class DecideRequest(Strict):
    language: str = "en"
    project_card: str = ""
    fact_digest: str = ""
    hypothesis: str = ""
    items: list[DecideItem] = Field(max_length=12)


class Decision(Strict):
    card_id: str
    option_ids: list[str] = Field(default_factory=list)  # empty for an open question
    answer_text: str = ""  # open questions: the proposed answer in the person's language
    rationale: str = ""  # one line, shown in "We assumed"
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)


class DecideResult(Strict):
    decisions: list[Decision]
    used_fallback: bool = (
        False  # recommended option, first typical option, catalog default or hypothesis
    )
    reason: str = ""


class AnswerDecider(Protocol):
    async def decide(self, ctx: TurnContext, request: DecideRequest) -> DecideResult: ...


# --- the structure of the app (ADR 0017) ---------------------------------------------------------------


class OutlineResult(Strict):
    output: OutlineOutput
    used_fallback: bool = False  # the deterministic floor answered: a failure, counted
    reason: str = ""


class ModuleResult(Strict):
    output: ModuleOutput
    used_fallback: bool = False
    reason: str = ""


class ReviewResult(Strict):
    output: ReviewOutput
    used_fallback: bool = False
    reason: str = ""


class StructureOutliner(Protocol):
    async def outline(self, ctx: TurnContext, request: OutlineInput) -> OutlineResult: ...


class StructureModuleDrafter(Protocol):
    async def draft(self, ctx: TurnContext, request: ModuleInput) -> ModuleResult: ...


class StructureReviewer(Protocol):
    async def review(self, ctx: TurnContext, request: ReviewInput) -> ReviewResult: ...


class SummaryRequest(Strict):
    language: str = "en"
    previous: InterviewSummary
    new_facts_digest: str = ""  # one line per fact added since the summary was last refreshed
    through_fact_id: str = ""


class SummaryResult(Strict):
    summary: InterviewSummary
    used_fallback: bool = False


class SummaryUpdater(Protocol):
    async def update(self, ctx: TurnContext, request: SummaryRequest) -> SummaryResult: ...


class CompiledItem(Strict):
    """One Brief value the compiler derived from facts: a catalog path and the facts that support it."""

    path: str  # a slot id (``audience.segments``) or a list-section record path
    value: JsonValue
    fact_ids: list[str] = Field(default_factory=list)
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)


class FactPlacement(Strict):
    fact_id: str
    topic: str = ""
    consumers: list[str] = Field(default_factory=list)


class NotUsedFact(Strict):
    fact_id: str
    reason: str


class CompileRequest(Strict):
    language: str = "en"
    ledger: str  # the ENTIRE active fact ledger (never truncated), one line per fact
    needs_table: str = ""
    assumptions: list[str] = Field(default_factory=list)
    asked_list: str = ""
    qa_compact: str = ""
    sections: list[str] | None = (
        None  # per-section compile above the ceiling; None = the whole Brief
    )
    draft: str | None = None  # consistency pass: the assembled draft to reconcile


class BriefCompilation(Strict):
    items: list[CompiledItem] = Field(default_factory=list)
    placements: list[FactPlacement] = Field(default_factory=list)  # facts that go to domain_facts
    not_used: list[NotUsedFact] = Field(default_factory=list)
    summary: str = ""
    pitch: str = ""
    used_fallback: bool = False


class BriefCompiler(Protocol):
    async def compile_brief(
        self, ctx: TurnContext, request: CompileRequest
    ) -> BriefCompilation: ...


class RephraseRequest(Strict):
    card: Card
    mode: Literal["rephrase", "simplify"] = "rephrase"
    language: str = "en"
    project_terms: list[str] = Field(default_factory=list)  # the project's own vocabulary


class RephraseResult(Strict):
    question: str
    why_we_ask: str = ""
    options: list[CardOption] = Field(default_factory=list)
    examples: list[str] = Field(default_factory=list)  # placeholder hints for a text question
    used_fallback: bool = False


class QuestionRephraser(Protocol):
    async def rephrase(self, ctx: TurnContext, request: RephraseRequest) -> RephraseResult: ...


# --- the complete package (prompt 14, D-282) --------------------------------------------------------


@dataclass(frozen=True)
class CallResult(Generic[_Out]):
    """A validated answer, or the deterministic fallback of that call, flagged."""

    output: _Out
    used_fallback: bool = False
    reason: str = ""


class FeatureProposer(Protocol):
    async def propose(
        self, ctx: TurnContext, request: FeaturesInput
    ) -> CallResult[FeaturesOutput]: ...


class LookProposer(Protocol):
    async def propose(self, ctx: TurnContext, request: LookInput) -> CallResult[LookOutput]: ...


class PackagePlanner(Protocol):
    async def plan(
        self, ctx: TurnContext, request: PackagePlanInput
    ) -> CallResult[PackagePlanOutput]: ...


class PackageWriter(Protocol):
    async def write(
        self, ctx: TurnContext, request: PackageSliceInput
    ) -> CallResult[PackageSliceOutput]: ...


class PackageReader(Protocol):
    async def read(
        self, ctx: TurnContext, request: PackageReviewInput
    ) -> CallResult[PackageReviewOutput]: ...


@dataclass(frozen=True)
class Ports:
    """All call ports, injected into the engine. Tests use the deterministic fallbacks."""

    understander: Understander
    card_writer: CardWriter
    situator: Situator
    compiler: Compiler
    seeder: ResearchSeeder
    prober: Prober
    answerer: Answerer
    change_interpreter: ChangeInterpreter
    variant_maker: VariantMaker
    chunk_reader: ChunkReader
    claim_merger: ClaimMerger
    ambiguity_scanner: AmbiguityScanner
    # the AI-planned interview (build prompt 02)
    question_planner: QuestionPlanner
    question_auditor: QuestionAuditor
    summary_updater: SummaryUpdater
    brief_compiler: BriefCompiler
    question_rephraser: QuestionRephraser
    answer_decider: (
        AnswerDecider  # "you decide" for questions without a usable recommendation (ADR 0016)
    )
    # the structure of the app (ADR 0017)
    structure_outliner: StructureOutliner
    structure_drafter: StructureModuleDrafter
    structure_reviewer: StructureReviewer
    # the complete package (D-282)
    feature_proposer: FeatureProposer
    look_proposer: LookProposer
    package_planner: PackagePlanner
    package_writer: PackageWriter
    package_reader: PackageReader


# --- hand-off ---------------------------------------------------------------------------------------


class HandoffPort(Protocol):
    """Hands the approved Brief and its consumer views to the next agent. Silence never approves, so this
    is only ever called after Gate 1 approval of the current hash."""

    async def hand_off(
        self,
        *,
        session_id: str,
        version: int,
        brief_hash: str,
        views: dict[str, dict[str, JsonValue]],
    ) -> None: ...


# --- the service the API talks to -------------------------------------------------------------------


@dataclass(frozen=True)
class Caller:
    """Who is calling (dev auth headers). Tenant isolation is by ``tenant_id``."""

    tenant_id: str
    user_id: str
    roles: tuple[str, ...] = ()


class TurnResult(Strict):
    accepted: bool = True
    duplicate: bool = False
    events: list[StoredEvent] = Field(default_factory=list)


class CompassService(Protocol):
    """Everything the HTTP layer needs; implemented by ``mde_compass.engine.service.Service`` and by a
    scripted fake for API/UI tests. All methods are async and scoped to ``caller.tenant_id``."""

    async def create_session(
        self, caller: Caller, *, mode: Mode, locale: str, user_label: str
    ) -> SessionRecord: ...
    async def list_sessions(self, caller: Caller) -> list[SessionRecord]: ...
    async def get_session(self, caller: Caller, session_id: str) -> SessionRecord: ...
    async def handle_event(
        self, caller: Caller, session_id: str, event: InboundEvent
    ) -> TurnResult: ...
    async def list_outbound(
        self, caller: Caller, session_id: str, *, after_seq: int = 0, limit: int = 200
    ) -> list[StoredEvent]: ...
    async def get_brief(
        self, caller: Caller, session_id: str, version: int | None = None
    ) -> dict[str, JsonValue]: ...
    async def brief_view(
        self, caller: Caller, session_id: str, *, version: int | None = None
    ) -> dict[str, JsonValue]: ...
    async def package_page(
        self, caller: Caller, session_id: str, *, version: int | None = None
    ) -> dict[str, JsonValue]: ...
    async def package_document(
        self, caller: Caller, session_id: str, *, version: int | None = None
    ) -> dict[str, JsonValue]: ...
    async def brief_versions(
        self, caller: Caller, session_id: str
    ) -> list[dict[str, JsonValue]]: ...
    async def brief_diff(
        self, caller: Caller, session_id: str, *, from_version: int, to_version: int
    ) -> dict[str, JsonValue]: ...
    async def export_full(self, caller: Caller, session_id: str) -> dict[str, JsonValue]: ...
    async def structure_view(
        self, caller: Caller, session_id: str, *, language: str | None = None
    ) -> dict[str, JsonValue]: ...
    async def structure_outline(self, caller: Caller, session_id: str) -> dict[str, JsonValue]: ...
    async def structure_slice(
        self, caller: Caller, session_id: str, module_id: str
    ) -> dict[str, JsonValue]: ...
    async def qa_list(self, caller: Caller, session_id: str) -> dict[str, JsonValue]: ...
    async def history(
        self,
        caller: Caller,
        session_id: str,
        *,
        after_idx: int = 0,
        limit: int = 50,
        slot: str | None = None,
        q: str | None = None,
    ) -> dict[str, JsonValue]: ...
    async def provenance(
        self, caller: Caller, session_id: str, item_id: str
    ) -> dict[str, JsonValue]: ...
    async def gate(
        self, caller: Caller, session_id: str, event: InboundEvent
    ) -> dict[str, JsonValue]: ...
    async def handoff(self, caller: Caller, session_id: str) -> dict[str, JsonValue]: ...
    async def ingest_upload(
        self, caller: Caller, session_id: str, filename: str, data: bytes
    ) -> TurnResult: ...
    async def budget(self) -> dict[str, JsonValue]: ...
    async def calls(
        self, caller: Caller, session_id: str, *, limit: int = 30
    ) -> list[dict[str, JsonValue]]: ...
    async def decide_preview(self, caller: Caller, session_id: str) -> dict[str, Any]: ...

    async def reopen_slot(
        self, caller: Caller, session_id: str, slot_id: str, reason: str
    ) -> TurnResult:
        """The typed back-edge (docs 11 section 4): a later stage reopens ONE slot with a single targeted
        question, at most ``config.gate.max_back_edge_loops`` times per session, never a new interview.
        Optional: the default says the service has no such hook (the scripted API fake keeps it)."""
        raise NotImplementedError("this service has no back-edge hook")
