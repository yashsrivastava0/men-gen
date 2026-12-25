"""How deep a sheet is: counted in answered questions, never in pages (prompt 16, section 8).

Three sorts of questions count: those of the screen and its kind (``ScreenWorks.answered``), those of every value it shows
and those of every button. "Not needed, because" is an answer; it is counted apart, so that a sheet cannot look deep by
saying it everywhere.
"""

from __future__ import annotations

import re

from pydantic import Field

from .base import Rec
from .book import Book
from .questions import Question, answers, questions_of, screen_questions, value_questions
from .screens import Action, Part, ScreenWorks


class Depth(Rec):
    screen: str
    asked: int = 0
    answered: int = 0  # with an answer or a reason
    not_needed: int = 0  # of these: with a reason only
    open: list[str] = Field(default_factory=list)  # first_time, SCR-003.total.longest ...

    @property
    def share(self) -> float:
        return self.answered / self.asked if self.asked else 1.0


def answered(works: ScreenWorks) -> set[str]:
    """The keys of the questions this sheet answers, or calls not needed with a reason."""
    out = {a.question for a in works.answered if a.answer or a.where or a.not_needed}
    out |= {m.question for m in works.moments if m.question and (m.happens or m.says)}
    if works.first_question:
        out.add("first_question")
    return out


def changes(part: Part) -> bool:
    """Does it show a value, or only a fixed text?"""
    return any(s.strip() and s.strip() != "fixed" for s in part.sources) or not part.sources


_VALUE = re.compile(r"\{(\w+)\}")
_HELPS = re.compile(r"(?:currency|decimals|time_?zone|language|seconds_ahead)$")
_SHORT = frozenset({"whole_number", "decimal", "money", "yes_no", "choice", "date", "time", "moment", "phone_number", "picture", "reference", "id"})  # fmt: skip


def _types(book: Book, works: ScreenWorks, source: str) -> set[str]:
    """What sort of value a source gives; "list" for several, "" when the book does not say."""
    head, _, path = (source.strip().split() or [""])[0].rstrip(".,;:").partition(".")
    name = path.rpartition(".")[2]
    if head == "typed":
        return {i.type for i in works.inputs if i.id.rpartition(".")[2] == name} or {""}
    if head == "phone":
        return {"moment"} if name in ("clock", "time", "date") else {""}
    op = book.operation(head)
    fields = op.outs if op else [f for s in book.shared if s.name == head for f in s.fields]
    return {"list" if f.many else f.type for f in fields if f.name == name} or {""}


def _always_there(book: Book, source: str) -> bool:
    """A value its server call always brings back."""
    head, _, path = (source.strip().split() or [""])[0].rstrip(".,;:").partition(".")
    op = book.operation(head)
    of, _, name = path.rpartition(".")
    found = [v for v in op.outs if v.name == name and (not of or v.of == of)] if op else []
    return bool(found) and all(v.required and not v.with_error for v in found)


def _written_elsewhere(works: ScreenWorks, part: Part) -> bool:
    """Its words are fixed, or how each {value} in them is written stands with another part of the screen."""
    if not part.says.strip():
        return False
    told = {v for p in works.parts if p.id != part.id and p.format.strip() for v in _VALUE.findall(f"{p.says} {p.format}")}  # fmt: skip
    return {*_VALUE.findall(part.says)} <= told


def asked_of(book: Book, works: ScreenWorks, part: Part) -> list[Question]:
    """The questions of one value. Fixed words have none. How long it can get is asked of what somebody typed and of
    lists: a number, a day or one of three states shows it in its example. A picture is not written in any way. What
    stands there when it is missing is not asked of a value its call always brings, nor of a fixed sentence whose mode
    says when it stands there."""
    if not changes(part):
        return []
    shown = [s for s in part.sources if s.strip() != "fixed"]
    own = [s for s in shown if s.partition(".")[0] not in {x.name for x in book.shared}]
    # the shared copy says the same; what only helps to write another value (the currency, the time zone) is not shown
    kinds = {k for s in own or shown if not _HELPS.search(s) for k in _types(book, works, s)}
    left_out = {"longest"} if kinds and kinds <= _SHORT else set[str]()
    if part.in_place_of:  # the part whose place it takes answers these
        left_out |= {"missing", "longest"}
    if kinds == {"picture"}:
        left_out.add("format")
    if _written_elsewhere(works, part) or (part.says.strip() and kinds == {"whole_number"}):
        left_out.add("format")
    if (
        part.says.strip() and "{" not in part.says
    ):  # its words are fixed, only when it stands there depends on something
        left_out |= {"longest", *(["missing"] if part.modes else [])}
    elif own and all(_always_there(book, s) for s in own):
        left_out.add("missing")
    return [q for q in value_questions() if q.key not in left_out]


def everywhere_names(book: Book) -> set[str]:
    """What the behaviour everywhere has settled for every screen, by topic and by the end of its number."""
    return {x.topic for x in book.everywhere} | {x.id.rpartition(".")[2] for x in book.everywhere}


def excused_errors(action: Action) -> set[str]:
    return {n.what.removeprefix("failures.") for n in action.not_needed if n.because}


def _reasons(book: Book, action: Action) -> set[str]:
    """The button questions that are not needed here. When each error of the call has its reason or is settled for every
    screen, no way to fail is left to be told."""
    out = {n.what for n in action.not_needed if n.because}
    op = book.operation(action.operation)
    if op is not None and {e.code for e in op.errors} <= excused_errors(action) | everywhere_names(
        book
    ):
        out.add("failures")
    return out


def button_open(book: Book, action: Action) -> list[str]:
    """The keys of the button questions nobody answered."""
    reasons = _reasons(book, action)
    asked = questions_of(action, book.operation(action.operation))
    return [q.key for q in asked if not answers(action, q) and q.key not in reasons]


def depth_of(book: Book, works: ScreenWorks) -> Depth:
    out = Depth(screen=works.id)

    def count(name: str, has: bool, because: bool) -> None:
        out.asked += 1
        out.answered += has or because
        out.not_needed += because and not has
        if not has and not because:
            out.open.append(name)

    mine = answered(works)
    only_reason = {a.question for a in works.answered if a.not_needed and not (a.answer or a.where)}
    for q in screen_questions(works.kind):
        count(q.key, q.key in mine and q.key not in only_reason, q.key in only_reason)
    for p in works.parts:
        for q in asked_of(book, works, p):
            count(f"{p.id}.{q.key}", answers(p, q), False)
    for a in works.actions:
        reasons = _reasons(book, a)
        for q in questions_of(a, book.operation(a.operation)):
            count(f"{a.id}.{q.key}", answers(a, q), q.key in reasons)
    return out


def anchors(book: Book) -> dict[str, str]:
    """``{family: screen}``: the sheet that set the level for its family (wave 0)."""
    written = {w.id for w in book.works}
    return {b.family or b.kind or "other": b.id for b in reversed(book.briefs) if b.wave == 0 and b.id in written}  # fmt: skip


def written_order(book: Book) -> list[str]:
    """The sheets in the order in which they were written: the anchors, then wave after wave."""
    written = {w.id for w in book.works}
    return [b.id for b in sorted(book.briefs, key=lambda b: (b.wave, b.id)) if b.id in written]


def first_and_last(book: Book, count: int = 5) -> tuple[float, float]:
    """The mean share of answered questions of the sheets written first and of those written last."""
    order = written_order(book)
    share = {w.id: depth_of(book, w).share for w in book.works}

    def mean(ids: list[str]) -> float:
        return sum(share[i] for i in ids) / len(ids) if ids else 1.0

    return mean(order[:count]), mean(order[-count:])
