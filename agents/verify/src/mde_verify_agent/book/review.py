"""Read the book, ask, and keep only what checks out.

A model's row is kept when its screen exists and, where it compares, the lines it names are really there. Code decides
how serious a finding is: a model never blocks a build. What rests under the screens (rules, data, server calls) is
reported and left as it is, because the screens were written from it.
"""

from __future__ import annotations

import asyncio
import json
import re
from collections.abc import Callable, Sequence
from typing import Any

from mde_spec_core.book import Book
from mde_spec_core.book.screens import ScreenWorks
from mde_spec_core.verify_port import BookAdd, BookAsk, BookNote, BookReview, Defect, Half
from mde_verify_agent.book import facts
from mde_verify_agent.book.calls import CLASH, ENRICH, SAME, THIN
from mde_verify_agent.book.calls.clash.schema import ClashIn, ClashRow
from mde_verify_agent.book.calls.enrich.schema import EnrichIn, EnrichRow
from mde_verify_agent.book.calls.same.schema import SameIn, SameRow
from mde_verify_agent.book.calls.thin.schema import ThinIn, ThinRow
from mde_verify_agent.book.choices import missing_choices

MOST_PER_CALL = 10
# what Spec left open on one screen can be dozens of checklist lines: a writer is asked the first few
LEFT_PER_SCREEN = 6
_NOT_SAID = (
    ": not said: "  # how Spec marks an unanswered checklist line, beside its critic's questions
)
_QUOTES = re.compile('[“”„"]')
_LINK = re.compile(r"(?i)https?:|www\.")
_UNSURE = "If this is not so, change nothing and say why in closed."


def _side(on: str) -> Half:
    return "works" if on == "what_it_does" else "layouts"


def _unquoted(text: str) -> str:
    """A sentence in quotes would become a text of the app; a suggestion is none."""
    return " ".join(_QUOTES.sub("", text).split())


def _report(cls: str, node: str, reason: str, change: str, *, source: str = "model") -> Defect:
    return Defect(
        id="",
        cls=cls,  # type: ignore[arg-type]
        node=node,
        change=change,
        reason=reason,
        severity="warning",
        source=source,  # type: ignore[arg-type]
        code="VERIFY",
    )


class _Part:
    """What one question to the model led to."""

    def __init__(self) -> None:
        self.out = BookReview()

    def drop(self, why: str) -> None:
        self.out.dropped.append(why)


# ------------------------------------------------------------------------------------------------ the same thing
def _same_row(book: Book, p: facts.Pack, row: SameRow, part: _Part) -> bool:
    lines = [p.numbers[n] for n in row.lines if n in p.numbers]
    screens = {x.screen for x in lines if x.screen}
    if not any(w.id == row.screen for w in book.works) or not row.change.strip() or not lines:
        part.drop(f"same, {row.screen}: no such screen or no such line")
        return False
    others = screens - {row.screen}
    if row.problem == "missing_here":
        stands = bool(others)
    elif row.problem == "two_of_one_thing":
        stands = row.screen in screens and len(set(lines)) > 1
    else:
        stands = row.screen in screens and bool(others)
    if not stands:
        part.drop(f"same, {row.screen}: the lines do not show a difference")
        return False
    seen = "; ".join(f"{x.screen} {facts.clip(x.text, 140)}" for x in lines[:4])
    question = f"The same thing is written differently across the app: {facts.clip(row.change, 400)} Seen: {seen}. {_UNSURE}"  # fmt: skip
    part.out.notes.append(BookNote(screen=row.screen, half=_side(row.on), source="same", question=question))  # fmt: skip
    return True


# ------------------------------------------------------------------------------------------------ contradictions
def _clash_row(book: Book, p: facts.Pack, row: ClashRow, part: _Part) -> bool:
    lines = [p.numbers[n] for n in row.lines if n in p.numbers]
    alone = row.problem in ("nobody_serves_it", "against_the_person")
    if not row.change.strip() or len(set(lines)) < (1 if alone else 2):
        part.drop(f"clash, {row.screen or row.fault_in}: fewer lines than a contradiction needs")
        return False
    seen = "; ".join(facts.clip(f"{x.screen} {x.text}".strip(), 160) for x in lines[:4])
    change = facts.clip(row.change, 400)
    written = any(w.id == row.screen for w in book.works)
    if row.fault_in != "screen" or not row.screen:
        node = next((x.ref for x in lines if not x.screen), lines[0].ref)
        cls = "C" if row.only_the_person_can_decide else "B"
        part.out.open.append(_report(cls, node, f"Contradiction: {seen}", change))
        return True
    if not written or (not alone and row.screen not in {x.screen for x in lines}):
        part.drop(f"clash, {row.screen}: the lines are not about this screen")
        return False
    if row.only_the_person_can_decide:
        part.out.open.append(_report("C", row.screen, f"Contradiction: {seen}", change))
        return True
    question = f"This contradicts another part of the app: {change} Seen: {seen}. {_UNSURE}"
    part.out.notes.append(BookNote(screen=row.screen, half="works", source="clash", question=question))  # fmt: skip
    return True


# ------------------------------------------------------------------------------------------------ thin screens
def _thin_row(book: Book, screens: Sequence[str], row: ThinRow, part: _Part) -> bool:
    if row.screen not in screens or not row.question.strip():
        part.drop(f"thin, {row.screen}: not one of the screens shown")
        return False
    works = next(w for w in book.works if w.id == row.screen)
    about = row.about.strip()
    if about and about not in facts.ids_of(works) and not about.startswith(f"{row.screen}.layout."):
        part.drop(f"thin, {row.screen}: no row {about}")
        return False
    start = f"{about}: " if about and about != row.screen else ""
    half: Half = "layouts" if row.kind == "look" else "works"
    question = f"A builder would have to make this up. {start}{facts.clip(row.question, 400)}"
    part.out.notes.append(BookNote(screen=row.screen, half=half, source="thin", question=question))
    return True


# ------------------------------------------------------------------------------------------------ a richer look
def _has_picture(book: Book, works: ScreenWorks) -> bool:
    x = facts.recommended(book, works.id)
    return any(p.drawn_as == "picture" for z in (x.zones if x else []) for p in z.parts)


def wanted(book: Book) -> dict[str, list[str]]:
    """What each main screen may get, decided by code: the first screen may get more on it, a screen with no movement
    a movement, one with no special moment a moment or an effect, one with no picture a picture. A screen Verify has
    added to gets nothing more."""
    mains = {b.id for b in book.briefs if b.main}
    first = book.people[0].first_screen if book.people else ""
    out: dict[str, list[str]] = {}
    for w in book.works:
        if (w.id not in mains and w.id != first) or facts.added_lines(w):
            continue
        x = facts.recommended(book, w.id)
        kinds = ["first_screen"] if w.id == first else []
        if x is None or not x.moves:
            kinds.append("motion")
        if x is None or not x.remembered_for.strip():
            kinds += ["highlight", "effect"]
        if not _has_picture(book, w):
            kinds.append("picture")
        if kinds:
            out[w.id] = kinds
    return out


def _character(book: Book) -> str:
    rows = [f"Must hold: {x}" for x in book.character.must_hold]
    rows += [f"Never: {x}" for x in book.character.must_not]
    if book.looks:
        look = next((x for x in book.looks if x.number == book.meta.chosen_look), book.looks[0])
        rows.append(f"The look: {look.name}. {facts.clip(look.idea, 300)}")
        rows += [f"How it moves: {m.what} ({m.why})" for m in look.motion]
    return "\n".join(rows)


def _main_sheet(book: Book, works: ScreenWorks) -> str:
    x = facts.recommended(book, works.id)
    data: dict[str, Any] = {
        "job": works.job,
        "first_question": works.first_question,
        "shows": [facts.clip(p.what, 80) for p in works.parts],
        "buttons": [a.label for a in works.actions],
    }
    if x is not None:
        data |= {
            "layout": facts.clip(x.idea, 240),
            "moves": [m.what for m in x.moves],
            "remembered_for": x.remembered_for,
        }
    name = facts.name_of(book, works.id)
    return f"=== {works.id} {name}\n{json.dumps(data, ensure_ascii=False, separators=(',', ':'))}"


def _enrich_row(book: Book, may: dict[str, list[str]], row: EnrichRow, part: _Part) -> bool:
    add = _unquoted(row.add)
    every = " ".join([row.add, row.without_it, row.subject, row.search_words])
    if row.kind not in may.get(row.screen, ()) or not add or _LINK.search(every):
        part.drop(f"enrich, {row.screen}: {row.kind} was not asked for, is empty or holds a link")
        return False
    without = _unquoted(row.without_it)
    if row.kind in ("motion", "effect") and not without:
        part.drop(f"enrich, {row.screen}: {row.kind} without saying what shows without it")
        return False
    if row.kind == "picture":
        subject, search = _unquoted(row.subject), _unquoted(row.search_words)
        if not subject or not search:
            part.drop(f"enrich, {row.screen}: a picture without subject or search words")
            return False
        text = f"picture: {add} Subject: {subject}. Mood: {_unquoted(row.mood)}. Search words: {search}."  # fmt: skip
    elif row.kind == "motion":
        text = f"motion: {add} Without it: {without}"
    elif row.kind == "effect":
        text = f"effect: {add} Without it: {without}"
    elif row.kind == "highlight":
        text = f"a moment worth a special look: {add}"
    else:
        text = f"first screen: {add}"
        question = (
            f"This screen is opened first and sets the level of the whole app. {facts.clip(row.add, 400)} Take it only "
            "from what the app already knows: no new function and no new server call."
        )
        part.out.notes.append(BookNote(screen=row.screen, half=_side(row.on), source="enrich", question=question))  # fmt: skip
    part.out.added.append(BookAdd(screen=row.screen, text=f"{facts.ADDED}, {text}"))
    return True


# ------------------------------------------------------------------------------------------------ what Spec left open
def left_open(book: Book) -> list[BookNote]:
    """What a sheet leaves open, at most ``LEFT_PER_SCREEN`` lines of a screen: the critic's questions first
    (``left_open``), then unanswered lines of Spec's checklist (``checklist``)."""
    out = []
    for w in book.works:
        asked = sorted(dict.fromkeys(w.still_open), key=lambda q: _NOT_SAID in q)
        for q in asked[:LEFT_PER_SCREEN]:
            source = "checklist" if _NOT_SAID in q else "left_open"
            question = f"Nobody has answered this yet: {facts.clip(q.split(_NOT_SAID, 1)[-1], 500)} Decide it the way a normal app of this kind would, write it on the sheet and say that you decided it."  # fmt: skip
            out.append(BookNote(screen=w.id, half="works", source=source, question=question, about=q))  # fmt: skip
    return out


# ------------------------------------------------------------------------------------------------ bare buttons
def bare_buttons(book: Book) -> list[BookNote]:
    """A button whose sheet says in one or two words what it does: the builder would have to make the rest up."""
    out = []
    for w in book.works:
        for a in [a for a in w.actions if len(a.does.split()) < 3][:LEFT_PER_SCREEN]:
            question = f"A builder would have to make this up. {a.id} ({_unquoted(a.label)}) says nothing about what it does beyond: {_unquoted(a.does) or 'nothing'}. Write what happens when it is touched, where it leads and what can go wrong."  # fmt: skip
            out.append(BookNote(screen=w.id, half="works", source="thin", question=question))
    return out


# ------------------------------------------------------------------------------------------------ all of it
async def _one(
    ask: BookAsk,
    call: Any,
    given: Any,
    *,
    order: str,
    about: Sequence[str],
    name: str,
    keep: Callable[[Any, _Part], bool],
) -> _Part:
    part = _Part()
    got = await ask(call, given, order=order, about=about)
    if got is None:
        part.out.not_checked.append(name)
        return part
    kept = 0
    for row in got.found:
        if kept >= MOST_PER_CALL:
            part.drop(f"{call.id}: more than {MOST_PER_CALL} findings")
            break
        kept += keep(row, part)
    return part


def questions(book: Book, ask: BookAsk) -> list[Any]:
    """Every question this book gets, as calls not yet started."""
    screens, standing = facts.screen_list(book), facts.standing_lines(book)
    out = []
    for i, p in enumerate(facts.pack(facts.same_blocks(book)), 1):
        given = SameIn(screens=screens, standing=standing, lines=p.text)
        out.append(_one(ask, SAME, given, order=f"same {i}", about=p.screens(), name=f"the same thing across screens, part {i}", keep=lambda row, part, p=p: _same_row(book, p, row, part)))  # fmt: skip
    for i, p in enumerate(facts.pack(facts.clash_blocks(book)), 1):
        given_clash = ClashIn(screens=screens, standing=standing, lines=p.text)
        out.append(_one(ask, CLASH, given_clash, order=f"clash {i}", about=p.screens(), name=f"contradictions, part {i}", keep=lambda row, part, p=p: _clash_row(book, p, row, part)))  # fmt: skip
    for shown, text in facts.sheet_packs(book, [w.id for w in book.works]):
        given_thin = ThinIn(screens=shown, standing=standing, sheets=text)
        out.append(_one(ask, THIN, given_thin, order="+".join(shown), about=shown, name=f"thin screens {', '.join(shown)}", keep=lambda row, part, s=shown: _thin_row(book, s, row, part)))  # fmt: skip
    may = wanted(book)
    if may:
        sheets = "\n".join(_main_sheet(book, w) for w in book.works if w.id in may)
        listed = "\n".join(f"{s}: {', '.join(k)}" for s, k in may.items())
        given_rich = EnrichIn(screens=list(may), wanted=listed, character=_character(book), sheets=sheets)  # fmt: skip
        out.append(_one(ask, ENRICH, given_rich, order="main screens", about=list(may), name="a richer look for the main screens", keep=lambda row, part: _enrich_row(book, may, row, part)))  # fmt: skip
    return out


async def _all(asked: Sequence[Any]) -> list[_Part]:
    """All run to the end, then the first failure is raised: no call goes on spending after the step stopped."""
    results = await asyncio.gather(*asked, return_exceptions=True)
    for r in results:
        if isinstance(r, BaseException):
            raise r
    return [r for r in results if isinstance(r, _Part)]


async def review(book: Book, ask: BookAsk) -> BookReview:
    """The whole of it. Code first: the person's choices, what Spec left open and buttons that say nothing; then the questions, side by side. The
    parts are joined in the order of the questions, so the same answers give the same review."""
    out = BookReview()
    restored = missing_choices(book)
    out.hold, out.refuse = restored.hold, restored.refuse
    out.open = [_report("B", n, why, change, source="code") for n, why, change in restored.open]
    out.notes = left_open(book) + bare_buttons(book)
    for part in await _all(questions(book, ask)):
        out.notes += part.out.notes
        out.added += part.out.added
        out.open += part.out.open
        out.not_checked += part.out.not_checked
        out.dropped += part.out.dropped
    out.notes = list({(n.screen, n.half, n.question): n for n in out.notes}.values())
    # a screen is not written again for the checklist alone: its lines ride along where something else is asked
    other = {n.screen for n in out.notes if n.source != "checklist"}
    out.notes = [n for n in out.notes if n.source != "checklist" or n.screen in other]
    for n, d in enumerate(out.open, 1):
        d.id = f"V-{n:03d}"
    return out
