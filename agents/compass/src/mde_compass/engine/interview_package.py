"""The talk that ends in the complete package (prompt 14, 3.1 to 3.4; policy ``talk == "package"``).

Understand first, then compare what was said with the checklist (``question_lines``), then ask only what is expensive and
still open:

1. nothing is planned before the first message was understood (a line the person already answered is closed first);
2. a first batch of three or four: the feature card and the most expensive gaps;
3. a second batch, chosen again after the answers; it may be smaller or empty, it is never filled up;
4. one last question, only when an answer left something open;
5. the look batch, which is not counted.

Never more than ``package_hard`` counted questions, follow-ups and the last one included. The size is not asked and
changes nothing here. This module decides; ``InterviewController`` hands a turn over when ``active`` says so."""

from __future__ import annotations

import asyncio
import dataclasses
import json
import re
import time
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Literal, cast

from pydantic import JsonValue

from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.look import PARTS
from mde_compass.domain.brief import AssumptionRecord
from mde_compass.domain.cards import Card, CardOption
from mde_compass.domain.common import Provenance
from mde_compass.domain.events import BatchAnswer, CardEvent, Command, Notice, QuestionBatch
from mde_compass.domain.interview import (
    BatchGroup,
    BatchRecord,
    Fact,
    FactEffect,
    FactOrigin,
    PlanMode,
    PlannedBatch,
    PlannerMode,
    QaRecord,
    RejectedQuestion,
)
from mde_compass.engine import facts as facts_mod
from mde_compass.engine import interview_policy
from mde_compass.engine.feature_card import (
    FeatureDecisions,
    Named,
    build_feature_card,
    read_feature_card,
    same_or_part,
    sure_rows,
)
from mde_compass.engine.feature_wire import FeaturesInput
from mde_compass.engine.interview_support import (
    inputs_hash,
    next_card_number,
    project_card,
    text_of,
)
from mde_compass.engine.language import contains_phrase, normalize
from mde_compass.engine.look_cards import (
    LookAnswer,
    build_look_cards,
    more_colours,
    parts_needed,
    shown_keys,
    under_a_look_heading,
)
from mde_compass.engine.look_wire import LookInput
from mde_compass.engine.look_words import find_colours
from mde_compass.engine.ports import (
    LineBrief,
    PackageAsk,
    PlanContext,
    PlanRequest,
)
from mde_compass.engine.question_back import Box, asks_only, read_box
from mde_compass.engine.question_lines import (
    DEAR,
    OTHER_CASE,
    LineMark,
    is_refused,
    is_vague,
    lines_of,
    mark_lines,
    open_lines,
    other_cases,
    own_needs,
    refused_things,
    wants_us_to_decide,
)
from mde_compass.engine.question_package import (
    USUAL,
    Asked,
    PackageRules,
    card_covers,
    decided_by_card,
    hypothesis_words,
    unclear_text,
)
from mde_compass.engine.question_pipeline import PipelineResult, plan_validated
from mde_compass.engine.question_validators import ValidationContext, is_multi
from mde_compass.engine.slots import USER_GIVEN, is_blank
from mde_compass.engine.terms import extract_terms

if TYPE_CHECKING:  # pragma: no cover
    from mde_compass.engine.interview import AnswerItem, InterviewController
    from mde_compass.engine.ports import TurnUnderstanding
    from mde_compass.engine.service import _Turn

Part = Literal["idea", "first", "second", "last", "more"]
Outcome = Literal["asked", "scheduled", "done"]
_MODE: dict[str, PlanMode] = {
    "idea": "initial",
    "first": "initial",
    "second": "replan",
    "last": "followup",
    "more": "deepen",
}
UNCOUNTED = frozenset({"look"})
OWN_CARDS = frozenset({"features", "look"})  # cards this module reads itself
HALF_PAGE_WORDS = 75
DOCUMENT_WORDS = (
    230  # a page of text explains the app as a file does, also when it was typed or pasted
)
DOCUMENT_FACTS = 8  # that many statements from a document: the document explains the app
SOME_DOCUMENT_FACTS = 3
FULL_LIST = 5  # a document that names that many features gives the list
MAX_TEXTS = 60
MIN_GOOD = 2  # the first step is not left with fewer questions than this
MAX_VALUE = 300  # characters of one settled answer in the planner's list
_SENTENCES = re.compile(r"(?<=[.!?।\n])\s+")
_NAME_KEYS = ("name", "name_in_user_words", "label", "text", "city", "term", "country", "value")


def answer_statement(answer: str, question: str) -> str:
    """A chosen answer as a sentence of the Brief when no model wrote one: the answer first, then what was asked."""
    asked = " ".join(question.replace("[mock]", "").split())
    return f"{answer.strip()} (question: {asked})" if asked else answer.strip()


def plain_value(value: JsonValue) -> str:
    """A stored value as a person would write it: names and texts, never an id, a tier, a source or a date."""
    if isinstance(value, dict):
        named = next((value[k] for k in _NAME_KEYS if isinstance(value.get(k), str)), "")
        return str(named).strip()
    if isinstance(value, list):
        return ", ".join(dict.fromkeys(t for t in (plain_value(v) for v in value) if t))
    return "" if value is None else str(value).strip()


@dataclass
class _Planned:
    """The questions of one part, before they are stored."""

    result: PipelineResult
    request: PlanRequest
    cards: list[Card] = field(default_factory=list)


@dataclass
class _Back:
    """Something they asked us in the box of a card."""

    item: AnswerItem
    box: Box
    stays_open: bool


class PackageTalk:
    def __init__(self, controller: InterviewController) -> None:
        self.iv = controller

    # --------------------------------------------------------------------------------------- state
    def active(self, turn: _Turn) -> bool:
        """This talk is a package talk: what the stored talk says, else what the policy says."""
        if not self.iv.active:
            return False
        block = turn.brief.meta.interview
        if block is None or (block.talk == "tiers" and not turn.memory.qa):
            return bool(self.iv.policy.talk == "package")
        return block.talk == "package"

    def _set(self, turn: _Turn, **update: Any) -> None:
        turn.brief.meta.interview = self.iv.block(turn).model_copy(update=update)

    @staticmethod
    def _parts(turn: _Turn) -> set[str]:
        """The steps this talk already took (kept in the stored batches, so leaving and coming back changes nothing)."""
        return {b.inputs_hash.split(":", 1)[0] for b in turn.memory.batches if ":" in b.inputs_hash}

    def _user_lines(self, turn: _Turn) -> list[str]:
        lines = list(
            getattr(turn, "user_lines", None) or []
        )  # every message, when the service has them
        lines += [line.text for line in turn.transcript if line.role == "user"]
        lines.append(turn.original_text)
        return [x for x in lines if x.strip() and not read_box(x).only_asks]

    def texts(self, turn: _Turn, *, look: bool = False) -> list[str]:
        """Everything the person wrote, verbatim, oldest first: their messages and the words under a card. Never a
        sentence of ours, nor a message that only asks us something. What they said about the look (an app they like)
        says nothing about how THIS app works, so it comes only with ``look``."""
        out = self._user_lines(turn)
        for qa in turn.memory.qa:
            if qa.status != "answered" or (qa.card.origin == "look" and not look):
                continue
            if "N01" in lines_of(
                qa.card.need_ids
            ):  # what the app is about, chosen from our examples
                out.append(self._labels(qa))
            out.append(qa.custom_text or "")
            if isinstance(qa.answer, str) and not any(o.id == qa.answer for o in qa.card.options):
                out.append(qa.answer)
        kept: list[str] = []
        for text in (t.strip() for t in out):
            if not text or any(text in k for k in kept):
                continue
            kept = [k for k in kept if k not in text] + [text]
        return kept[-MAX_TEXTS:]

    def _known(self, turn: _Turn) -> list[str]:
        """``texts``, and the idea as we understood it when their own words do not name it (a file says it)."""
        texts = self.texts(turn)
        summary = turn.slots.get("idea.summary")
        if is_vague(texts) and summary is not None and summary.status in USER_GIVEN:
            return [text_of(summary.value), *texts]
        return texts

    @staticmethod
    def _labels(qa: QaRecord) -> str:
        ids = qa.answer if isinstance(qa.answer, list) else [qa.answer]
        by_id = {o.id: o.label.replace("[mock]", "").strip() for o in qa.card.options}
        return " / ".join(by_id[str(i)] for i in ids if str(i) in by_id)

    def taken(self, turn: _Turn, qa: QaRecord) -> str:
        """What we took ourselves where they left the answer to us."""
        for fact in reversed(turn.memory.active_facts()):
            if fact.qa_card_id == qa.card_id and fact.origin == "assumption":
                return fact.statement.removesuffix(answer_statement("", qa.card.question)).strip()
        return ""

    def _answer(self, turn: _Turn, qa: QaRecord) -> str:
        """``_said`` for the planner: a question left to us names what we took."""
        if qa.status == "you_decide" and (taken := self.taken(turn, qa)):
            return f"(they left it to us, we took: {taken})"
        return self._said(qa)

    def _said(self, qa: QaRecord) -> str:
        parts = [self._labels(qa), (qa.custom_text or "").strip()]
        if not any(parts) and isinstance(qa.answer, str):
            parts = [qa.answer]
        return " | ".join(p for p in parts if p) or {
            "skipped": "(skipped)",
            "you_decide": "(they left it to us)",
        }.get(qa.status, "(none of these)")

    def _document_facts(self, turn: _Turn) -> list[Fact]:
        return [f for f in turn.memory.active_facts() if f.origin == "document"]

    # ----------------------------------------------------------------------------------------- limits
    def _picked_just_build(self, turn: _Turn) -> bool:
        return any(q.card.id == "Q-001" and q.answer == "just_build" for q in turn.questions)

    def _measure(self, turn: _Turn) -> tuple[int, int]:
        """``(how many we aim for, how many at most)``, from how much the person told us. Never from a size."""
        p = self.iv.policy
        texts = self.texts(turn)
        if self._picked_just_build(turn) or wants_us_to_decide(texts):
            return p.package_decide_all, p.package_decide_all
        facts = len(self._document_facts(turn))
        if self._full_document(turn):
            return p.package_document[1], p.package_document[1]
        if facts >= SOME_DOCUMENT_FACTS or sum(len(t.split()) for t in texts) >= HALF_PAGE_WORDS:
            return p.package_half_page[1], p.package_half_page[1]
        return min(p.package_target, p.package_hard), p.package_hard

    def _full_document(self, turn: _Turn) -> bool:
        """The person explained the whole app: a file with enough statements, or a page of their own text."""
        return (
            len(self._document_facts(turn)) >= DOCUMENT_FACTS
            or sum(len(t.split()) for t in self.texts(turn)) >= DOCUMENT_WORDS
        )

    def limits(self, turn: _Turn) -> tuple[int, int]:
        """Fixed when the first question is prepared; until then what the words so far would give."""
        block = turn.brief.meta.interview
        if block is not None and self._parts(turn) and block.hard_cap:
            hard = int(self.iv.policy.package_hard)
            return min(block.target, hard), min(block.hard_cap, hard)
        return self._measure(turn)

    def committed(self, turn: _Turn) -> int:
        """Counted questions so far: every one that was ever on screen, also when a message answered it or another idea
        took its place, and those that wait. An edited answer is still the same question."""
        return len(
            {
                q.card_id
                for q in turn.memory.qa
                if q.card.origin not in UNCOUNTED
                and (q.asked_at is not None or q.status not in ("dropped", "superseded"))
            }
        )

    # --------------------------------------------------------------------------------------- reading
    def _slot_list(self, turn: _Turn, slot_id: str) -> list[str]:
        rec = turn.slots.get(slot_id)
        if rec is None or is_blank(rec.value) or rec.status not in USER_GIVEN:
            return []
        values = rec.value if isinstance(rec.value, list) else [rec.value]
        return [t for t in (text_of(v) for v in values) if t]

    def feature_record(self, turn: _Turn) -> QaRecord | None:
        found = [q for q in turn.memory.qa if q.card.origin == "features"]
        live = [q for q in found if q.status not in ("open", "dropped", "superseded")]
        return live[-1] if live else None

    def features(self, turn: _Turn) -> FeatureDecisions | None:
        """What became of the feature card; None while it is open or when a document gave the list."""
        record = self.feature_record(turn)
        return read_feature_card(record) if record is not None else None

    def refused(self, turn: _Turn) -> list[str]:
        known = [
            *self._slot_list(turn, "scope.must_not"),
            *self._slot_list(turn, "constraints.must_not"),
        ]
        decided = self.features(turn)
        known += [f.name for f in decided.refused] if decided else []
        return refused_things(self.texts(turn, look=True), known)

    def _unclear(self, turn: _Turn) -> list[QaRecord]:
        ids = self.iv.block(turn).followup_candidates
        found = [turn.memory.qa_for(i) for i in ids]
        asked_again = {
            q.parent_card_id for q in turn.memory.qa if q.status not in ("dropped", "superseded")
        }
        return [q for q in found if q is not None and q.card_id not in asked_again]

    def marks(self, turn: _Turn) -> list[LineMark]:
        """The 48 lines of the checklist as they stand now: for the planner, for the guesses, open points and look-ups
        of the package."""
        reopened = {x for q in self._unclear(turn) for x in lines_of(q.card.need_ids)[:1]}
        return mark_lines(
            texts=self._known(turn),
            slots=turn.slots.all(),
            qa=turn.memory.qa,
            reopened=reopened,
        )

    def _chosen_features(self, turn: _Turn) -> list[str]:
        decided = self.features(turn)
        if decided is None:
            return [f"first: {n}" for n in self._slot_list(turn, "scope.features")]
        out = [f"{f.decision}: {f.name}" for f in [*decided.first, *decided.later]]
        return [*out, *([f"in their words: {decided.own_words}"] if decided.own_words else [])]

    def _outright(self, turn: _Turn, marks: Sequence[LineMark]) -> set[str]:
        """The lines the person settled without being asked: they wrote it. A list of names (the kinds of people) settles
        who there is, not what each may do, and an answer to a question settles only what was asked
        (``question_package.Asked``)."""
        out: set[str] = set()
        for mark in marks:
            line = checklist().line(mark.id)
            if line is None or mark.asked_in != "questions" or not mark.closed or mark.cards:
                continue
            names = [
                s for s in line.slots if is_multi(s, self.iv.catalog) and self._slot_list(turn, s)
            ]
            if not names:
                out.add(mark.id)
        return out

    def _settled(self, turn: _Turn, marks: Sequence[LineMark]) -> list[str]:
        out: list[str] = []
        for mark in marks:
            if mark.asked_in != "questions" or not mark.closed:
                continue
            line = checklist().line(mark.id)
            asked = [
                self._answer(turn, q)
                for c in mark.cards
                if (q := turn.memory.qa_for(c)) is not None and q.status != "open"
            ]
            values = [
                plain_value(rec.value)
                for s in (line.slots if line else ())
                if (rec := turn.slots.get(s)) is not None and rec.status in USER_GIVEN
            ]
            # a tapped answer stands in the slot of its line as well: say it once
            said = [v for v in values if v and not any(v in a for a in asked)] + asked
            text = "; ".join(dict.fromkeys(v[:MAX_VALUE] for v in said if v))
            out.append(f"{mark.id} {mark.what}: {text or mark.why}")
        return out

    # -------------------------------------------------------------------------------------- planning
    def _line_briefs(self, turn: _Turn, marks: Sequence[LineMark], part: Part) -> list[LineBrief]:
        """The open lines for the planner: the dear ones, then the dear lines of which only one case was answered, and
        the cheap ones last."""

        def brief(m: LineMark, what: str = "", mark: str = "") -> LineBrief:
            line = checklist().line(m.id)
            look_for = line.look_for if line is not None else ""
            return LineBrief(
                id=m.id, what=what or m.what, mark=mark or m.mark, cost=m.cost, look_for=look_for
            )

        lines = [m for m in open_lines(marks) if (m.id == "N01") == (part == "idea")]
        cases = other_cases(marks, turn.memory.qa) if part in ("second", "more") else []
        return [
            *(brief(m) for m in lines if m.cost >= DEAR),
            *(
                brief(m, f"{m.what}, in another case than “{asked}”", OTHER_CASE)
                for m, asked in cases
            ),
            *(brief(m) for m in lines if m.cost < DEAR),
        ]

    def _hard_parts(self, turn: _Turn) -> str:
        """What the planner itself found hard about this app when it read the idea; nothing in the first step."""
        hyp = turn.brief.meta.hypothesis
        if hyp is None or not hyp.hard_parts or not self._parts(turn):
            return ""
        hard = "; ".join(hyp.hard_parts)
        return f"\nhard about this app (your own guess, before their answers): {hard}"

    def _request(
        self, turn: _Turn, part: Part, want: tuple[int, int], *, card_first: bool
    ) -> PlanRequest:
        """``card_first``: the feature card is being made for the same page. It takes a number, and the planner is told
        what stands on it for sure."""
        iv = self.iv
        texts, marks = self.texts(turn), self.marks(turn)
        unclear = self._unclear(turn) if part in ("second", "last", "more") else []
        briefs = self._line_briefs(turn, marks, part)
        shown = [
            q
            for q in turn.memory.qa
            if q.card.origin not in OWN_CARDS and q.status not in ("dropped", "superseded")
        ]
        document = facts_mod.digest(
            self._document_facts(turn), budget_tokens=iv.svc.config.context.fact_digest
        )
        sure = sure_rows(self._named(turn), turn.lang) if card_first else []
        context = PlanContext(
            project_card=self._card_text(turn) + self._hard_parts(turn),
            fact_digest=document,
            needs_table="",
            asked_list="\n".join(f"{q.card_id} | {q.status} | {q.card.intent}" for q in shown),
            last_qa="\n".join(
                f"{q.card_id} {q.card.question}\n  -> {self._answer(turn, q)}"
                for q in shown
                if q.status != "open"
            ),
        )
        return PlanRequest(
            mode=_MODE[part],
            language=turn.lang,
            context=context,
            needs=[],
            project_terms=sorted(iv._terms(turn)),
            want_min=want[0],
            want_max=want[1],
            group_min=1,
            group_max=1,
            remaining_budget=want[1],
            next_card_n=next_card_number(turn.asked_cards(), turn.memory.qa) + int(card_first),
            package=PackageAsk(
                part=part,
                user_words=texts,
                lines=briefs,
                closed=sorted(self._outright(turn, marks)),
                settled=self._settled(turn, marks),
                features=[*self._chosen_features(turn), *(f"{USUAL}{r}" for r in sure)],
                refused=self.refused(turn),
                unclear=[
                    unclear_text(q.card_id, q.card.question, q.custom_text or self._answer(turn, q))
                    for q in unclear
                ],
                unclear_needs={q.card_id: list(q.card.need_ids) for q in unclear},
            ),
        )

    def _vctx(self, turn: _Turn, request: PlanRequest) -> ValidationContext:
        ask = request.package
        assert ask is not None
        evidence, _ = self.iv._grounding(turn)
        said = "\n".join(ask.user_words)
        most = max(request.want_max, 1) * 2  # a batch that is too big is cut after it was judged
        shown = [
            q
            for q in turn.memory.qa
            if q.card.origin not in OWN_CARDS and q.status not in ("dropped", "superseded")
        ]
        ctx = ValidationContext.build(
            self.iv.catalog,
            request.project_terms,
            language=turn.lang,
            ledger_cards=[q.card for q in shown],
            config=self.iv.svc.config,
            user_text=said,
            evidence=[said, *evidence],
            batch_limit=most,
            package=PackageRules(
                closed=frozenset(ask.closed),
                asked=tuple(
                    Asked(
                        q.card_id,
                        tuple(lines_of(q.card.need_ids)),
                        q.card.question,
                        q.card.intent,
                    )
                    for q in shown
                ),
                refused=tuple(ask.refused),
                vague=ask.part == "idea",
                own_words=self._own_words(turn),
            ),
        )
        return dataclasses.replace(ctx, max_per_group=most)

    def _own_words(self, turn: _Turn) -> frozenset[str]:
        """The words of this app that the person did not write: the rows of their feature card and our picture of it."""
        decided = self.features(turn)
        rows = [f"{f.name} {f.sentence}" for f in decided.features] if decided else []
        words = frozenset(w for row in rows for w in extract_terms(row))
        return words | hypothesis_words(turn.brief.meta.hypothesis)

    async def _plan(
        self, turn: _Turn, part: Part, want: tuple[int, int], *, card_first: bool = False
    ) -> _Planned:
        """The questions of one step, checked by code and by the auditor."""
        ports = self.iv.svc.ports
        assert ports is not None
        request = self._request(turn, part, want, card_first=card_first)
        ctx = self.iv.svc._ctx(turn)
        result = await plan_validated(
            planner=ports.question_planner,
            auditor=ports.question_auditor,
            ctx=ctx,
            request=request,
            vctx=self._vctx(turn, request),
            policy=dataclasses.replace(self.iv.policy, fan_out=False),
            catalog=self.iv.catalog,
            statuses={},
            obligations=[],
            needs_table="",
            asked_list=request.context.asked_list,
        )
        cards = result.batch.cards()[: want[1]]
        if result.used_fallback and part != "last":
            cards = []  # no model: ``_fill_up`` decides whether a plain question is worth a place
        return _Planned(result, request, cards)

    @staticmethod
    def _beside_the_card(planned: _Planned, rows: Sequence[CardOption]) -> None:
        """The card and the questions were made at the same time: a question that a row of the finished card decides
        already goes away."""
        for card in list(planned.cards):
            row = decided_by_card(card, rows)
            if row:
                planned.cards.remove(card)
                planned.result.rejected.append(
                    RejectedQuestion(
                        card_id=card.id,
                        source="code",
                        reasons=[f"on_feature_card: the row “{row}” decides this already"],
                    )
                )

    async def _fill_up(
        self, turn: _Turn, part: Part, planned: _Planned, rows: Sequence[CardOption]
    ) -> None:
        """Plain questions, only when the talk could not begin otherwise: the first step is left with fewer than two
        good ones after the model was asked twice. Never one that their words, a row of the card or another question
        speaks about; fewer questions are better than empty ones. Later a step that finds nothing good asks nothing."""
        low, high = planned.request.want_min, planned.request.want_max
        want = {"idea": 1, "first": min(MIN_GOOD, high)}.get(part, 0) if low > 0 else 0
        missing = want - len(planned.cards)
        ports, ask = self.iv.svc.ports, planned.request.package
        if missing <= 0 or ports is None or ask is None:
            return
        served = {x for c in planned.cards for x in lines_of(c.need_ids)}
        free = [
            x
            for x in ask.lines
            if part == "idea"
            or (
                x.mark == "only_user"
                and x.id not in served
                and (line := checklist().line(x.id)) is not None
                and not card_covers(line, rows)
            )
        ]
        used = [c.id for c in planned.cards] + [r.card_id for r in planned.result.rejected]
        number = max([planned.request.next_card_n, *(int(i.rsplit("-", 1)[-1]) + 1 for i in used)])
        spare = await ports.question_planner.fallback(
            self.iv.svc._ctx(turn),
            planned.request.model_copy(
                update={
                    "want_max": missing,
                    "next_card_n": number,
                    "package": ask.model_copy(update={"lines": free}),
                }
            ),
        )
        cards = spare.batch.cards()[:missing]
        if cards:
            planned.cards.extend(cards)
            planned.result.used_fallback = True
            planned.result.reason = planned.result.reason or spare.reason

    def _features_input(self, turn: _Turn) -> FeaturesInput:
        """The person's words and the ten general groups. No kind of app and no list that belongs to one: the features
        come from what these people do."""
        return FeaturesInput(
            language=turn.lang,
            idea="\n\n".join(self._known(turn)),
            project_card=self._card_text(turn),
            documents="\n".join(f.quote or f.statement for f in self._document_facts(turn)),
            refused=self.refused(turn),
            groups=[],
            feature_questions=[],
            issues=[],
        )

    async def _feature_card(self, turn: _Turn, *, card_id: str) -> tuple[Card, bool]:
        ports = self.iv.svc.ports
        assert ports is not None
        built = await build_feature_card(
            ports.feature_proposer,
            self.iv.svc._ctx(turn),
            self._features_input(turn),
            card_id=card_id,
            named=self._named(turn),
        )
        return built.card, built.used_fallback

    @staticmethod
    def _given_features(turn: _Turn) -> list[tuple[Fact, list[JsonValue]]]:
        """Each statement of the person that names features, with the features it names."""
        out: list[tuple[Fact, list[JsonValue]]] = []
        for fact in turn.memory.active_facts():
            for effect in fact.effects:
                if effect.slot_id != "scope.features" or fact.origin == "assumption":
                    continue
                try:
                    value: JsonValue = json.loads(effect.value_json)
                except ValueError:
                    continue
                items = value if isinstance(value, list) else [value]
                out.append((fact, [i for i in items if plain_value(i)]))
        return out

    def _named(self, turn: _Turn) -> list[Named]:
        """The features the person named, each with their own words when these name nothing else."""
        quotes = {
            plain_value(items[0]).casefold(): fact.quote
            for fact, items in self._given_features(turn)
            if len(items) == 1
        }
        names = self._slot_list(turn, "scope.features")
        return [Named(n, quotes.get(n.casefold(), "")) for n in names]

    def _keep_every_feature(self, turn: _Turn) -> None:
        """The Brief joins features whose names begin alike ("Save contacts" went into "Save contracts"). What the person
        named as two things stays two things: one whose words are not all in another name comes back."""
        rec = turn.slots.get("scope.features")
        if rec is None or rec.status not in USER_GIVEN or not isinstance(rec.value, list):
            return
        values: list[JsonValue] = list(rec.value)
        for _, items in self._given_features(turn):
            for item in items:
                name = plain_value(item)
                if is_refused(name, self.refused(turn)):
                    continue
                if not any(same_or_part(name, plain_value(v)) for v in values):
                    values.append(item if isinstance(item, dict) else {"name": name})
        if len(values) > len(rec.value):
            turn.slots.write(
                "scope.features",
                values,
                state=rec.status,
                provenance=rec.provenance[-1],
                confidence=rec.confidence,
                turn_id=turn.turn_id,
            )
            self.iv.svc._rebuild(turn)

    def _card_text(self, turn: _Turn) -> str:
        card = project_card(turn.brief, turn.lang, turn.session.mode)
        return "\n".join(
            f"{k}: {text_of(v)}" for k, v in card.items() if k != "situation" and text_of(v)
        )

    def _store(
        self,
        turn: _Turn,
        kind: str,
        mode: PlannerMode,
        groups: list[BatchGroup],
        *,
        digest: str,
        started: float,
        result: PipelineResult | None = None,
        fallbacks: int = 0,
        status: Literal["open", "you_decide"] = "open",
    ) -> PlannedBatch:
        """One batch into the ledger. ``kind`` leads the hash: it says which step of the talk this was."""
        mem, iv = turn.memory, self.iv
        batch_id = mem.next_batch_id()
        groups = [
            g.model_copy(
                update={
                    "cards": [
                        c.model_copy(
                            update={"batch_id": batch_id, "group_id": g.id, "frame": "planned"}
                        )
                        for c in g.cards
                    ]
                }
            )
            for g in groups
            if g.cards
        ]
        batch = PlannedBatch(
            batch_id=batch_id,
            mode=mode,
            groups=groups,
            domain_hypothesis=result.batch.domain_hypothesis if result else None,
        )
        mem.add_batch(
            BatchRecord(
                id=batch_id,
                mode=mode,
                inputs_hash=f"{kind}:{len(mem.batches)}:{digest}"[:64],
                output=cast("dict[str, JsonValue]", batch.model_dump(mode="json")),
                accepted=[c.id for c in batch.cards()],
                rejected=result.rejected if result else [],
                verdicts=result.verdicts if result else [],
                used_fallback=fallbacks > 0,
                repaired=result.repaired if result else False,
                latency_ms=int((time.monotonic() - started) * 1000),
                created_at=iv._now(),
            )
        )
        if fallbacks:
            iv.count_fallback(turn, fallbacks)
        for card in batch.cards():
            mem.put_qa(
                QaRecord(
                    card_id=card.id,
                    batch_id=batch_id,
                    group_id=card.group_id,
                    mode=mode,
                    card=card,
                    status=status,
                    parent_card_id=card.parent_card_id,
                    answered_at=iv._now() if status != "open" else None,
                )
            )
        return batch

    def _show(self, turn: _Turn, batch: PlannedBatch) -> None:
        self.iv._emit_batch(turn, batch)
        self.iv.show_next(turn)
        self.iv.touch(turn)

    # ----------------------------------------------------------------------------------- the steps
    def _list_given(self, turn: _Turn) -> bool:
        """A document already gives the full list of features: the card would only repeat it."""
        return (
            self._full_document(turn) and len(self._slot_list(turn, "scope.features")) >= FULL_LIST
        )

    async def _ask_part(self, turn: _Turn, part: Part) -> bool:
        """One batch of counted questions. False when the step has nothing worth asking."""
        started = time.monotonic()
        target, hard = self.limits(turn)
        # the last question may take the one place kept above what we aim for
        room = (hard if part in ("last", "more") else target) - self.committed(turn)
        if room <= 0:
            return False
        card_first = part == "first" and self.iv.block(turn).features == "none"
        if card_first and self._list_given(turn):
            self._set(turn, features="answered")
            card_first = False
        low, high = {
            "idea": (1, 1),
            "last": (1, 1),
            "first": self.iv.policy.package_batches[0],
            "second": self.iv.policy.package_batches[1],
            "more": self.iv.policy.package_batches[1],
        }[part]
        high = min(high, room) - int(card_first)
        if part == "first":
            low = (
                0
                if target <= self.iv.policy.package_document[1]
                else min(low - int(card_first), high)
            )
        elif part in ("second", "last", "more"):
            low = 0
        feature: tuple[Card, bool] | None = None
        planned: _Planned | None = None
        number = next_card_number(turn.asked_cards(), turn.memory.qa)
        if card_first and high > 0:
            feature, planned = await asyncio.gather(
                self._feature_card(turn, card_id=f"Q-{number:03d}"),
                self._plan(turn, part, (low, high), card_first=True),
            )
        elif card_first:
            feature = await self._feature_card(turn, card_id=f"Q-{number:03d}")
        elif high > 0:
            planned = await self._plan(turn, part, (low, high))
        rows = feature[0].options if feature is not None else []
        if planned is not None:
            self._beside_the_card(planned, rows)
            await self._fill_up(turn, part, planned, rows)
            wording = planned.result.wording
            planned.result.rejected = [
                r.model_copy(update={"reasons": [*r.reasons, f"asked: “{wording[r.card_id]}”"]})
                if r.card_id in wording
                else r
                for r in planned.result.rejected
            ]
        t = self.iv.svc._t
        groups: list[BatchGroup] = []
        if feature is not None:
            groups.append(BatchGroup(id="G0", title=t(turn, "features.group"), cards=[feature[0]]))
            self._set(turn, features="asked")
        if planned is not None and planned.cards:
            title = next((g.title for g in planned.result.batch.groups if g.title), "")
            groups.append(
                BatchGroup(
                    id="G1", title=title or t(turn, "talk.group.questions"), cards=planned.cards
                )
            )
        hyp = planned.result.batch.domain_hypothesis if planned else None
        if hyp is not None:
            self.iv.svc._merge_hypothesis(turn, hyp)
        batch = self._store(
            turn,
            part,
            {"idea": "initial", "first": "initial", "second": "replan", "last": "followup"}.get(
                part, "deepen"
            ),  # type: ignore[arg-type]
            groups,
            digest=inputs_hash(planned.request) if planned else "",
            started=started,
            result=planned.result if planned else None,
            fallbacks=(planned.result.fallbacks if planned else 0)
            + int(feature is not None and feature[1]),
        )
        if not groups:
            return False
        if part == "last":
            self._set(turn, closing="asked")
        self._show(turn, batch)
        return True

    async def next_question(self, turn: _Turn) -> Outcome:
        """What the talk does next (the package side of ``InterviewController.next_question``)."""
        iv = self.iv
        self._drop_answered(turn)
        if turn.reshow_pending and iv.reshow_pending(turn):
            iv.touch(turn)
            return "asked"
        if not self._parts(turn):
            if not (isinstance(turn.event, Command) and turn.event.name == "prepare_questions"):
                from mde_compass.engine.interview import internal_event_id

                turn.internal = Command(
                    event_id=internal_event_id(turn.turn_id, "prepare_questions"),
                    name="prepare_questions",
                )
                return "scheduled"
            await self.prepare(turn)
            return "asked" if turn.state == "INTERVIEWING" else "done"
        if iv.show_next(turn):
            iv.touch(turn)
            return "asked"
        if iv.pending(turn):
            if iv.ui_mode(turn) != "answer_all":
                iv.reshow_pending(turn)
            iv.touch(turn)
            return "asked"
        return "asked" if await self._continue(turn) else "done"

    def _drop_answered(self, turn: _Turn) -> None:
        """A question on screen that a message has answered in the meantime goes away."""
        rest = [q for q in turn.memory.qa if q.status != "open"]
        said = self._outright(
            turn, mark_lines(texts=self._known(turn), slots=turn.slots.all(), qa=rest)
        )
        for qa in turn.memory.open_qa():
            lines = lines_of(qa.card.need_ids)
            if (
                qa.card.origin in OWN_CARDS
                or qa.parent_card_id
                or not lines
                or not said >= set(lines)
            ):
                continue
            turn.memory.put_qa(qa.model_copy(update={"status": "dropped"}))
            if qa.asked_at is not None:
                turn.answered.append((qa.card_id, "answered", {"dropped": True}))  # type: ignore[arg-type]

    async def prepare(self, turn: _Turn) -> None:
        """The first step: the message was understood, the lines it answers are closed, now choose."""
        iv = self.iv
        if self._parts(turn):  # the page came back and sent it again: what is open is still open
            if iv.pending(turn):
                iv.reshow_pending(turn)
            return
        iv.block(turn)
        turn.brief.meta.plan = iv.svc._plan(turn).model_copy(
            update={
                "interview_budget": iv.budget_name(turn)
            }  # older readers want it; nothing here uses it
        )
        target, hard = self._measure(turn)
        self._set(turn, talk="package", target=target, hard_cap=hard)
        self._keep_every_feature(turn)
        part: Part = "idea" if is_vague(self._known(turn)) else "first"
        if not await self._ask_part(turn, part) and not await self._continue(turn):
            iv.svc._derive_subcategory(turn)
            iv.svc._assume_defaults(turn)
            iv.svc._assume_required(turn)
            iv.svc._go(turn, "queue_empty", "SEEDING")
            return
        turn.state = "INTERVIEWING"

    def _tired(self, turn: _Turn) -> bool:
        """Everything in the last batch was skipped or left to us: they do not want more questions."""
        done = [q for q in turn.memory.qa if q.card.origin not in OWN_CARDS and q.batch_id]
        if not done:
            return False
        last = [q for q in done if q.batch_id == done[-1].batch_id]
        left = all(q.status in ("skipped", "you_decide") for q in last)
        return left or interview_policy.fatigue(self.iv._history(turn), self.iv.policy)

    async def _continue(self, turn: _Turn) -> bool:
        """A batch ended: choose again. True when something is on screen."""
        parts = self._parts(turn)
        if self.iv.person_finished(turn):
            return False
        if not self._tired(turn):
            order: list[Part] = []
            if "first" not in parts or self.iv.block(turn).features == "none":
                order.append("first")
            elif "second" not in parts and "more" not in parts:
                order.append("second")
            for part in order:
                if await self._ask_part(turn, part):
                    return True
            unclear = self._unclear(turn)
            if (
                unclear
                and self.iv.block(turn).closing == "none"
                and await self._ask_part(turn, "last")
            ):
                return True
        if self.iv.block(turn).look == "none":
            _, hard = self.limits(turn)
            if hard > self.iv.policy.package_decide_all and await self._ask_look(turn):
                return True
        self.iv.finish(turn, self.iv.block(turn).stop_reason or "coverage_reached", [])
        return False

    # -------------------------------------------------------------------------------------- answers
    async def on_answers(self, turn: _Turn, items: list[AnswerItem]) -> None:
        """Counted questions are read like any answer; the feature card and the look are read here."""
        block = self.iv.block(turn)
        items, backs = self._part_boxes(turn, items)
        read = await self._read_questions(
            turn, [i for i in items if i.card.origin not in OWN_CARDS], backs
        )
        questions = [q for q, _ in read]
        flags = (
            await self.iv.take_answers(turn, questions, [r for _, r in read]) if questions else {}
        )
        for item in items:
            if item.card.origin == "features":
                await self._take_features(turn, item, backs)
            elif item.card.origin == "look":
                self._take_look(turn, item)
        open_ids = list(block.followup_candidates)
        for item in questions:
            marks = set(flags.get(item.card.id, []))
            vague = bool(marks & (interview_policy.VAGUE_FLAGS | {"contradiction"}))
            typed = bool((item.custom_text or "").strip()) or item.action == "none"
            if vague and typed and item.card.depth == 0 and item.action != "you_decide":
                open_ids.append(item.card.id)
        self._set(turn, followup_candidates=list(dict.fromkeys(open_ids)))
        if any(i.card.origin == "followup" for i in questions) and block.closing == "asked":
            self._set(turn, closing="answered")
        waiting = any(q.status == "open" and q.card.origin == "look" for q in turn.memory.qa)
        if self.iv.block(turn).look == "asked" and not waiting:
            self._set(turn, look="answered")
        await self._answer_back(turn, backs)
        self.iv.touch(turn)

    # ----------------------------------------------------------------------------- they ask us something
    @staticmethod
    def _chosen(item: AnswerItem) -> bool:
        """They chose an option, or changed a row of the feature card (a page sends our own marks along)."""
        if isinstance(item.value, dict):
            ours = {o.id: o.decision for o in item.card.options}
            return any(k in ours and v != ours[k] for k, v in item.value.items())
        ids = item.value if isinstance(item.value, list) else [item.value]
        return any(o.id in [str(i) for i in ids] for o in item.card.options)

    def _typed(self, item: AnswerItem) -> str:
        """What they wrote themselves; a page without a box sends it as the value."""
        own = (item.custom_text or "").strip()
        if own or not isinstance(item.value, str) or self._chosen(item):
            return own
        return item.value.strip()

    def _part_boxes(
        self, turn: _Turn, items: Sequence[AnswerItem]
    ) -> tuple[list[AnswerItem], list[_Back]]:
        """The answers without what they ask us in the boxes, and what they ask."""
        out: list[AnswerItem] = []
        backs: list[_Back] = []
        for sent in items:
            qa = turn.memory.qa_for(sent.card.id)
            item = dataclasses.replace(sent, card=qa.card) if qa is not None else sent
            if item.action == "skip" and item.card.rephrased:
                item = dataclasses.replace(item, action="you_decide")  # they asked, then went on
            box = read_box(self._typed(item), item.card.question)
            if item.action in ("answer", "none") and box.asked:
                kept = self._asked_us(turn, item, box, backs)
                if kept is None:
                    continue
                item = kept
            out.append(item)
        return out, backs

    def _asked_us(
        self, turn: _Turn, item: AnswerItem, box: Box, backs: list[_Back]
    ) -> AnswerItem | None:
        """What is left of an answer when the question to us is taken out. None: nothing is, and the card stays open,
        explained once; it is the same question and counts once. Asked again, or sent with "decide the rest", it is
        left to us and stands as our guess."""
        if box.answer or self._chosen(item):
            own = item.value if self._chosen(item) or (item.custom_text or "").strip() else None
            if box.kind != "dont_know":
                backs.append(_Back(item, box, stays_open=False))
            return dataclasses.replace(item, value=own, custom_text=box.answer or None)
        ends = isinstance(turn.event, BatchAnswer) and turn.event.decide_rest
        if box.kind != "dont_know" and not item.card.rephrased and not ends:
            backs.append(_Back(item, box, stays_open=True))
            return None
        told = any(isinstance(e, Notice) and e.code == "simplified_decided" for e in turn.out)
        if box.kind != "dont_know" and not ends and not told:
            turn.notice("simplified_decided", self.iv.svc._t(turn, "notice.simplified_decided"))
        return dataclasses.replace(item, action="you_decide", value=None, custom_text=None)

    async def _read_questions(
        self, turn: _Turn, items: list[AnswerItem], backs: list[_Back]
    ) -> list[tuple[AnswerItem, TurnUnderstanding | None]]:
        """Counted answers with what the model reads in them. Where it reads nothing but a question to us, which no
        phrase of ours showed, that counts the same."""
        out: list[tuple[AnswerItem, TurnUnderstanding | None]] = []
        for item, reading in zip(items, await self.iv.read_answers(turn, items), strict=True):
            typed = self._typed(item)
            if reading is None or not typed or not asks_only(reading):
                out.append((item, reading))
                continue
            kept = self._asked_us(turn, item, Box("", typed), backs)
            if kept is not None:
                out.append((kept, (await self.iv.read_answers(turn, [kept]))[0]))
        return out

    async def _answer_back(self, turn: _Turn, backs: Sequence[_Back]) -> None:
        """Every question to us gets its answer: a question they did not understand is said again in plain words, the
        rest is answered from the card and from what the app is so far. Open cards come back with the form."""
        ports = self.iv.svc.ports
        if not backs or ports is None:
            return

        async def one(back: _Back) -> tuple[Card, str]:
            card, reworded = back.item.card, False
            if back.stays_open and back.box.kind == "explain" and card.origin not in OWN_CARDS:
                card, reworded = await self.iv.reword(turn, card, simpler=False)
            elif back.stays_open:
                card = card.model_copy(update={"rephrased": card.rephrased + 1})
            if reworded:
                return card, ""
            about = card if back.stays_open or back.box.kind != "answer" else None
            reply = await ports.answerer.answer(self.iv.about_card(turn, about), back.box.asked)
            return card, reply.text

        replies = await asyncio.gather(*(one(b) for b in backs))
        for back, (card, _) in zip(backs, replies, strict=True):
            qa = turn.memory.qa_for(card.id)
            if back.stays_open and qa is not None:
                turn.memory.put_qa(qa.model_copy(update={"card": card}))
                turn.reshow_pending = True
        for text in dict.fromkeys(text for _, text in replies if text):
            turn.say(text)

    async def read_edit(
        self, turn: _Turn, item: AnswerItem
    ) -> tuple[AnswerItem | None, TurnUnderstanding | None]:
        """An earlier answer sent again with other words. None when these words only ask us something: they get their
        answer and nothing else changes. The second value is the reading, when a model had to look."""
        box = read_box(self._typed(item), item.card.question)
        reading = None
        if not box.asked:
            if item.card.origin == "look" or not self._typed(item):
                return item, None
            words = item
            if (
                item.card.origin == "features"
            ):  # the rows are read by code, the words like a message
                words = dataclasses.replace(item, value=None)
            reading = (await self.iv.read_answers(turn, [words]))[0]
            if reading is None or not asks_only(reading):
                return item, reading
            box = Box("", self._typed(item))
        await self._answer_back(turn, [_Back(item, box, stays_open=False)])
        if not box.answer and not self._chosen(item):
            return None, None
        own = item.value if self._chosen(item) or (item.custom_text or "").strip() else None
        left = dataclasses.replace(item, value=own, custom_text=box.answer or None)
        if left.card.origin != "features" or not left.custom_text:
            return left, None
        words = dataclasses.replace(left, value=None)
        return left, (await self.iv.read_answers(turn, [words]))[0]

    def tap_understanding(self, item: AnswerItem) -> Any:
        """A chosen answer without words of their own needs no model: it is a statement about the app, and the text
        slot of its line (who pays) when the line has one. A second line the question touches is not settled by it."""
        from mde_compass.engine.ports import ExtractedFact, SlotUpdate, TurnUnderstanding

        card = item.card
        ids = item.value if isinstance(item.value, list) else [item.value]
        chosen = [o for o in card.options if o.id in [str(i) for i in ids]]
        if item.action != "answer" or (item.custom_text or "").strip() or not chosen:
            return None
        labels = [o.label.replace("[mock]", "").strip() for o in chosen]
        meaning = "; ".join(o.description for o in chosen if o.description)
        quote = " / ".join(o.label for o in chosen)
        question = card.question.replace("[mock]", "").strip()
        needs = own_needs(card.need_ids)
        updates = [
            SlotUpdate(slot_id=n, value=" / ".join(labels), quote=quote, confidence=0.9)
            for n in needs
            if (slot := self.iv.catalog.slots.get(n)) is not None
            and slot.value_schema.kind == "text"
        ]
        answer = " / ".join(labels) + (f": {meaning}" if meaning else "")
        statement = answer_statement(answer, question)
        fact = ExtractedFact(
            type="rule",
            statement=statement[:1000],
            quote=quote,
            topics=[n for n in needs if n.startswith("domain:")] or ["domain"],
            consumers=["all"],
            confidence=0.95,
            aspects=[f"{u.slot_id}:*" for u in updates],
            effects=[
                FactEffect(
                    slot_id=u.slot_id,
                    value_json=json.dumps(u.value, ensure_ascii=False),
                    mode="set",
                )
                for u in updates
            ],
        )
        return TurnUnderstanding(
            intent="answer", slot_updates=updates, facts=[fact], confidence=0.95
        )

    def _record(self, turn: _Turn, item: AnswerItem, *, card: Card | None = None) -> QaRecord:
        mem, now = turn.memory, self.iv._now()
        qa = mem.qa_for(item.card.id) or QaRecord(card_id=item.card.id, card=item.card)
        status = {"skip": "skipped", "you_decide": "you_decide"}.get(item.action, "answered")
        if item.ai_suggested and status == "answered" and not (item.custom_text or "").strip():
            status = "you_decide"  # our own proposal, sent back untouched, is not their decision
        out = mem.put_qa(
            qa.model_copy(
                update={
                    "card": card or qa.card,
                    "status": status,
                    "answer": item.value,
                    "custom_text": item.custom_text,
                    "input_mode": item.input_mode,
                    "answered_at": now,
                    "asked_at": qa.asked_at or now,
                }
            )
        )
        turn.answered.append(
            (item.card.id, status, {"value": item.value, "custom": item.custom_text})  # type: ignore[arg-type]
        )
        return out

    async def _take_features(self, turn: _Turn, item: AnswerItem, backs: list[_Back]) -> None:
        words = (item.custom_text or "").strip()
        understood = None
        if words:  # what they wrote under the card is read like a message, before the decisions are written
            understood = await self.iv._interpret(
                turn, dataclasses.replace(item, value=None, action="answer"), self.iv.statuses(turn)
            )
            if asks_only(understood):
                backs.append(_Back(item, Box("", words), stays_open=False))
                item, understood = dataclasses.replace(item, custom_text=None), None
        record = self._record(turn, item)
        if understood is not None:
            self.iv.ingest(
                turn, understood, sources=[words], source_ref=turn.turn_id, card=record.card
            )
        self.write_features(turn, record)
        self._set(turn, features="answered")

    def write_features(self, turn: _Turn, record: QaRecord) -> None:
        """The decisions into the ledger and the Brief: the features of the first version and for later, and what the
        person set to no. Left to us, the same is written as an assumption they can change."""
        decided = read_feature_card(record)
        iv, now, t = self.iv, self.iv._now(), self.iv.svc._t
        left = decided.left_to_us
        keep: list[JsonValue] = [
            {
                "name": f.name,
                "intent": f.sentence,
                "status": "in" if f.decision == "first" else "later",
                "priority": "must" if f.decision == "first" else "later",
            }
            for f in [*decided.first, *decided.later]
        ]
        names = {f.name.casefold() for f in decided.features}
        prev = turn.slots.get("scope.features")
        if prev is not None and prev.status in USER_GIVEN and isinstance(prev.value, list):
            keep += [
                v
                for v in prev.value
                if text_of(v)
                and text_of(v).casefold() not in names
                and not any(is_refused(text_of(v), [f.name]) for f in decided.features)
            ]
        no = [*self._slot_list(turn, "scope.must_not"), *(f.name for f in decided.refused)]
        rows: list[tuple[str, list[str], str, list[JsonValue]]] = [
            ("first", [f.name for f in decided.first], "scope.features", keep),
            ("later", [f.name for f in decided.later], "", []),
            (
                "no",
                [f.name for f in decided.refused],
                "scope.must_not",
                list(dict.fromkeys(no)),  # type: ignore[arg-type]
            ),
        ]
        origin: FactOrigin = "assumption" if left else "tap"
        for kind, labels, slot_id, value in rows:
            if not labels:
                continue
            text = ", ".join(labels)
            fact = turn.memory.add_fact(
                Fact(
                    id=turn.memory.next_fact_id(),
                    type="exclusion" if kind == "no" else "requirement",
                    statement=t(turn, f"features.fact.{kind}", names=text)[:1000],
                    quote="" if left else text[:500],
                    topics=["scope"],
                    consumers=["all"],
                    confidence=0.5 if left else 0.95,
                    status="active",
                    origin=origin,
                    source_ref=turn.turn_id,
                    qa_card_id=record.card_id,
                    effects=[
                        FactEffect(
                            slot_id=slot_id,
                            value_json=json.dumps(value, ensure_ascii=False),
                            mode="set",
                        )
                    ]
                    if slot_id and not left
                    else [],
                    created_at=now,
                    updated_at=now,
                )
            )
            if slot_id:
                turn.slots.write(
                    slot_id,
                    value,
                    state="assumed" if left else "confirmed",
                    provenance=Provenance(
                        type="model_knowledge" if left else "user_tap",
                        ref=fact.id,
                        quote="" if left else text[:300],
                        date=now,
                    ),
                    confidence=0.5 if left else 0.95,
                    turn_id=turn.turn_id,
                )
        if left and decided.first:
            turn.brief.assumptions.append(
                AssumptionRecord(
                    id=turn.brief.ids.allocate("ASM"),
                    claim=t(
                        turn, "features.fact.first", names=", ".join(f.name for f in decided.first)
                    ),
                    reason=t(turn, "decide.reason"),
                    basis="model_knowledge",
                    impact="high",
                    what_changes=t(turn, "features.changes"),
                    tier="Default",
                    provenance=[Provenance(type="model_knowledge", ref=record.card_id)],
                    confidence=0.5,
                    status="assumed",
                )
            )
        iv.svc._rebuild(turn)

    def _take_look(self, turn: _Turn, item: AnswerItem) -> None:
        """A look answer is kept as it is (option, own words, wish or rule); ``look_cards.read_look`` says what it
        means. It never becomes a fact of the Brief by itself."""
        qa = turn.memory.qa_for(item.card.id)
        card = (qa.card if qa else item.card).model_copy(update={"strength": item.strength})
        self._record(turn, item, card=card)

    # --------------------------------------------------------------------------------------- the look
    def said_about_look(self, turn: _Turn) -> list[str]:
        """The person's sentences that speak about how it shall look, verbatim."""
        cues = [normalize(w) for w in checklist().never_ask["look"]]
        out: list[str] = []
        for text in self.texts(turn, look=True):
            section = under_a_look_heading(text)
            for sentence in (s.strip() for s in _SENTENCES.split(text)):
                if not sentence:
                    continue
                norm = normalize(sentence)
                if (
                    sentence in section
                    or any(contains_phrase(norm, c) for c in cues)
                    or len(parts_needed([sentence])) < len(PARTS)
                    or find_colours([sentence]).named
                ):
                    out.append(sentence)
        return list(dict.fromkeys(out))[:20]

    def _look_input(self, turn: _Turn) -> LookInput:
        niche = turn.slots.get("audience.segments")
        full = self._full_document(turn)
        said = self.said_about_look(turn)
        parts = parts_needed(said)
        most = self.iv.policy.look_questions[0 if full else 1]
        return LookInput(
            language=turn.lang,
            project_card=self._card_text(turn) or "\n".join(self.texts(turn))[:2000],
            features=[f for f in self._chosen_features(turn) if f.startswith("first: ")][:20],
            niche=text_of(niche.value) if niche is not None else "",
            said_about_look=said,
            parts=parts[:most],
            # what a card on the main screen may show follows from their words and their answers
            words=self.texts(turn),
            answers=[
                f"{qa.card.question} -> {self._said(qa)}"
                for qa in turn.memory.qa
                if qa.status == "answered" and qa.card.origin not in ("look", "features")
            ],
        )

    async def _look_batch(
        self, turn: _Turn, *, status: Literal["open", "you_decide"]
    ) -> PlannedBatch | None:
        ports = self.iv.svc.ports
        assert ports is not None
        started = time.monotonic()
        request = self._look_input(turn)
        if not request.parts:
            self._set(turn, look="not_needed")
            return None
        numbers = iter(range(next_card_number(turn.asked_cards(), turn.memory.qa), 10_000))
        built = await build_look_cards(
            ports.look_proposer,
            self.iv.svc._ctx(turn),
            request,
            new_id=lambda: f"Q-{next(numbers):03d}",
            policy=self.iv.policy,
        )
        if not built.cards:
            self._set(turn, look="not_needed")
            return None
        batch = self._store(
            turn,
            "look",
            "replan",
            [BatchGroup(id="G9", title=self.iv.svc._t(turn, "talk.group.look"), cards=built.cards)],
            digest="",
            started=started,
            fallbacks=int(built.used_fallback),
            status=status,
        )
        self._set(
            turn,
            look="asked" if status == "open" else "answered",
            look_shown=[*self.iv.block(turn).look_shown, *built.shown],
        )
        return batch

    async def _ask_look(self, turn: _Turn) -> bool:
        batch = await self._look_batch(turn, status="open")
        if batch is None:
            return False
        self._show(turn, batch)
        return True

    async def look_more(self, turn: _Turn, card_id: str) -> None:
        """ "Show me others": four palettes unlike all shown so far take the place of the ones on the card. The batch goes
        out again under its own id, with the new options in it. On a card that is answered already the chosen option
        stays beside the new ones, so the answer keeps its meaning."""
        ports = self.iv.svc.ports
        qa = turn.memory.qa_for(card_id)
        if ports is None or qa is None or not qa.card.more or qa.status == "superseded":
            turn.notice(
                "edit_unavailable", self.iv.svc._t(turn, "notice.edit_unavailable"), warn=True
            )
            return
        shown = self.iv.block(turn).look_shown
        options = await more_colours(
            ports.look_proposer,
            self.iv.svc._ctx(turn),
            self._look_input(turn),
            shown=shown,
            new_id_prefix=f"pa{len(shown) + 1}",
        )
        if not options:
            turn.notice("nothing_more", self.iv.svc._t(turn, "notice.nothing_more_to_ask"))
            return
        best = next((o.id for o in options if o.recommended), None)
        chosen = [o for o in qa.card.options if qa.status == "answered" and o.id == qa.answer]
        kept = [o.model_copy(update={"recommended": False}) for o in chosen]
        card = qa.card.model_copy(
            update={
                "options": [*kept, *options],
                "you_decide": qa.card.you_decide.model_copy(update={"assumes": best}),
            }
        )
        turn.memory.put_qa(qa.model_copy(update={"card": card}))
        self._set(turn, look_shown=[*shown, *shown_keys(options)])
        self._send_again(turn, card)

    def _send_again(self, turn: _Turn, card: Card) -> None:
        """The batch of a card that changed, under the same id; one at a time the card itself as well."""
        same = [
            q
            for q in turn.memory.qa
            if q.batch_id == card.batch_id and q.status not in ("dropped", "superseded")
        ]
        shown = [q.card for q in same if q.status == "open" or q.card_id == card.id]
        record = next((b for b in turn.memory.batches if b.id == card.batch_id), None)
        if record is not None:
            stored = PlannedBatch.model_validate(record.output)
            groups = [
                g.model_copy(update={"cards": [c for c in shown if c.group_id == g.id]})
                for g in stored.groups
            ]
            turn.out.append(
                QuestionBatch(
                    batch_id=record.id,
                    mode=record.mode,
                    ui_mode=self.iv.ui_mode(turn),
                    groups=[g for g in groups if g.cards],
                    total=len(same),
                    answered=sum(q.status != "open" for q in same),
                    progress=self.iv._batch_progress(turn),
                )
            )
        if record is None or self.iv.ui_mode(turn) != "answer_all":
            turn.out.append(CardEvent(card=card))

    def look_answers(self, turn: _Turn) -> list[LookAnswer]:
        """The answered look cards, ready for ``look_cards.read_look`` (``words`` is for whoever numbers the sentences)."""
        out: list[LookAnswer] = []
        for qa in turn.memory.qa:
            if qa.card.origin != "look" or qa.status not in ("answered", "skipped", "you_decide"):
                continue
            out.append(
                LookAnswer(
                    card=qa.card,
                    value=qa.answer,
                    custom_text=qa.custom_text,
                    strength=qa.card.strength,
                    status=cast("Literal['answered', 'skipped', 'you_decide']", qa.status),
                )
            )
        return out

    # ---------------------------------------------------------------------------- ending and changing
    def finish(self, turn: _Turn, reason: str) -> None:
        """Stop asking. A question on screen is left to us (it stays in the ledger as a guess), one that waited unseen
        is dropped."""
        for qa in turn.memory.open_qa():
            if qa.asked_at is None:
                turn.memory.put_qa(qa.model_copy(update={"status": "dropped"}))
                continue
            record = turn.memory.put_qa(
                qa.model_copy(update={"status": "you_decide", "answered_at": self.iv._now()})
            )
            turn.answered.append((qa.card_id, "you_decide", None))
            if qa.card.origin == "features":
                self.write_features(turn, record)
                self._set(turn, features="answered")
        if self.iv.block(turn).look == "asked":
            self._set(turn, look="answered")
        if self.iv.block(turn).closing == "asked":
            self._set(turn, closing="answered")
        self._set(turn, stop_reason=reason, followup_candidates=[])
        self.iv.touch(turn)

    async def settle(self, turn: _Turn) -> None:
        """Before the Brief is compiled: a feature card or a look nobody was asked about is decided by us and stands in
        the ledger as "left to us", so the package never misses either."""
        if self.iv.svc.ports is None:
            return
        block = self.iv.block(turn)
        if block.features == "none":
            if self._list_given(turn):
                self._set(turn, features="answered")
            else:
                started = time.monotonic()
                number = next_card_number(turn.asked_cards(), turn.memory.qa)
                card, fell_back = await self._feature_card(turn, card_id=f"Q-{number:03d}")
                self._store(
                    turn,
                    "features",
                    "replan",
                    [
                        BatchGroup(
                            id="G0", title=self.iv.svc._t(turn, "features.group"), cards=[card]
                        )
                    ],
                    digest="",
                    started=started,
                    fallbacks=int(fell_back),
                    status="you_decide",
                )
                record = turn.memory.qa_for(card.id)
                assert record is not None
                self.write_features(turn, record)
                self._set(turn, features="answered")
        if self.iv.block(turn).look == "none":
            await self._look_batch(turn, status="you_decide")
        self.iv.touch(turn)

    async def ask_more(self, turn: _Turn) -> None:
        """ "Ask me more" within the eight; past them the package shows what is open."""
        iv = self.iv
        hard = int(iv.policy.package_hard)
        for qa in turn.memory.open_qa():
            if qa.asked_at is None:
                turn.memory.put_qa(qa.model_copy(update={"status": "dropped"}))
        if iv.pending(turn):
            iv.reshow_pending(turn)
            return
        self._set(turn, hard_cap=hard, stop_reason="")
        if self.committed(turn) < hard and await self._ask_part(turn, "more"):
            turn.state = "INTERVIEWING"
            return
        turn.out.append(
            Notice(code="nothing_more", text=iv.svc._t(turn, "notice.nothing_more_to_ask"))
        )

    def on_pivot(self, turn: _Turn) -> None:
        """Another idea: what is open is about the old one. The feature card and the look are made again, within what
        is left of the eight questions (``next_question`` goes on from here)."""
        for qa in turn.memory.open_qa():
            turn.memory.put_qa(qa.model_copy(update={"status": "dropped"}))
            if qa.asked_at is not None:
                turn.answered.append((qa.card_id, "answered", {"dropped": True}))  # type: ignore[arg-type]
        self._set(turn, features="none", look="none", closing="none", followup_candidates=[])
        block = self.iv.block(turn)
        if block.target < block.hard_cap:  # the new idea may use the place we keep back, never more
            self._set(turn, target=block.hard_cap)
        turn.reshow_pending = False

    async def on_edit(
        self, turn: _Turn, new: QaRecord, item: AnswerItem, understood: TurnUnderstanding | None
    ) -> None:
        """An earlier feature or look answer was changed: the decisions are read again, and so is what they now wrote
        under the card (``understood``; None when these words did not change)."""
        if new.card.origin == "features":
            words = (new.custom_text or "").strip()
            if understood is not None and words:
                self.iv.ingest(
                    turn, understood, sources=[words], source_ref=turn.turn_id, card=new.card
                )
            if isinstance(item.value, dict):  # only what was changed may be sent
                before = {f.id: f.decision for f in read_feature_card(new).features}
                turn.memory.put_qa(new.model_copy(update={"answer": {**before, **item.value}}))
            current = turn.memory.qa_for(new.card_id)
            assert current is not None
            self.write_features(turn, current)
        elif item.strength is not None:
            card = new.card.model_copy(update={"strength": item.strength})
            turn.memory.put_qa(new.model_copy(update={"card": card}))


__all__ = ["PackageTalk", "answer_statement", "plain_value"]
