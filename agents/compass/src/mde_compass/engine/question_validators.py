"""Code validators for planner questions (build prompt 02, sections 2.5 and 2.6; ADR 0015 point 6).

The model proposes questions; this module decides whether each may be shown. Every rule is a named issue code, so a
rejection can be explained, repaired once (the planner is told the codes) or dropped, but a rejected question is never
replaced by a canned one. Pure functions over ``Card`` and a frozen ``ValidationContext``; no I/O, no model.

Rules (code: meaning)

* ``empty_question`` / ``missing_intent``: text and intent are required (the intent is the duplicate key).
* ``no_project_term``: a non-universal question must contain a project term. Exempt: confirmation cards, and cards whose
  needs are all flagged ``universal`` in the catalog (for example "which languages").
* ``duplicate_id`` / ``duplicate_intent`` / ``duplicate_text``: against the whole ledger and the earlier questions of the
  batch. Same normalized intent is the primary key; then an overlapping need with normalized text similarity at or above
  ``InterviewPolicy.duplicate_similarity_min``; identical normalized text always. A follow-up is not a duplicate of its
  parent.
* ``unmapped_need``: every need id must be a catalog slot or ``domain:<topic>``.
* ``question_too_long`` / ``option_too_long``: policy word limits (Hindi gets the extra words card validation allows).
* ``options_not_distinct``, ``choose_one_options`` (exactly three distinct options, otherwise use an open prompt or a
  quick form), ``options_count`` (other card types), ``missing_examples`` (open prompts and quick forms need hints).
* ``option_basis`` (typical, document and own-words claims must be backed; reuses card validation), ``option_sets``.
* ``wrong_language`` (declared language and script), ``technology_question`` (``no_ask`` topics; a word the user used
  themselves is allowed), ``declined_option`` (a declined category or tier C capability offered as an option),
  ``leading_wording``, ``invented_number``, ``brand_name``, ``multiple_questions``, ``not_a_question`` (a choice card's
  hypothesis must be phrased as a question).
* ``too_many_recommended`` / ``recommended_not_allowed`` / ``recommended_without_reason``.
* ``type_fit``: a ``choose_one`` card whose needs all take a list (features, roles, apps, integrations, languages: the
  slot's own value kind is a list) is rejected: several answers can be true, so it must be ``pick_many`` with a
  custom input. A card with a ``domain:`` topic or a single-valued need is not judged (it asks a mechanic).
* ``necessity`` (ADR 0016, point 4): a planned question (not the closing one) must serve at least one OPEN need (missing
  or partial) that is worth asking: the catalog's ``ask_policy`` is ``ask``, or the need is ``must_confirm``, or the
  person already said something about it (partial), and its impact is at least ``NECESSITY_MIN_IMPACT``. A follow-up
  only needs a weak (open) need. A question about a ``domain:`` topic (a project-specific mechanic) is not judged, nor
  is one when no need statuses are given (``ValidationContext.statuses``). It is rejected when it serves only needs
  that are satisfied or assumed, or only ``infer`` needs nobody has said anything about, or only low-impact ones.
* ``too_many_open`` (batch): at most about one question in three may be an open prompt (a follow-up and a question
  about a ``universal`` need are not counted); the excess, least important first, is rejected. The share is
  ``ValidationContext.open_prompt_share`` (``1.0`` turns it off); ``build`` takes it from its argument, else from
  ``InterviewPolicy.open_prompt_share`` when the config has that field, else it is off. The product value is
  ``OPEN_PROMPT_SHARE``.
* ``closing_shape`` / ``closing_option_source`` / ``closing_suggestions`` (ADR 0016): the reserved last question is one
  ``priority`` card that serves ``scope.priority`` and ``goals.primary``, keeps its custom input, offers 3..8 options
  (``options_count``), every option is a candidate from the closing context (what the person said or what was assumed)
  or labelled ``suggestion``, at most two options are invented (outside every list), and at most
  ``closing_suggestion_cap`` options are suggestions (two, or ``max(2, 8 - stated)`` when the person named fewer than
  three features: the question is then completed from the suggested features). The project-term rule applies as everywhere.
* Batch only: ``over_batch_size``, ``over_group_size``.

The complete package (D-285, ``ValidationContext.package``) asks at most 8 questions, so its rules are stricter:

* ``swap_test``: put another app into the question; if it still fits it is generic and dropped. The code part counts the
  words of this app in the question and its answers: what the person typed, and the names of the features they chose
  (one in the question; two in all once they have written more than ``FEW_OWN_WORDS`` words of their own). What the
  question means is judged by the auditor. While the person has written so little, a question that stands in this app's
  situation (``stands_here``) is never dropped for being too general: nothing more special could be asked yet.
* ``closed_line``: a question must be about a line of the checklist that is still worth asking
  (``engine/question_checklist.py``). A line that was asked or told is closed, unless the question names what is still
  missing from it. It takes the place of ``necessity`` and ``type_fit``.
* ``no_effect``: the question must say what its answer changes in the package.
* ``duplicate_text`` also looks through other words: two questions that share most of their content words are one.
* ``choose_one`` has three to five ready answers. A card of the look batch (``origin == "look"``) is never judged here.

Batch level: ``validate_batch`` also reports; ``project_term_share``, ``cross_idea_overlap`` measure specificity and
diversity; ``coverage_issues`` checks under-asking (every must or high-impact need is covered, satisfied or assumed).
"""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field, replace
from difflib import SequenceMatcher
from itertools import combinations
from math import ceil
from typing import Literal

from mde_compass.catalog.loader import Catalog
from mde_compass.catalog.place_names import is_language_or_place
from mde_compass.config import CompassConfig, InterviewPolicy, QuestionPolicy
from mde_compass.domain.cards import Card
from mde_compass.domain.interview import AssumedInstead, NeedStatus, RejectedQuestion
from mde_compass.engine import cards as card_rules
from mde_compass.engine import question_checklist as checklist_mod
from mde_compass.engine.language import normalize
from mde_compass.engine.needs import expert_gap_obligations
from mde_compass.engine.ports import CardDraft, CardRequest, ClosingContext
from mde_compass.engine.terms import (
    contains_project_term,
    extract_terms,
    jaccard,
    own_words,
    stem,
    tokenize,
)
from mde_compass.safety.screen import declined_category, phrase_hits

IssueCode = Literal[
    "empty_question",
    "missing_intent",
    "no_project_term",
    "duplicate_id",
    "duplicate_intent",
    "duplicate_text",
    "unmapped_need",
    "question_too_long",
    "option_too_long",
    "options_not_distinct",
    "choose_one_options",
    "options_count",
    "missing_examples",
    "option_basis",
    "option_sets",
    "wrong_language",
    "technology_question",
    "declined_option",
    "leading_wording",
    "invented_number",
    "brand_name",
    "multiple_questions",
    "not_a_question",
    "too_many_recommended",
    "recommended_not_allowed",
    "recommended_without_reason",
    "over_batch_size",
    "over_group_size",
    "closing_shape",
    "closing_option_source",
    "closing_suggestions",
    "type_fit",
    "too_many_open",
    "necessity",
    "closed_line",
    "no_effect",
    "swap_test",
]

CHOICE_TYPES: frozenset[str] = frozenset({"choose_one", "look_signals", "confirm"})
"""Card types whose options are alternatives: only these may carry a recommended option."""
QUESTION_MARK_TYPES: frozenset[str] = frozenset(
    {"choose_one", "pick_many", "priority", "confirm", "look_signals"}
)
EXAMPLE_TYPES: frozenset[str] = frozenset({"open_prompt", "quick_form"})
DOMAIN_PREFIX = "domain:"
TEXT_COMPARE_CHARS = 300

PICK_MANY_MIN = 3
PICK_MANY_MAX = 8
"""A checklist or ranking offers 3 to 8 options (``choose_one`` has exactly 3). The card rules of the legacy frames
allow 2 to 14; a planned question is held to the tighter range."""
LIST_KINDS: frozenset[str] = frozenset({"enum_list", "text_list", "object_list", "locales"})
"""Slot value kinds that hold several values: several answers can be true for a need of such a kind."""
NECESSITY_MIN_IMPACT = 3
"""A question must serve an open need whose catalog impact is at least this (1 to 5): below it nothing downstream
changes enough to spend one of the person's few questions on it; the default is assumed and shown instead."""
NEED_OPEN_STATES: tuple[str, ...] = ("missing", "partial")
OPEN_PROMPT_SHARE = 1 / 3
"""At most this share of a batch may be open prompts (rounded up, at least one): the product is mostly tap-to-answer."""
_CALENDAR = (
    "Monday Tuesday Wednesday Thursday Friday Saturday Sunday "
    "January February March April May June July August September October November December"
)
OPEN_TYPES: frozenset[str] = frozenset({"open_prompt", "quick_form"})
SWAP_OWN_WORDS = 2
"""Different words of the person a question with its answers must use (fewer only when they gave fewer)."""
FEW_OWN_WORDS = 4
"""Up to so many own words the person has told us hardly more than the kind of app."""
SAME_MEANING = 0.6
"""Two questions that share this much of their content words ask the same thing in other words."""
SAME_LINE_MEANING = 0.4
"""The same for two questions about the same line of the checklist, their own words left out."""
MAIN_LINE = "purpose"
"""The line that says what the app is about: as long as nobody knows, a question about it can only be general."""

# The reserved last question (ADR 0016): what it serves and how it is shaped.
CLOSING_NEEDS: tuple[str, ...] = ("scope.priority", "goals.primary")
CLOSING_MIN_OPTIONS = 3
CLOSING_MAX_OPTIONS = 8
CLOSING_MAX_SUGGESTIONS = 2
"""Options a closing question may INVENT (outside every list of the closing context), labelled ``suggestion``."""
CLOSING_MIN_OWN_FEATURES = 3
"""With fewer own features than this the question may be completed from the suggested features."""
_QUESTION_MARKS = ("?", "？", "؟")

# Leading wording beyond card_rules.yaml: the question pushes the user toward an answer.
_LEADING_EXTRA: tuple[str, ...] = (
    "dont you think",
    "wouldnt you agree",
    "wouldnt you say",
    "isnt it true",
    "isnt it better",
    "everyone knows",
    "you should",
    "you must",
    "you surely",
    "no doubt",
    "undoubtedly",
    "without a doubt",
    "the only way",
    "the right way",
    "the proper way",
    "popular choice",
    "आपको चाहिए कि",
    "ज़ाहिर है",
)

# Technology and stack questions (catalog ``no_ask``): topic id -> trigger phrases. The catalog decides which
# topics are active; a topic without an entry here falls back to its own id as a phrase. A phrase made only of
# words the user used themselves is allowed (a "server" in a restaurant app, a "Python" course).
_TOPIC_PHRASES: dict[str, tuple[str, ...]] = {
    "stack_and_framework": (
        "tech stack",
        "technology stack",
        "framework",
        "react native",
        "flutter",
        "swiftui",
        "kotlin",
        "javascript",
        "typescript",
        "programming language",
        "cross platform",
        "native or hybrid",
        "टेक स्टैक",
        "फ्रेमवर्क",
    ),
    "hosting_and_database": (
        "database",
        "hosting",
        "cloud provider",
        "aws",
        "azure",
        "google cloud",
        "firebase",
        "supabase",
        "mysql",
        "postgres",
        "postgresql",
        "mongodb",
        "backend",
        "डेटाबेस",
        "होस्टिंग",
    ),
    "hex_colors": (
        "hex code",
        "hex color",
        "hex colour",
        "hex value",
        "color code",
        "colour code",
        "rgb",
    ),
    "legal_wording": (
        "terms and conditions",
        "privacy policy wording",
        "legal text",
        "legal wording",
        "disclaimer text",
        "terms of service wording",
    ),
    "database_tables_and_api_design": (
        "database schema",
        "table structure",
        "api design",
        "api endpoint",
        "api endpoints",
        "rest api",
        "graphql",
        "data model",
        "schema design",
    ),
}
_HEX_COLOR = re.compile(r"(?<![\w#])#[0-9A-Fa-f]{3,8}(?![\w])")


# ------------------------------------------------------------------------------------------ data types
@dataclass(frozen=True)
class Issue:
    code: IssueCode
    message: str
    ref: str = ""  # the conflicting question id, for duplicates

    def __str__(self) -> str:
        return f"{self.code}: {self.message}"


@dataclass(frozen=True)
class LedgerEntry:
    """What the validators remember of an earlier question."""

    card_id: str
    intent: str = ""
    need_ids: tuple[str, ...] = ()
    text: str = ""

    @classmethod
    def from_card(cls, card: Card) -> LedgerEntry:
        return cls(card.id, card.intent, tuple(card.need_ids), card.question)


@dataclass(frozen=True)
class ValidationContext:
    """Everything a question is checked against."""

    terms: frozenset[str]
    catalog: Catalog
    language: str = "en"
    ledger: tuple[LedgerEntry, ...] = ()  # every question asked so far
    planned: tuple[LedgerEntry, ...] = ()  # accepted questions of the batch being validated
    policy: InterviewPolicy = field(default_factory=InterviewPolicy)
    questions: QuestionPolicy = field(default_factory=QuestionPolicy)
    user_text: str = ""  # the user's own words (own-words claims, language and brand checks)
    evidence: tuple[str, ...] = ()  # document quotes: what a ``your_document`` option may rest on
    hints: tuple[
        str, ...
    ] = ()  # typical labels from families.yaml: what a ``typical`` option may rest on
    batch_limit: int | None = (
        None  # most questions this batch may hold (None: the largest policy batch)
    )
    max_per_group: int | None = None  # None: the policy's group size
    # closing question: the person's own candidates and the suggested features (both empty: unchecked)
    closing_candidates: tuple[str, ...] = ()
    closing_suggested: tuple[str, ...] = ()
    closing_max_suggestions: int = CLOSING_MAX_SUGGESTIONS  # options that are not the person's own
    # the most of a batch that may be open prompts (1.0 turns the cap off)
    open_prompt_share: float = 1.0
    # the state of every need (``engine.needs.compute``): what the necessity rule judges against (empty: not judged)
    statuses: Mapping[str, NeedStatus] = field(default_factory=dict)
    # the complete package: the marks of the checklist lines and what the ledger alone shows; ``reopened`` are the needs
    # the one last question may come back to
    package: bool = False
    marks: Mapping[str, str] = field(default_factory=dict)
    shown_marks: Mapping[str, str] = field(default_factory=dict)
    reopened: frozenset[str] = frozenset()
    chosen: tuple[
        str, ...
    ] = ()  # the names of the features chosen on the card: this app's words too

    @property
    def few_words(self) -> bool:
        return len({stem(t) for t in self.terms}) <= FEW_OWN_WORDS

    @property
    def vocabulary(self) -> frozenset[str]:
        """The words of this app: what the person typed, and the features they chose."""
        return self.terms | own_words(self.chosen)

    @classmethod
    def build(
        cls,
        catalog: Catalog,
        terms: Iterable[str],
        *,
        language: str = "en",
        ledger_cards: Iterable[Card] = (),
        config: CompassConfig | None = None,
        user_text: str = "",
        evidence: Iterable[str] = (),
        hints: Iterable[str] = (),
        batch_limit: int | None = None,
        closing: ClosingContext | None = None,
        open_prompt_share: float | None = None,
        statuses: Mapping[str, NeedStatus] | None = None,
    ) -> ValidationContext:
        cfg = config or CompassConfig()
        # the cap on open prompts is a policy knob: an explicit argument wins, then ``InterviewPolicy.open_prompt_share``
        # when the config has it (one third in the product, see ``OPEN_PROMPT_SHARE``), else no cap
        share = (
            open_prompt_share
            if open_prompt_share is not None
            else float(getattr(cfg.interview, "open_prompt_share", 1.0))
        )
        return cls(
            terms=frozenset(terms),
            catalog=catalog,
            language=language,
            ledger=tuple(LedgerEntry.from_card(c) for c in ledger_cards),
            policy=cfg.interview,
            questions=cfg.questions,
            user_text=user_text,
            evidence=tuple(evidence),
            hints=tuple(hints),
            batch_limit=batch_limit,
            closing_candidates=closing_candidates(closing),
            closing_suggested=closing_suggested(closing),
            closing_max_suggestions=closing_suggestion_cap(closing),
            open_prompt_share=share,
            statuses=dict(statuses or {}),
        )

    def effective_batch_limit(self) -> int:
        if self.batch_limit is not None:
            return max(0, self.batch_limit)
        p = self.policy
        return max(p.quick_first_batch[1], p.standard_first_batch[1], p.thorough_batch[1])

    def effective_group_limit(self) -> int:
        return (
            self.max_per_group
            if self.max_per_group is not None
            else self.policy.questions_per_group[1]
        )


@dataclass(frozen=True)
class BatchValidation:
    accepted: list[Card]
    rejected: list[RejectedQuestion]
    issues: dict[str, list[Issue]] = field(
        default_factory=dict
    )  # card id -> its issues (rejected cards only)

    @property
    def accepted_share(self) -> float:
        total = len(self.accepted) + len(self.rejected)
        return len(self.accepted) / total if total else 1.0


# -------------------------------------------------------------------------------------------- helpers
def _words(text: str) -> int:
    return len(text.split())


def _is_known_need(need_id: str, catalog: Catalog) -> bool:
    if need_id in catalog.slots:
        return True
    return need_id.startswith(DOMAIN_PREFIX) and bool(need_id[len(DOMAIN_PREFIX) :].strip())


def is_universal(card: Card, catalog: Catalog) -> bool:
    """Exempt from the project-term rule: a confirmation card, or every need it serves is flagged ``universal``."""
    if card.type == "confirm":
        return True
    needs = [n for n in card.need_ids if n]
    return bool(needs) and all(n in catalog.slots and catalog.slots[n].universal for n in needs)


def _draft(card: Card) -> CardDraft:
    return CardDraft(
        question=card.question,
        why_we_ask=card.why_we_ask,
        options=list(card.options),
        placeholder=card.custom_input.placeholder,
        language=card.language,
    )


def _request(card: Card, ctx: ValidationContext, evidence: Sequence[str]) -> CardRequest:
    slots = [n for n in card.need_ids if n in ctx.catalog.slots] or [
        s for s in card.slots if s in ctx.catalog.slots
    ]
    return CardRequest(
        frame_id=card.frame or "planner",
        slots=slots,
        card_type=card.type,
        hints=list(ctx.hints),
        evidence=list(evidence),
        must_confirm=card.must_confirm,
    )


def _scan_text(card: Card) -> str:
    parts = [card.question, *(f"{o.label} {o.description}" for o in card.options)]
    return normalize(" ".join(parts))


def _similar(a: str, b: str, threshold: float) -> bool:
    a, b = a[:TEXT_COMPARE_CHARS], b[:TEXT_COMPARE_CHARS]
    if not a or not b:
        return False
    matcher = SequenceMatcher(None, a, b, autojunk=False)
    if matcher.real_quick_ratio() < threshold or matcher.quick_ratio() < threshold:
        return False
    return matcher.ratio() >= threshold


def closing_candidates(closing: ClosingContext | None) -> tuple[str, ...]:
    """Every statement of the closing context as one list (what an option of the closing question may rest on)."""
    if closing is None:
        return ()
    flat = (*closing.features, *closing.roles, *closing.goals, *closing.constraints)
    return tuple(dict.fromkeys(c.strip() for c in (*flat, *closing.assumptions) if c.strip()))


def closing_suggested(closing: ClosingContext | None) -> tuple[str, ...]:
    """The suggested features (typical for the kind of project, NOT stated by the person): options built from them
    are labelled ``suggestion``."""
    if closing is None:
        return ()
    return tuple(dict.fromkeys(c.strip() for c in closing.suggested_features if c.strip()))


def closing_suggestion_cap(closing: ClosingContext | None) -> int:
    """How many options of the closing question may be suggestions (not the person's own candidates): two, unless
    the person named fewer than three features, when the question may be completed from the suggested features up
    to eight options in all: ``max(2, 8 - stated candidates)``."""
    if closing is None or len(closing.features) >= CLOSING_MIN_OWN_FEATURES:
        return CLOSING_MAX_SUGGESTIONS
    stated = len(closing.features) + len(closing.goals) + len(closing.constraints)
    return max(CLOSING_MAX_SUGGESTIONS, CLOSING_MAX_OPTIONS - stated)


def _content(text: str) -> frozenset[str]:
    return frozenset(stem(t) for t in extract_terms(text))


MATCH_MIN_PREFIX = 4
MATCH_DICE = 0.7


def _same_word(a: str, b: str) -> bool:
    """The same word allowing an ending (``pause`` / ``pausing``, ``work`` / ``works``, a Hindi inflection): one
    shared prefix of at least four letters that covers all but two letters of the shorter word."""
    if a == b:
        return True
    shared = 0
    for x, y in zip(a, b, strict=False):
        if x != y:
            break
        shared += 1
    return shared >= max(MATCH_MIN_PREFIX, min(len(a), len(b)) - 2)


def _covered(words: frozenset[str], other: frozenset[str]) -> int:
    return sum(1 for w in words if any(_same_word(w, o) for o in other))


def candidate_match(label: str, candidates: Iterable[str]) -> bool:
    """Is this option label one of the candidates (or a short form or a re-wording of one)? Equal text, one
    contained in the other (four letters or more), every content word of one found in the other (endings aside), or
    seven tenths of the words shared. Deliberately forgiving: it only decides what counts as a suggestion."""
    norm = normalize(label)
    if not norm:
        return False
    mine = _content(label)
    for candidate in candidates:
        other = normalize(candidate)
        if not other:
            continue
        if norm == other or (min(len(norm), len(other)) >= 4 and (norm in other or other in norm)):
            return True
        theirs = _content(candidate)
        if not mine or not theirs:
            continue
        a, b = _covered(mine, theirs), _covered(theirs, mine)
        if (
            a == len(mine)
            or b == len(theirs)
            or 2 * min(a, b) / (len(mine) + len(theirs)) >= MATCH_DICE
        ):
            return True
    return False


# ------------------------------------------------------------------------------------------ the rules
def _check_basics(card: Card, ctx: ValidationContext) -> list[Issue]:
    issues: list[Issue] = []
    if not card.question.strip():
        issues.append(Issue("empty_question", "the question text is empty"))
    if not card.intent.strip():
        issues.append(Issue("missing_intent", "the intent (what we want to learn) is required"))
    unknown = [n for n in card.need_ids if not _is_known_need(n, ctx.catalog)]
    if not card.need_ids:
        issues.append(
            Issue("unmapped_need", "the question serves no need (use a slot id or domain:<topic>)")
        )
    elif unknown:
        issues.append(
            Issue("unmapped_need", f"not a catalog need or domain:<topic>: {', '.join(unknown)}")
        )
    return issues


def own_words_in(text: str, terms: Collection[str]) -> int:
    """How many different words of the person the text uses. A word in another script counts with another ending too:
    only English and Hinglish endings are cut by ``stem``."""
    words = {t for t in tokenize(text) if not t.isascii()}
    return len(
        {
            stem(t)
            for t in terms
            if contains_project_term(text, {t})
            or (not t.isascii() and any(_same_word(t, w) for w in words))
        }
    )


def passes_swap_test(card: Card, terms: Collection[str], chosen: Collection[str] = ()) -> bool:
    """The code part of the swap test: a question that would fit any other app uses few of this app's words. ``terms``
    are the person's own, ``chosen`` the words of the features they chose."""
    known = {stem(t) for t in terms}
    if not known:
        return True  # nothing is known about the idea: the auditor alone judges
    vocabulary = {*terms, *chosen}
    answers = " ".join(f"{o.label} {o.description}" for o in card.options)
    # a question without ready answers has only its own sentence to show them in
    wanted = SWAP_OWN_WORDS if card.options and len(known) > FEW_OWN_WORDS else 1
    return (
        own_words_in(card.question, vocabulary) >= 1
        and own_words_in(f"{card.question} {answers} {' '.join(card.examples)}", vocabulary)
        >= wanted
    )


def stands_here(card: Card, ctx: ValidationContext) -> bool:
    """Is this question as close to the app as it can be while the person has hardly said anything? It uses a word of
    theirs (the kind of app is one) or of a feature they chose, or it asks what the app is about at all."""
    if not ctx.few_words:
        return False
    if own_words_in(card.question, ctx.vocabulary) >= 1:
        return True
    lines = checklist_mod.lines_of(card.need_ids)
    return not ctx.terms and bool(lines) and lines[0] == MAIN_LINE


def _check_project_term(card: Card, ctx: ValidationContext) -> list[Issue]:
    if ctx.package:
        if passes_swap_test(card, ctx.terms, own_words(ctx.chosen)):
            return []
        return [
            Issue(
                "swap_test",
                "it still fits when another app is put into it: ask about a situation with this person's own people, "
                "things or steps",
            )
        ]
    if is_universal(card, ctx.catalog) or contains_project_term(card.question, ctx.terms):
        return []
    return [Issue("no_project_term", "a non-universal question must use a word from the project")]


def _same_meaning(a: str, b: str, terms: Collection[str], *, same_line: bool = False) -> bool:
    """Most content words are shared. The person's own words alone do not count: every question of the talk has them.
    About one line of the checklist less is enough, when what is shared is more than one of the other words."""
    own = {stem(t) for t in terms}
    first, second = _content(a), _content(b)
    if bool((first & second) - own) and jaccard(first, second) >= SAME_MEANING:
        return True
    left, right = first - own, second - own
    return same_line and len(left & right) > 1 and jaccard(left, right) >= SAME_LINE_MEANING


def _same_line(a: Iterable[str], b: Iterable[str]) -> bool:
    """Are both questions, first of all, about the same line of the checklist?"""
    first, second = checklist_mod.lines_of(a)[:1], checklist_mod.lines_of(b)[:1]
    return bool(first) and first == second


def _check_duplicates(card: Card, ctx: ValidationContext) -> list[Issue]:
    norm_intent = normalize(card.intent)
    norm_text = normalize(card.question)
    needs = set(card.need_ids)
    threshold = ctx.policy.duplicate_similarity_min
    for entry in (*ctx.ledger, *ctx.planned):
        if entry.card_id == card.id:
            if entry.card_id != card.parent_card_id:
                return [Issue("duplicate_id", f"id {card.id} is already used", entry.card_id)]
            continue
        if card.parent_card_id is not None and entry.card_id == card.parent_card_id:
            continue  # a follow-up refines its parent: it is not a repeat of it
        if norm_intent and norm_intent == normalize(entry.intent):
            return [Issue("duplicate_intent", f"same intent as {entry.card_id}", entry.card_id)]
        entry_text = normalize(entry.text)
        if norm_text and norm_text == entry_text:
            return [Issue("duplicate_text", f"same wording as {entry.card_id}", entry.card_id)]
        # inside one batch, two questions for exactly the same needs are a repeat from a lower similarity
        # (the live planner paraphrased a payment question: 0.70), against the ledger from the usual one
        in_batch = entry in ctx.planned
        same_needs = bool(needs) and needs == set(entry.need_ids)
        limit = (
            min(threshold, ctx.policy.same_need_similarity_min)
            if in_batch and same_needs
            else threshold
        )
        if (needs & set(entry.need_ids)) and _similar(norm_text, entry_text, limit):
            return [
                Issue(
                    "duplicate_text",
                    f"serves the same need with nearly the same wording as {entry.card_id}",
                    entry.card_id,
                )
            ]
        if ctx.package and _same_meaning(
            card.question,
            entry.text,
            ctx.terms,
            same_line=_same_line(card.need_ids, entry.need_ids),
        ):
            return [
                Issue(
                    "duplicate_text",
                    f"asks the same as {entry.card_id} in other words",
                    entry.card_id,
                )
            ]
    return []


def _check_lengths(card: Card, ctx: ValidationContext) -> list[Issue]:
    extra_q = extra_o = 0
    if ctx.language == "hi":
        rules = card_rules.load_rules()
        extra_q, extra_o = rules.hi_extra_question, rules.hi_extra_option
    max_q = extra_q + (
        ctx.policy.package_question_words if ctx.package else ctx.questions.max_question_words
    )
    max_o = ctx.questions.max_option_words + extra_o
    issues: list[Issue] = []
    if _words(card.question) > max_q:
        issues.append(Issue("question_too_long", f"more than {max_q} words"))
    for option in card.options:
        if _words(option.label) > max_o:
            issues.append(
                Issue("option_too_long", f"option {option.id} has more than {max_o} words")
            )
    return issues


def _check_options(card: Card, ctx: ValidationContext) -> list[Issue]:
    issues: list[Issue] = []
    options = card.options
    labels = [normalize(o.label) for o in options]
    ids = [o.id for o in options]
    if (
        any(not lab for lab in labels)
        or len(set(labels)) != len(labels)
        or any(not i.strip() for i in ids)
        or len(set(ids)) != len(ids)
    ):
        issues.append(
            Issue("options_not_distinct", "option ids and labels must be non-empty and distinct")
        )
    want = ctx.questions.option_count
    low, high = ctx.policy.package_options
    if card.type == "choose_one" and ctx.package:
        if not low <= len(options) <= high:
            issues.append(
                Issue(
                    "choose_one_options",
                    f"a question needs {low} to {high} ready answers that each lead to a different app, "
                    f"got {len(options)}",
                )
            )
    elif card.type == "choose_one" and len(options) != want:
        issues.append(
            Issue(
                "choose_one_options",
                f"choose_one needs exactly {want} distinct options, got {len(options)}; "
                "otherwise use an open prompt or a quick form with examples",
            )
        )
    elif card.type == "look_signals" and len(options) != want:
        issues.append(Issue("options_count", f"look_signals needs exactly {want} options"))
    elif card.type == "pick_many" and not (PICK_MANY_MIN <= len(options) <= PICK_MANY_MAX):
        issues.append(
            Issue("options_count", f"a checklist needs {PICK_MANY_MIN}..{PICK_MANY_MAX} options")
        )
    elif card.type == "priority" and not (PICK_MANY_MIN <= len(options) <= PICK_MANY_MAX):
        issues.append(
            Issue("options_count", f"a ranking needs {PICK_MANY_MIN}..{PICK_MANY_MAX} options")
        )
    elif card.type == "confirm" and not options:
        issues.append(Issue("options_count", "a confirmation needs at least one option"))
    if card.type in EXAMPLE_TYPES and not any(e.strip() for e in card.examples):
        issues.append(Issue("missing_examples", f"a {card.type} question needs example hints"))
    return issues


def is_multi(slot_id: str, catalog: Catalog) -> bool:
    """Can several answers be true for this need? Decided by the need's own value kind (a list), never by a domain
    word: features, roles, apps, integrations, languages and so on all come from the catalog's data."""
    slot = catalog.slots.get(slot_id)
    return slot is not None and slot.value_schema.kind in LIST_KINDS


def _check_type_fit(card: Card, ctx: ValidationContext) -> list[Issue]:
    """A single-select card for needs that all take a list is the wrong card. A ``domain:`` topic or a single-valued
    need in the mix means the question asks a mechanic with exclusive alternatives, which ``choose_one`` fits."""
    if ctx.package or card.type != "choose_one" or not card.need_ids:
        return []  # the package asks about one situation at a time: its answers do exclude each other
    if not all(is_multi(n, ctx.catalog) for n in card.need_ids):
        return []
    return [
        Issue(
            "type_fit",
            f"choose_one cannot hold the answers for {', '.join(card.need_ids)}: more than one can be true, "
            "so use pick_many (3 to 8 options) with a custom input",
        )
    ]


def ask_eligible(need_id: str, ctx: ValidationContext) -> bool:
    """Is this need still worth a question? It is open (missing or partial), its impact reaches the floor, and either
    the catalog says only the person can answer it (``ask_policy == ask``), or it is ``must_confirm``, or the person
    already said something about it (partial). A need with no status is not eligible."""
    status = ctx.statuses.get(need_id)
    slot = ctx.catalog.slots.get(need_id)
    if status is None or slot is None or status.state not in NEED_OPEN_STATES:
        return False
    if status.impact < NECESSITY_MIN_IMPACT:
        return False
    return slot.ask_policy == "ask" or slot.must_confirm or status.state == "partial"


def _closed_line(line_id: str, still: str, ctx: ValidationContext) -> bool:
    """Is this line closed for a question that says ``still`` is missing? (CMP-15)"""
    line = checklist_mod.by_id()[line_id]
    if checklist_mod.can_ask(line, ctx.marks.get(line_id, checklist_mod.default_mark(line))):
        return False
    if line.who not in ("user", "usual") or not still:
        return True
    if line.slots:
        missing = [
            a for s in line.slots if s in ctx.statuses for a in ctx.statuses[s].missing_aspects
        ]
        return not checklist_mod.names_missing(still, missing)
    # a line without named parts (an own rule, trouble between people): a costly one may be asked about again when it
    # is about something no earlier question on it was about
    earlier = [e.text + " " + e.intent for e in ctx.ledger if line.need_id in e.need_ids]
    fresh = _content(still) - _content(" ".join(earlier)) - {stem(t) for t in ctx.terms}
    return line.wrong != "high" or not fresh


def _check_checklist(card: Card, ctx: ValidationContext) -> list[Issue]:
    """The package's rule for what may be asked at all, and that the answer changes something."""
    issues: list[Issue] = []
    if not any(u.strip() and not u.startswith(checklist_mod.STILL_OPEN) for u in card.unlocks):
        issues.append(Issue("no_effect", "it does not say what the answer changes in the app"))
    if ctx.reopened & set(card.need_ids):
        return issues
    lines = checklist_mod.lines_of(card.need_ids)
    if not lines:
        return [*issues, Issue("closed_line", "it is about no line of the checklist")]
    # the first line is what it asks; one more open line does not excuse asking an answered one again
    main = checklist_mod.by_id()[lines[0]]
    in_batch = lines[0] in checklist_mod.lines_of(n for e in ctx.planned for n in e.need_ids)
    if in_batch and (main.slots or main.wrong != "high"):
        issues.append(Issue("closed_line", f"{main.id}: another question of this batch asks it"))
    elif _closed_line(main.id, checklist_mod.still_open(card), ctx):
        issues.append(
            Issue(
                "closed_line",
                f"{main.id}: answered, asked before, or something we can assume or look up. Come back to a line only "
                "for a named part that is still missing",
            )
        )
    return issues


def _check_necessity(card: Card, ctx: ValidationContext) -> list[Issue]:
    """Only what the person alone can answer and what changes what is built is asked; the rest is assumed and shown."""
    if ctx.package:
        return _check_checklist(card, ctx)
    if card.origin == "closing" or not ctx.statuses:
        return []
    needs = [n for n in card.need_ids if n]
    if not needs or any(n.startswith(DOMAIN_PREFIX) for n in needs):
        return []  # a mechanic only this project has: the other rules judge it
    judged = [n for n in needs if n in ctx.statuses]
    if not judged:
        return []  # no information about these needs
    if card.origin == "followup" or card.parent_card_id is not None:
        if any(ctx.statuses[n].state in NEED_OPEN_STATES for n in judged):
            return []  # refines a weak answer
        return [Issue("necessity", f"a follow-up for {', '.join(judged)}, which is no longer open")]
    if any(ask_eligible(n, ctx) for n in judged):
        return []
    reasons = []
    for need in judged:
        status, slot = ctx.statuses[need], ctx.catalog.slots.get(need)
        if status.state not in NEED_OPEN_STATES:
            reasons.append(f"{need} is already {status.state}")
        elif status.impact < NECESSITY_MIN_IMPACT:
            reasons.append(f"{need} has impact {status.impact} (below {NECESSITY_MIN_IMPACT})")
        elif slot is not None and slot.ask_policy == "infer":
            reasons.append(
                f"{need} has a safe default and the person has not said anything about it"
            )
    return [
        Issue(
            "necessity",
            "it asks nothing the person alone must answer: " + "; ".join(reasons) + ". "
            "Assume it and show the assumption instead",
        )
    ]


def _check_closing(card: Card, ctx: ValidationContext) -> list[Issue]:
    """The reserved last question (``origin == "closing"``): a priority card with its own needs, 3..8 options taken
    from the project's own candidates (at most two suggested ones) and the custom input kept on."""
    if card.origin != "closing":
        return []
    issues: list[Issue] = []
    if card.type != "priority":
        issues.append(
            Issue(
                "closing_shape",
                "the closing question must be a priority question (what matters most)",
            )
        )
    if not set(CLOSING_NEEDS) & set(card.need_ids):
        issues.append(Issue("closing_shape", f"it must serve {' and '.join(CLOSING_NEEDS)}"))
    if not card.custom_input.enabled:
        issues.append(
            Issue(
                "closing_shape",
                "the custom input (anything else, what success looks like) stays on",
            )
        )
    count = len(card.options)
    if not CLOSING_MIN_OPTIONS <= count <= CLOSING_MAX_OPTIONS:
        issues.append(
            Issue(
                "options_count",
                f"the closing question needs {CLOSING_MIN_OPTIONS}..{CLOSING_MAX_OPTIONS} options, got {count}",
            )
        )
    if ctx.closing_candidates or ctx.closing_suggested:
        not_own = [o for o in card.options if not candidate_match(o.label, ctx.closing_candidates)]
        unlabelled = [o.id for o in not_own if o.basis != "suggestion"]
        if unlabelled:
            issues.append(
                Issue(
                    "closing_option_source",
                    f"option {', '.join(unlabelled)} is not one of the person's own candidates "
                    "and is not labelled a suggestion",
                )
            )
        invented = [o for o in not_own if not candidate_match(o.label, ctx.closing_suggested)]
        if len(invented) > CLOSING_MAX_SUGGESTIONS:
            issues.append(
                Issue(
                    "closing_suggestions",
                    f"{len(invented)} options are outside every candidate list; "
                    f"at most {CLOSING_MAX_SUGGESTIONS} may be added",
                )
            )
        if len(not_own) > ctx.closing_max_suggestions:
            issues.append(
                Issue(
                    "closing_suggestions",
                    f"{len(not_own)} options are suggestions; at most {ctx.closing_max_suggestions} "
                    "are allowed here",
                )
            )
    return issues


def _check_recommended(card: Card) -> list[Issue]:
    recommended = [o for o in card.options if o.recommended]
    issues: list[Issue] = []
    if len(recommended) > 1:
        issues.append(Issue("too_many_recommended", "at most one option may be recommended"))
    if recommended and card.type not in CHOICE_TYPES:
        issues.append(
            Issue("recommended_not_allowed", f"a {card.type} card cannot recommend an option")
        )
    for option in recommended:
        if not option.reason.strip():
            issues.append(
                Issue(
                    "recommended_without_reason",
                    f"option {option.id} is recommended without a reason",
                )
            )
    return issues


def _from_card_errors(errors: Iterable[str]) -> list[Issue]:
    """Map the error strings of ``engine.cards`` checks onto named issue codes."""
    issues: list[Issue] = []
    for error in errors:
        head, _, detail = error.partition(": ")
        if head == "wording.leading":
            issues.append(Issue("leading_wording", detail))
        elif head == "wording.statistic":
            issues.append(Issue("invented_number", detail))
        elif head == "brand.name":
            issues.append(Issue("brand_name", detail))
        elif head == "one_idea":
            issues.append(Issue("multiple_questions", detail))
        elif head.startswith("language."):
            issues.append(Issue("wrong_language", detail))
        elif head.startswith(("basis.", "families.", "ticked.")):
            issues.append(Issue("option_basis", detail))
        elif head.startswith("sets."):
            issues.append(Issue("option_sets", detail))
    return issues


def _names_a_place(error: str) -> bool:
    if not error.startswith("brand.name: '"):
        return False
    return is_language_or_place(error.split("'", 1)[1].split("' looks like")[0])


def _check_wording_and_basis(card: Card, ctx: ValidationContext) -> list[Issue]:
    draft = _draft(card)
    wording_evidence = [*ctx.evidence, *sorted(ctx.terms)]
    errors = [
        *card_rules.check_wording(
            # "on Saturday" is part of a situation, not a brand
            draft,
            f"{ctx.user_text} {_CALENDAR}",
            _request(card, ctx, wording_evidence),
            ctx.language,
        ),
        *card_rules.check_language(draft, ctx.language, ctx.user_text),
        *card_rules.check_grounding(draft, _request(card, ctx, ctx.evidence), ctx.user_text),
    ]
    request = _request(card, ctx, ctx.evidence)
    for option in card.options:
        errors.extend(card_rules.check_sets(option, request, ctx.catalog, needs_sets=False))
        if option.ticked and option.basis == "suggestion":
            errors.append(
                f"ticked.basis: {option.id} is pre-ticked on a suggestion, not on evidence"
            )
    if ctx.package:
        # an answer of the planner's own is welcome here (its schema has no flag for it), and the name of a language, a
        # country or a city is no brand
        errors = [
            e for e in errors if not e.startswith("families.outside") and not _names_a_place(e)
        ]
    issues = _from_card_errors(errors)
    norm = _scan_text(card)
    for phrase in phrase_hits(norm, [normalize(p) for p in _LEADING_EXTRA]):
        issues.append(Issue("leading_wording", f"'{phrase}' leads the user"))
    if card.type in QUESTION_MARK_TYPES and not any(m in card.question for m in _QUESTION_MARKS):
        issues.append(Issue("not_a_question", "a choice question must be phrased as a question"))
    return _dedupe(issues)


def _topic_phrases(ctx: ValidationContext) -> list[str]:
    phrases: list[str] = []
    for topic in ctx.catalog.no_ask:
        if topic in _TOPIC_PHRASES:
            phrases.extend(_TOPIC_PHRASES[topic])
        elif not topic.startswith("anything"):
            phrases.append(topic.replace("_", " "))
    return list(dict.fromkeys(phrases))


def _check_technology(card: Card, ctx: ValidationContext) -> list[Issue]:
    raw = " ".join([card.question, *(o.label for o in card.options)])
    norm = normalize(raw)
    user_words = set(ctx.terms) | set(tokenize(ctx.user_text))
    issues: list[Issue] = []
    for phrase in phrase_hits(norm, [normalize(p) for p in _topic_phrases(ctx)]):
        if all(word in user_words for word in phrase.split()):
            continue  # the user said it themselves
        issues.append(
            Issue("technology_question", f"'{phrase}' is a technology choice (the stack is fixed)")
        )
        break
    if "hex_colors" in ctx.catalog.no_ask and _HEX_COLOR.search(raw):
        issues.append(
            Issue("technology_question", "a hex colour code is a design detail, not a question")
        )
    return issues


def _check_declined(card: Card, ctx: ValidationContext) -> list[Issue]:
    for option in card.options:
        for text in (option.label, option.description, *_set_texts(option.sets)):
            match = declined_category(
                text, ctx.catalog, language=ctx.language, user_text=ctx.user_text
            )
            if match is not None:
                return [
                    Issue(
                        "declined_option",
                        f"option {option.id} offers {match.label}, which cannot be built",
                    )
                ]
    return []


def _set_texts(sets: Mapping[str, object]) -> list[str]:
    out: list[str] = []
    for value in sets.values():
        items = value if isinstance(value, list) else [value]
        for item in items:
            if isinstance(item, str):
                out.append(item)
            elif isinstance(item, dict):
                out.extend(str(v) for v in item.values() if isinstance(v, str))
    return out


def _dedupe(issues: Iterable[Issue]) -> list[Issue]:
    seen: set[tuple[str, str]] = set()
    out: list[Issue] = []
    for issue in issues:
        key = (issue.code, issue.message)
        if key not in seen:
            seen.add(key)
            out.append(issue)
    return out


MOCK_TAG = "[mock]"


def _untag(text: str) -> str:
    return text.replace(MOCK_TAG, "").strip()


def untagged(card: Card) -> Card:
    """The card without the ``[mock]`` label. Mock mode labels every question so a canned session is never taken
    for the product; the label stays on the card the person sees, but the rules judge the real wording."""
    if MOCK_TAG not in card.model_dump_json():
        return card
    return card.model_copy(
        update={
            "question": _untag(card.question),
            "why_we_ask": _untag(card.why_we_ask),
            "intent": _untag(card.intent),
            "unlocks": [_untag(u) for u in card.unlocks],
            "examples": [_untag(e) for e in card.examples],
            "options": [
                o.model_copy(
                    update={
                        "label": _untag(o.label),
                        "reason": _untag(o.reason),
                        "description": _untag(o.description),
                    }
                )
                for o in card.options
            ],
        }
    )


_HOW_TO_PASS: dict[str, str] = {
    "swap_test": "Show one moment that only this app has: a named person of it does something with a named thing of it. "
    "Use the person's own words, or the name of a feature they chose, in the question itself.",
    "closed_line": "This is answered, asked already, or nobody needs to be asked. Leave it, and take another line that "
    "is printed as open, marked the way its line asks for.",
    "duplicate_text": "It was asked before. Take another decision, not other words.",
    "duplicate_intent": "It was asked before. Take another decision, not other words.",
    "no_effect": 'Say in "changes" which screen, step, right or rule the answer changes.',
    "choose_one_options": "Give 3 to 5 answers that each lead to a different app. For a yes or no add the way in "
    "between that somebody would really choose.",
    "options_count": "Give 3 to 8 answers, or 3 to 5 when only one can be true.",
    "options_not_distinct": "Every answer needs its own words.",
    "missing_examples": "Add two or three examples of an answer.",
    "question_too_long": "Shorten it to one situation and one question, about 30 words.",
    "option_too_long": "Shorten the answer to a few words; the rest belongs into its description.",
    "wrong_language": "Write the question and all its answers in the language of the talk.",
    "technology_question": "Ask what a person sees or does, never with which technology.",
    "leading_wording": "Ask without praise and without pushing towards one answer.",
    "invented_number": "Leave out numbers nobody gave.",
    "brand_name": "Leave out the brand, say what it does instead.",
    "multiple_questions": "Ask one thing only.",
    "not_a_question": "End it with a question.",
    "declined_option": "Take this answer out, it cannot be built.",
    "recommended_without_reason": "Give the reason, from what the person said, or recommend nothing.",
}


def how_to_pass(reasons: Iterable[str]) -> str:
    """One plain sentence for the planner about a question code refused ("" when there is nothing useful to say)."""
    codes = [r.split(":", 1)[0].strip() for r in reasons]
    return " ".join(dict.fromkeys(_HOW_TO_PASS[c] for c in codes if c in _HOW_TO_PASS))


def validate_question(card: Card, ctx: ValidationContext) -> list[Issue]:
    """Every issue found on one question (empty means it may be shown). Does not look at batch size."""
    if card.origin == "look":
        return []  # colours and pictures have their own checks (``engine/look_cards.py``)
    card = untagged(card)
    issues = [
        *_check_basics(card, ctx),
        *_check_project_term(card, ctx),
        *_check_duplicates(card, ctx),
        *_check_lengths(card, ctx),
        *_check_options(card, ctx),
        *_check_type_fit(card, ctx),
        *_check_necessity(card, ctx),
        *_check_closing(card, ctx),
        *_check_recommended(card),
        *_check_wording_and_basis(card, ctx),
        *_check_technology(card, ctx),
        *_check_declined(card, ctx),
    ]
    return _dedupe(issues)


def rank_by_priority(cards: Iterable[Card]) -> list[Card]:
    """Cards most important first: the planner's priority (1 is most important), the planner's own order for ties
    (``sorted`` is stable). What survives a cut to size is the head of this list."""
    return sorted(cards, key=lambda card: card.priority)


def in_original_order(kept: Iterable[Card], original: Sequence[Card]) -> list[Card]:
    """``kept`` in the order of ``original`` (a cut chooses by priority; the person still reads the planner's
    order, which groups related questions)."""
    place = {id(card): index for index, card in enumerate(original)}
    return sorted(kept, key=lambda card: place.get(id(card), len(place)))


def validate_batch(cards: Sequence[Card], ctx: ValidationContext) -> BatchValidation:
    """Validate a planner batch in the order given. A question is accepted if it has no issues, does not repeat an
    earlier accepted question of the batch, and fits the batch size and its group's size (later ones are rejected;
    the pipeline passes the cards ranked by priority, so the extras are the least important)."""
    accepted: list[Card] = []
    rejected: list[RejectedQuestion] = []
    by_card: dict[str, list[Issue]] = {}
    planned: list[LedgerEntry] = []
    per_group: dict[str, int] = {}
    batch_limit = ctx.effective_batch_limit()
    group_limit = ctx.effective_group_limit()
    closing_taken = False
    for card in cards:
        local = replace(ctx, planned=(*ctx.planned, *planned))
        issues = validate_question(card, local)
        if any(i.code == "option_basis" for i in issues):
            # an option labelled "typical" / "your words" with nothing behind it is not a reason to lose the whole
            # question: it is relabelled as a suggestion (honest), then checked again
            card = _demote_unbacked_options(card)
            issues = validate_question(card, local)
        group = card.group_id or ""
        if card.origin == "closing" and closing_taken:
            issues.append(Issue("closing_shape", "an interview has exactly one closing question"))
        if len(accepted) >= batch_limit:
            issues.append(
                Issue("over_batch_size", f"the batch already holds {batch_limit} questions")
            )
        elif per_group.get(group, 0) >= group_limit:
            issues.append(
                Issue("over_group_size", f"a group holds at most {group_limit} questions")
            )
        if issues:
            by_card.setdefault(card.id, []).extend(issues)
            rejected.append(
                RejectedQuestion(card_id=card.id, source="code", reasons=[str(i) for i in issues])
            )
            continue
        accepted.append(card)
        closing_taken = closing_taken or card.origin == "closing"
        planned.append(LedgerEntry.from_card(card))
        per_group[group] = per_group.get(group, 0) + 1
    excess = _open_excess(
        accepted, min(len(cards), batch_limit), ctx.open_prompt_share, ctx.catalog
    )
    if excess:
        for card in accepted:
            if card.id in excess:
                issue = Issue(
                    "too_many_open",
                    f"at most about one question in three may be an open prompt; {card.id} is one of the "
                    "least important of the open ones",
                )
                by_card.setdefault(card.id, []).append(issue)
                rejected.append(
                    RejectedQuestion(card_id=card.id, source="code", reasons=[str(issue)])
                )
        accepted = [c for c in accepted if c.id not in excess]
    return BatchValidation(accepted=accepted, rejected=rejected, issues=by_card)


def _demote_unbacked_options(card: Card) -> Card:
    """The options that claim evidence (typical, the person's words, a document) become plain suggestions."""
    options = [
        o.model_copy(update={"basis": "suggestion", "ticked": False})
        if o.basis in ("typical", "your_words", "your_document")
        else o
        for o in card.options
    ]
    return card.model_copy(update={"options": options})


def _open_excess(accepted: Sequence[Card], size: int, share: float, catalog: Catalog) -> set[str]:
    """Ids of the open prompts beyond the share a batch of ``size`` may hold, least important first (the largest
    ``priority`` number, then the later one). Not counted: a follow-up refining a thin answer, and a question about
    needs that are free-form by nature (the catalog's ``universal`` ones: the idea in a line, the place, the
    languages), which a vague first idea needs as broad grounding questions."""
    limit = max(1, ceil(size * share))
    opens = [
        c
        for c in accepted
        if c.type in OPEN_TYPES and c.origin != "followup" and not is_universal(c, catalog)
    ]
    over = len(opens) - limit
    if over <= 0:
        return set()
    ranked = sorted(enumerate(opens), key=lambda pair: (-pair[1].priority, -pair[0]))
    return {card.id for _, card in ranked[:over]}


# --------------------------------------------------------------------------------------- batch measures
def project_term_share(cards: Iterable[Card], terms: Collection[str], catalog: Catalog) -> float:
    """Share of the non-universal questions that contain a project term (1.0 when there are none)."""
    scored = [c for c in cards if not is_universal(c, catalog)]
    if not scored:
        return 1.0
    return sum(1 for c in scored if contains_project_term(c.question, terms)) / len(scored)


_Signature = tuple[frozenset[str], frozenset[str]]


def _question_signatures(cards: Iterable[Card], catalog: Catalog | None) -> list[_Signature]:
    """(project-like terms, all words) of each question; universal ones are left out when a catalog is given."""
    return [
        (frozenset(extract_terms(c.question)), frozenset(tokenize(c.question)))
        for c in cards
        if catalog is None or not is_universal(c, catalog)
    ]


def _pair_similarity(x: _Signature, y: _Signature) -> float:
    """Jaccard of the content terms; two questions with no content terms at all (pure template wording) are
    compared on every word instead, so identical generic questions score 1.0 rather than 0.0."""
    if not x[0] and not y[0]:
        return jaccard(x[1], y[1])
    return jaccard(x[0], y[0])


def _one_way_overlap(a: Sequence[_Signature], b: Sequence[_Signature]) -> float:
    if not a or not b:
        return 0.0
    return sum(max(_pair_similarity(x, y) for y in b) for x in a) / len(a)


def cross_idea_overlap_pairs(
    batches_by_idea: Mapping[str, Sequence[Card]], catalog: Catalog | None = None
) -> dict[tuple[str, str], float]:
    """Pairwise overlap of the question terms of two ideas' first batches: for each question the best Jaccard of its
    terms against the other idea's questions, averaged both ways. 1.0 means every question has an identical twin."""
    sets = {k: _question_signatures(v, catalog) for k, v in batches_by_idea.items()}
    return {
        (a, b): (_one_way_overlap(sets[a], sets[b]) + _one_way_overlap(sets[b], sets[a])) / 2
        for a, b in combinations(sorted(sets), 2)
    }


def cross_idea_overlap(
    batches_by_idea: Mapping[str, Sequence[Card]], catalog: Catalog | None = None
) -> float:
    """The worst pairwise overlap across ideas (compare with ``InterviewPolicy.cross_idea_overlap_max``);
    0.0 for fewer than two ideas. Pass the catalog to leave out universal questions."""
    pairs = cross_idea_overlap_pairs(batches_by_idea, catalog)
    return max(pairs.values(), default=0.0)


def coverage_issues(
    statuses: Mapping[str, NeedStatus],
    covered_needs: Iterable[str],
    assumed_instead: Iterable[str | AssumedInstead],
    expert_gaps: Iterable[str],
    catalog: Catalog,
    config: QuestionPolicy | CompassConfig,
) -> list[str]:
    """Under-asking check: every must or high-impact need must be covered by a question, already satisfied (or
    visibly assumed), or listed in ``assumed_instead``. ``expert_gaps`` entries that name an open need count the same
    way. Returns human-readable issues (empty means complete)."""
    covered = set(covered_needs)
    assumed = {a.need_id if isinstance(a, AssumedInstead) else a for a in assumed_instead}
    issues: list[str] = []
    for need_id in sorted((*covered, *assumed)):
        if not _is_known_need(need_id, catalog):
            issues.append(f"unknown_need: {need_id} is not a catalog need or domain:<topic>")
    owed = list(expert_gap_obligations(statuses, catalog, config))
    for gap in expert_gaps:
        status = statuses.get(gap)
        if status is not None and status.state not in ("satisfied", "assumed") and gap not in owed:
            owed.append(gap)
    for need_id in owed:
        if need_id in covered or need_id in assumed:
            continue
        status = statuses[need_id]
        issues.append(
            f"uncovered_need: {need_id} ({status.level}, impact {status.impact}, {status.state}) "
            "is not covered by a question, satisfied or listed in assumed_instead"
        )
    return issues
