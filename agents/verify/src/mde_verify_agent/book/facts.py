"""The book as numbered lines, packed into calls of a bounded size.

A model answers with the numbers of the lines it means, so code can check that a finding rests on something that is in
the book. The numbers count from 1 in every call. No call holds the whole book: the lines are packed by characters.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field

from mde_spec_core.book import Book, limits
from mde_spec_core.book.checks_builder import sheet_text
from mde_spec_core.book.screens import Layout, ScreenWorks

# one call reads at most this; the dearer price of a long input starts far above it
CALL_TOKENS = 22_000
ADDED = "Added suggestion"  # how a line Verify added begins

_SEARCH = re.compile(r"(?i)\b(search|filter|find)")
_CARD = re.compile(r"(?i)\b(card|row|tile|list)")
_STATES = ("empty", "loading", "failed", "very_full")


def budget_chars() -> int:
    return int(CALL_TOKENS * limits().chars_per_token)


def clip(text: str, most: int = 160) -> str:
    one = " ".join(str(text).split())
    return one if len(one) <= most else one[: most - 1].rstrip() + "…"


@dataclass(frozen=True)
class Row:
    screen: str  # "" when it belongs to the whole app
    ref: str
    text: str


@dataclass
class Block:
    title: str
    rows: list[Row] = field(default_factory=list)


@dataclass
class Pack:
    """What one call reads: its text, and which row stands behind each number."""

    text: str
    numbers: dict[int, Row]

    def screens(self) -> list[str]:
        return sorted({r.screen for r in self.numbers.values() if r.screen})


def pack(blocks: Iterable[Block], most: int | None = None) -> list[Pack]:
    """The blocks in order, a new pack when the next line does not fit. A block that goes on repeats its title, and a
    line already shown in a pack is not shown twice: the block names its number."""
    most = most or budget_chars()
    out: list[Pack] = []
    lines: list[str] = []
    numbers: dict[int, Row] = {}
    seen: dict[Row, int] = {}
    size = 0

    def close() -> None:
        nonlocal lines, numbers, seen, size
        if numbers:
            out.append(Pack("\n".join(lines), numbers))
        lines, numbers, seen, size = [], {}, {}, 0

    for block in blocks:
        title = f"== {block.title} =="
        opened = False
        again: list[int] = []
        for row in block.rows:
            if row in seen:
                again.append(seen[row])
                continue
            line = f"[{len(numbers) + 1}] {row.screen or 'app'} | {row.text}"
            need = len(line) + (0 if opened else len(title) + 1) + 1
            if numbers and size + need > most:
                close()
                opened, again = False, []
                line = f"[1] {row.screen or 'app'} | {row.text}"
                need = len(line) + len(title) + 2
            if not opened:
                lines.append(title)
                opened = True
            n = len(numbers) + 1
            numbers[n], seen[row] = row, n
            lines.append(line)
            size += need
        if again:
            note = f"(also here: {', '.join(f'[{n}]' for n in again)})"
            if not opened:
                lines.append(title)
            lines.append(note)
            size += len(note) + 1
    close()
    return out


# ------------------------------------------------------------------------------------------------ what a screen has
def name_of(book: Book, screen: str) -> str:
    return next((b.name for b in book.briefs if b.id == screen), "")


def screen_list(book: Book) -> str:
    return "\n".join(f"{w.id} {name_of(book, w.id)}: {clip(w.job, 110)}" for w in book.works)


def recommended(book: Book, screen: str) -> Layout | None:
    for looks in book.screen_looks:
        if looks.id == screen and looks.layouts:
            return next((x for x in looks.layouts if x.recommended), looks.layouts[0])
    return None


def added_lines(works: ScreenWorks) -> list[str]:
    """What Verify put on this screen before."""
    return [x.text for x in works.handover if x.text.startswith(ADDED)]


# ------------------------------------------------------------------------------------------------ the same thing
def _bars(book: Book, w: ScreenWorks) -> list[Row]:
    x = recommended(book, w.id)
    if x is None:
        return []
    out = [Row(w.id, x.id, f"bar: {clip(x.bar)}")] if x.bar.strip() else []
    for z in x.zones:
        if z.stays:
            what = ", ".join(f"{p.component} ({clip(p.content, 40)})" for p in z.parts)
            where = f"{z.from_percent}-{z.to_percent}%"
            out.append(Row(w.id, x.id, f"stays in place, {z.name} {where}: {clip(what, 200)}"))
    return out


def _search(book: Book, w: ScreenWorks) -> list[Row]:
    out = [
        Row(w.id, p.id, f"part: {clip(p.what, 90)}, says “{clip(p.says, 60)}”")
        for p in w.parts
        if _SEARCH.search(f"{p.what} {p.says}")
    ]
    out += [
        Row(w.id, i.id, f"input “{clip(i.label, 40)}”: {clip(i.what, 90)}")
        for i in w.inputs
        if _SEARCH.search(f"{i.label} {i.what}")
    ]
    x = recommended(book, w.id)
    for z in x.zones if x else []:
        for p in z.parts:
            if _SEARCH.search(f"{p.component} {p.content}"):
                what = (
                    f"drawn: {p.component} in {z.name}, {clip(p.place, 60)}: {clip(p.content, 60)}"
                )
                out.append(Row(w.id, x.id if x else w.id, what))
    return out


def _buttons(w: ScreenWorks) -> list[Row]:
    out = []
    for a in w.actions:
        then = f" → {a.leads_to}" if a.leads_to else ""
        said = f", says “{clip(a.says, 60)}”" if a.says.strip() else ""
        out.append(Row(w.id, a.id, f"button “{a.label}”: {clip(a.does, 90)}{then}{said}"))
    return out


def _cards(book: Book, w: ScreenWorks) -> list[Row]:
    x = recommended(book, w.id)
    if x is None:
        return []
    return [
        Row(w.id, x.id, f"{p.component} ({p.drawn_as or 'drawn as named'}): {clip(p.content, 110)}")
        for z in x.zones
        for p in z.parts
        if _CARD.search(p.component)
    ]


def _states(w: ScreenWorks) -> list[Row]:
    out = []
    for m in w.moments:
        kind = m.question if m.question in _STATES else ""
        if not kind and not any(s in m.moment.lower() for s in ("empty", "nothing", "no ")):
            continue
        said = f", says “{clip(m.says, 90)}”" if m.says.strip() else ", says nothing"
        can = f", can: {clip(m.can_do, 60)}" if m.can_do.strip() else ""
        out.append(Row(w.id, m.id, f"{kind or 'when'} {clip(m.moment, 50)}: {clip(m.happens, 110)}{said}{can}"))  # fmt: skip
    return out


def same_blocks(book: Book) -> list[Block]:
    """One block per kind of thing, holding that thing from every screen. A kind only one screen has is left out."""
    kinds = [
        ("WHAT STAYS AT THE TOP AND THE BOTTOM", [r for w in book.works for r in _bars(book, w)]),
        ("SEARCH AND FILTERS", [r for w in book.works for r in _search(book, w)]),
        ("BUTTONS AND THEIR WORDS", [r for w in book.works for r in _buttons(w)]),
        ("CARDS AND ROWS", [r for w in book.works for r in _cards(book, w)]),
        ("EMPTY, LOADING, FAILED AND FULL", [r for w in book.works for r in _states(w)]),
    ]
    return [Block(title, rows) for title, rows in kinds if len({r.screen for r in rows}) > 1]


def standing_lines(book: Book) -> str:
    """What the book already says for every screen: nothing of this is a finding."""
    return "\n".join(f"{x.id}: {clip(x.text, 220)}" for x in book.everywhere)


# ------------------------------------------------------------------------------------------------ contradictions
def _person_rows(book: Book) -> list[Row]:
    out = [
        Row("", x.id, f"the person said, {x.record}.{x.kind}: {clip(x.text, 220)}")
        for x in book.lines
        if x.mark == "said"
        and x.kind
        in (
            "money",
            "devices",
            "languages",
            "must_not_look_like",
            "refused",
            "not_part",
        )  # fmt: skip
    ]
    out += [Row("", r.id, f"the person refused: {clip(r.what, 160)}") for r in book.refused]
    return out


def _app_blocks(book: Book) -> list[Block]:
    people = []
    for p in book.people:
        may = "; ".join(f"{x.topic}: {clip(x.text, 90)}" for x in p.lines if x.topic in ("may_see", "may_change", "never_sees"))  # fmt: skip
        places = ", ".join(p.main_places)
        people.append(Row("", p.id, f"{p.name}: first screen {p.first_screen or 'none'}, main places {places or 'none'}. {may}"))  # fmt: skip
    journeys = []
    for f in book.paths:
        steps = " → ".join(f"{s.screen} {clip(s.does, 50)}" for s in f.steps)
        journeys.append(Row("", f.id, f"journey “{f.name}” of {', '.join(f.who)}: {clip(steps, 600)}"))  # fmt: skip
    blocks = [
        Block("WHAT THE PERSON SAID", _person_rows(book)),
        Block("WHO USES THE APP", people),
        Block("JOURNEYS", journeys),
    ]
    return [b for b in blocks if b.rows]


def clash_blocks(book: Book) -> list[Block]:
    """The person's word, the people and the journeys, then one block per rule with the screens it counts on and the
    server calls they use."""
    works = {w.id: w for w in book.works}
    out = _app_blocks(book)
    for rule in book.rules:
        figures = f" Figures: {', '.join(rule.figures)}." if rule.figures else ""
        except_ = f" Except: {clip(rule.exceptions, 120)}." if rule.exceptions.strip() else ""
        rows = [Row("", rule.id, f"rule: {clip(rule.text, 300)}{except_}{figures}")]
        calls: list[str] = []
        for screen in rule.screens:
            w = works.get(screen)
            if w is None:
                continue
            for a in w.actions:
                when = "; ".join(clip(c.condition, 60) for c in a.works_when)
                when = f", only when {when}" if when else ""
                rows.append(Row(screen, a.id, f"button “{a.label}”: {clip(a.does, 90)}{when}"))
                calls.append(a.operation)
            rows += [Row(screen, m.id, f"when {clip(m.moment, 50)}: {clip(m.happens, 90)} “{clip(m.says, 70)}”") for m in w.moments]  # fmt: skip
        for name in dict.fromkeys([*rule.operations, *calls]):
            op = book.operation(name)
            if op is not None:
                errors = "; ".join(f"{e.code} when {clip(e.when, 50)}" for e in op.errors)
                rows.append(Row("", op.id, f"server call {op.name}: {clip(op.does, 200)}. Errors: {errors or 'none'}"))  # fmt: skip
        if len(rows) > 1:
            out.append(Block(f"{rule.id} AND WHERE IT COUNTS", rows))
    return out


# ------------------------------------------------------------------------------------------------ whole sheets
def sheet_packs(book: Book, screens: Sequence[str], most: int | None = None) -> list[tuple[list[str], str]]:  # fmt: skip
    """``(screens, their sheets)``, a few at a time. One sheet larger than the budget goes alone."""
    most = most or budget_chars()
    briefs = {b.id: b for b in book.briefs}
    out: list[tuple[list[str], str]] = []
    held: list[str] = []
    texts: list[str] = []
    size = 0
    for w in book.works:
        if w.id not in screens:
            continue
        b = briefs.get(w.id)
        main = " (a main screen)" if b and b.main else ""
        text = f"=== {w.id} {name_of(book, w.id)}{main}\n{sheet_text(book, w)}"
        if held and size + len(text) > most:
            out.append((held, "\n\n".join(texts)))
            held, texts, size = [], [], 0
        held.append(w.id)
        texts.append(text)
        size += len(text) + 2
    if held:
        out.append((held, "\n\n".join(texts)))
    return out


def ids_of(works: ScreenWorks) -> set[str]:
    rows = (*works.parts, *works.inputs, *works.actions, *works.moments, *works.tests, *works.handover)  # fmt: skip
    return {works.id, *(x.id for x in rows)}
