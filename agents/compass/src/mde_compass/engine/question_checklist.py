"""The checklist behind the questions: 48 things every app needs, and who can know each of them (D-285).

The list is data (``catalog/needs_checklist.yaml``). It is never read out as questions. Before each batch every line gets a
mark, and only a line that nobody but the person can know (``only_user``), or a costly one we are only half sure of
(``half_sure``), may become a question. The planner proposes the marks, code settles them:

* what the facts and the answers show wins over the model;
* ``said`` needs the person's own words, found word for word in what they wrote; without them it is only half sure;
* a line only the person can know (a price, an own rule, a place) never becomes "usual" because a model says so;
* a line that was asked is closed, whatever the answer was. A new question may come back to it only when it names what
  is still open (CMP-15: 14 of 16 repeated questions of the live talks were on such a line).

How much is already known also decides how many questions there are (``question_target``). Pure, no I/O but the data file.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal, cast

import yaml
from pydantic import Field

from mde_compass.catalog.loader import Catalog, CatalogError
from mde_compass.config import InterviewPolicy
from mde_compass.domain.cards import Card
from mde_compass.domain.common import Strict
from mde_compass.domain.interview import FACT_TYPES, Fact, NeedStatus, QaRecord
from mde_compass.domain.package import Package
from mde_compass.engine import quotes
from mde_compass.engine.ports import AuditRequest, PlanRequest, PlanResult
from mde_compass.engine.terms import stem, tokenize

CHECKLIST_PATH = Path(__file__).resolve().parents[1] / "catalog" / "needs_checklist.yaml"
LineMark = Literal["said", "follows", "usual", "look_up", "can_wait", "only_user", "half_sure"]
Opens = Literal["", "only_user", "half_sure"]
"""Which mark of the planner opens a line: none, ``only_user`` alone, or ``half_sure`` too."""
MARKS: tuple[LineMark, ...] = (
    "said",
    "follows",
    "usual",
    "look_up",
    "can_wait",
    "only_user",
    "half_sure",
)
WHO = ("user", "usual", "card", "look", "outside", "later")
WRONG = ("high", "medium", "low")
DOMAIN = "domain:"
STILL_OPEN = "still open: "
"""How a planned card says which part of an answered line it asks about (an entry of ``Card.unlocks``)."""
SETTLED_BY_FACTS = 3
IDEA_CHARS = (
    18_000  # one untrusted field holds 20,000 characters; the rest is named, never cut in silence
)
NOT_ASKED = ("open", "dropped", "superseded")


@dataclass(frozen=True)
class ChecklistLine:
    id: str
    n: str
    part: str
    who: str
    wrong: str
    what: str
    slots: tuple[str, ...]
    facts: tuple[str, ...]
    also: tuple[str, ...] = ()
    never_ask: bool = (
        False  # assumed, always on, or asked by a card of code: the planner never asks it
    )

    @property
    def need_id(self) -> str:
        """The need a question about this line serves."""
        return self.slots[0] if self.slots else f"{DOMAIN}{self.id}"

    @property
    def counts(self) -> bool:
        """Does it tell how much is known? What only the person knows, and what is costly to guess."""
        return (self.who == "user" and self.wrong != "low") or (
            self.who == "usual" and self.wrong == "high"
        )


def _line(raw: Any) -> ChecklistLine:
    if not isinstance(raw, dict):
        raise CatalogError("needs_checklist.yaml: a line must be a mapping")
    line = ChecklistLine(
        id=str(raw.get("id") or ""),
        n=str(raw.get("n") or ""),
        part=str(raw.get("part") or ""),
        who=str(raw.get("who") or ""),
        wrong=str(raw.get("wrong") or ""),
        what=str(raw.get("what") or "").strip(),
        slots=tuple(raw.get("slots") or ()),
        facts=tuple(raw.get("facts") or ()),
        also=tuple(raw.get("also") or ()),
        never_ask=bool(raw.get("never_ask")),
    )
    where = f"needs_checklist.yaml {line.id or raw!r}"
    if not (line.id and line.n and line.what):
        raise CatalogError(f"{where}: id, n and what are required")
    if line.who not in WHO or line.wrong not in WRONG:
        raise CatalogError(f"{where}: unknown who or wrong")
    if line.part not in Package.model_fields:
        raise CatalogError(f"{where}: {line.part!r} is no part of the package")
    if set(line.also) - set(line.slots):
        raise CatalogError(f"{where}: also names a need the line does not cover")
    if set(line.facts) - set(FACT_TYPES):
        raise CatalogError(f"{where}: unknown fact type")
    return line


@lru_cache(maxsize=1)
def checklist() -> tuple[ChecklistLine, ...]:
    raw = yaml.safe_load(CHECKLIST_PATH.read_text(encoding="utf-8"))
    lines = tuple(_line(r) for r in raw["lines"])
    ids = [x.id for x in lines]
    slots = [s for x in lines for s in x.slots]
    if len(set(ids)) != len(ids) or len({x.n for x in lines}) != len(lines):
        raise CatalogError("needs_checklist.yaml: an id stands twice")
    if len(set(slots)) != len(slots):
        raise CatalogError("needs_checklist.yaml: a need belongs to two lines")
    return lines


@lru_cache(maxsize=1)
def by_id() -> dict[str, ChecklistLine]:
    return {x.id: x for x in checklist()}


@lru_cache(maxsize=1)
def _line_of_need() -> dict[str, str]:
    out = {f"{DOMAIN}{x.id}": x.id for x in checklist()}
    out.update({slot: x.id for x in checklist() for slot in x.slots})
    return out


def lines_of(need_ids: Iterable[str]) -> list[str]:
    """The checklist lines these needs belong to, in order, once each."""
    table = _line_of_need()
    return list(dict.fromkeys(table[n] for n in need_ids if n in table))


def needs_for(line_ids: Iterable[str], serves: Iterable[str], catalog: Catalog) -> list[str]:
    """The needs a question serves: the ones the planner named, plus one for every line it is about."""
    needs = [n for n in serves if n in catalog.slots or n in _line_of_need()]
    for line_id in line_ids:
        line = by_id().get(line_id)
        if line is not None and line_id not in lines_of(needs):
            needs.append(line.need_id)
    return list(dict.fromkeys(needs))


# ----------------------------------------------------------------------------------------------- what the calls carry
class MarkedLine(Strict):
    """One line as the planner sees it, with the mark code gave it so far."""

    id: str
    part: str
    what: str
    mark: LineMark
    can_ask: bool
    opens: Opens = ""  # what the planner may still mark to ask about it; "" is closed for good
    missing: list[str] = Field(default_factory=list)  # parts an earlier answer left open


class ProposedMark(Strict):
    id: str
    mark: LineMark
    words: str = ""  # said and half_sure: the person's own words, copied


class PackagePlanRequest(PlanRequest):
    """A plan request of the complete package: the idea word for word, the checklist, and what is asked beside it."""

    idea_text: str = ""
    checklist: list[MarkedLine] = Field(default_factory=list)
    features_card: bool = False  # the feature card is on the same page: nothing about features here
    last: bool = (
        False  # at most one question more, and only if something does not fit or is unclear
    )
    unclear: list[str] = Field(default_factory=list)  # last: what that is
    earlier: list[str] = Field(
        default_factory=list
    )  # every question so far with its answer, in words
    chosen: list[str] = Field(default_factory=list)  # the features chosen on the card, by name
    unknown: bool = False  # nobody knows yet what the app is about: that is the one thing to ask
    repairs: list[str] = Field(
        default_factory=list
    )  # refused questions, and what to change in each


class PackagePlanResult(PlanResult):
    marks: list[ProposedMark] = Field(default_factory=list)


class PackageAuditRequest(AuditRequest):
    """Asks the auditor for the swap test too (does the question still fit when another app is put into it?), and whether
    the person has already told the answer."""

    swap_test: bool = True
    idea_text: str = ""
    earlier: list[str] = Field(default_factory=list)
    chosen: list[str] = Field(default_factory=list)
    few_words: bool = False  # the person wrote so little that no question can be very special yet


def idea_field(text: str) -> str:
    text = text.strip()
    if len(text) <= IDEA_CHARS:
        return text
    return f"{text[:IDEA_CHARS]}\n[{len(text) - IDEA_CHARS} more characters: they are in the facts]"


# ------------------------------------------------------------------------------------------------------------ the marks
def default_mark(line: ChecklistLine) -> LineMark:
    """What a line is before anybody said anything."""
    if line.who == "outside":
        return "look_up"
    if line.who in ("later", "look", "card"):
        return "can_wait"
    if line.who == "user":
        return "only_user" if line.wrong != "low" else "usual"
    return "half_sure" if line.wrong == "high" else "usual"


def verified_marks(proposed: Iterable[ProposedMark], sources: Sequence[str]) -> dict[str, str]:
    """The planner's marks that code lets stand (see the module text), as line id -> mark."""
    out: dict[str, str] = {}
    for p in proposed:
        line = by_id().get(p.id)
        if line is None or p.id in out or line.who not in ("user", "usual"):
            continue  # unknown, given twice, or not the planner's to decide
        mark: LineMark = p.mark
        if mark == "said" and not (
            p.words.strip() and quotes.verify_against(p.words, sources, min_chars=3)
        ):
            mark = "half_sure"
        if (
            line.who == "user"
            and line.wrong != "low"
            and p.mark in ("usual", "look_up", "can_wait", "half_sure")
            and not (p.mark == "half_sure" and line.wrong == "high")  # open as it is
        ):
            mark = "only_user"  # nobody else can know it: it is asked or stays open, never guessed as usual
        out[p.id] = mark
    return out


def asked_lines(qa: Iterable[QaRecord]) -> dict[str, bool]:
    """Line id -> did an asked question about it get a real answer? (The look has its own batch.)"""
    out: dict[str, bool] = {}
    for q in qa:
        if q.status in NOT_ASKED or q.card.origin == "look":
            continue
        for line_id in lines_of(q.card.need_ids):
            out[line_id] = out.get(line_id, False) or q.status == "answered"
    return out


def _said_nothing(
    line: ChecklistLine, statuses: Mapping[str, NeedStatus], qa: Sequence[QaRecord]
) -> bool:
    """A costly line was asked about once, was answered, and still not one of its named parts is known."""
    if line.wrong != "high" or not line.slots or line.slots[0] not in statuses:
        return False
    first = statuses[line.slots[0]]
    if first.state == "satisfied" or first.covered_aspects or not first.missing_aspects:
        return False
    return sum(1 for q in qa if line.id in lines_of(q.card.need_ids)) == 1


def said_lines(
    statuses: Mapping[str, NeedStatus], facts: Iterable[Fact], qa: Iterable[QaRecord] = ()
) -> dict[str, LineMark]:
    """What the ledger shows without any model: ``said`` when a line is told, ``half_sure`` when it is told in part."""
    told = [f for f in facts if f.status == "active" and f.origin in ("stated", "document")]
    rows = list(qa)
    asked = asked_lines(rows)
    out: dict[str, LineMark] = {}
    for line in checklist():
        states = [statuses[s] for s in line.slots if s in statuses]
        of_type = sum(1 for f in told if f.type in line.facts) if line.facts else 0
        told_in_part = any(s.state == "satisfied" for s in states)
        whole = all(s in statuses and statuses[s].state == "satisfied" for s in line.also)
        if asked.get(line.id) and _said_nothing(line, statuses, rows):
            out[line.id] = (
                "half_sure"  # an answer without content: the line may be asked about once more
            )
        elif asked.get(line.id) or (told_in_part and whole) or of_type >= SETTLED_BY_FACTS:
            out[line.id] = "said"
        elif line.id in asked:
            out[line.id] = "usual"  # skipped or "you decide": assumed and shown, never asked again
        elif of_type or told_in_part or any(s.state == "partial" for s in states):
            out[line.id] = "half_sure"
    return out


def merge_marks(shown: Mapping[str, str], planner: Mapping[str, str]) -> dict[str, LineMark]:
    """The mark of every line: what the ledger shows first, then the planner, then what holds for every app."""
    out: dict[str, LineMark] = {}
    for line in checklist():
        mark = shown.get(line.id)
        proposal = planner.get(line.id)
        if mark in (None, "half_sure") and proposal in MARKS:
            mark = proposal
        out[line.id] = cast(LineMark, mark) if mark else default_mark(line)
    return out


def settle(
    planner: Mapping[str, str],
    statuses: Mapping[str, NeedStatus],
    facts: Iterable[Fact],
    qa: Iterable[QaRecord] = (),
) -> dict[str, LineMark]:
    """The mark of every line now, from the ledger and the planner's checked marks."""
    return merge_marks(said_lines(statuses, facts, qa), planner)


def can_ask(line: ChecklistLine, mark: str) -> bool:
    """Only what nobody else can know, or a costly thing we are half sure of."""
    if line.who not in ("user", "usual") or line.never_ask:
        return False
    return mark == "only_user" or (mark == "half_sure" and line.wrong == "high")


def opens_with(line: ChecklistLine, shown: str | None) -> Opens:
    """What the planner may mark to ask about this line, exactly as ``verified_marks``, ``merge_marks`` and ``can_ask``
    let it through: the prompt prints it, so prompt and code say the same. ``shown`` is the ledger's own mark."""
    if line.who not in ("user", "usual") or line.never_ask or shown not in (None, "half_sure"):
        return ""
    if line.wrong == "high" or (line.who == "user" and line.wrong != "low"):
        return "half_sure"
    return "only_user"


def open_lines(marks: Mapping[str, str]) -> list[ChecklistLine]:
    return [x for x in checklist() if can_ask(x, marks.get(x.id, default_mark(x)))]


def marked(
    marks: Mapping[str, str],
    statuses: Mapping[str, NeedStatus] | None = None,
    shown: Mapping[str, str] | None = None,
) -> list[MarkedLine]:
    """The checklist as the planner sees it. ``shown``: what the ledger alone says (``said_lines``)."""
    known, ledger = statuses or {}, shown or {}
    out: list[MarkedLine] = []
    for x in checklist():
        mark = cast(LineMark, marks.get(x.id, default_mark(x)))
        out.append(
            MarkedLine(
                id=x.id,
                part=x.part,
                what=x.what,
                mark=mark,
                can_ask=can_ask(x, mark),
                opens=opens_with(x, ledger.get(x.id)),
                missing=[
                    a.replace("_", " ")
                    for s in x.slots
                    if s in known and known[s].state == "partial"
                    for a in known[s].missing_aspects
                ],
            )
        )
    return out


# -------------------------------------------------------------------------------------------------- how many questions
def open_share(marks: Mapping[str, str]) -> float:
    """How much of what counts nobody has told us yet (1.0: nothing is known)."""
    lines = [x for x in checklist() if x.counts]
    return sum(1 for x in lines if marks.get(x.id) != "said") / len(lines)


def question_target(
    marks: Mapping[str, str],
    policy: InterviewPolicy,
    *,
    you_decide: bool = False,
    features_card: bool = True,
) -> int:
    """How many questions the talk may have, the feature card included. A ceiling: there are never more questions than
    open lines."""
    card = 1 if features_card else 0
    if you_decide:
        return min(policy.package_you_decide, card + len(open_lines(marks)))
    share = open_share(marks)
    if share >= policy.package_one_line_open:
        most = policy.package_one_line
    elif share >= policy.package_half_page_open:
        most = policy.package_half_page
    else:
        most = policy.package_document
    if (
        not features_card
    ):  # a document that lists the features is a complete one, whatever else it leaves open
        most = min(most, policy.package_document)
    return min(most, policy.package_cap, card + len(open_lines(marks)))


# ------------------------------------------------------------------------------------------- coming back to a line
def still_open(card: Card) -> str:
    """What the question says is still missing from an earlier answer ("" when it says nothing)."""
    return next(
        (u[len(STILL_OPEN) :].strip() for u in card.unlocks if u.startswith(STILL_OPEN)), ""
    )


def names_missing(text: str, aspects: Iterable[str]) -> bool:
    """Does the text name one of the missing parts (``top_goal`` is named by "goal")?"""
    words = {stem(t) for t in tokenize(text)}
    return any(
        {stem(t) for t in tokenize(a.replace("_", " ")) if len(t) > 2} & words for a in aspects
    )


__all__ = [
    "ChecklistLine",
    "LineMark",
    "MarkedLine",
    "PackageAuditRequest",
    "PackagePlanRequest",
    "PackagePlanResult",
    "ProposedMark",
    "asked_lines",
    "can_ask",
    "checklist",
    "default_mark",
    "idea_field",
    "lines_of",
    "marked",
    "merge_marks",
    "names_missing",
    "needs_for",
    "open_lines",
    "open_share",
    "opens_with",
    "question_target",
    "said_lines",
    "settle",
    "still_open",
    "verified_marks",
]
