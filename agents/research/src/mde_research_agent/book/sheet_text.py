"""A written sheet as plain text, for the calls that read one: the developer who asks, the second writing and the repair.

Every line carries its address (``states[1]``), its mark and its finds, so that a problem that code names can be found.
"""

from __future__ import annotations

import re
from collections.abc import Iterable

from mde_research_agent.domain.book import (
    AppWay,
    ContentRecord,
    FeatureSheet,
    JourneySheet,
    LayoutBody,
    LayoutRef,
    Line,
    Part,
    ScreenSheet,
    SheetBase,
)

_END = re.compile(r"(?:(?<=[.!?])|(?<=[.!?][”“»\"]))\s+")


_CLOSES = {"“": "”", "„": "“”", "«": "»", '"': '"'}


def _in_quotes(text: str) -> set[int]:
    """The places inside quotation marks that are closed again."""
    inside: set[int] = set()
    start, ends = -1, ""
    for i, c in enumerate(text):
        if ends and c in ends:
            inside.update(range(start, i + 1))
            ends = ""
        elif not ends and c in _CLOSES:
            start, ends = i, _CLOSES[c]
    return inside


def cut(text: str, limit: int) -> str:
    """At most ``limit`` characters, cut after a sentence when there is one, else after a word. Never after a sentence inside
    quotation marks: half of a text of the app is a wrong text."""
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    inside = _in_quotes(text)
    ends = [
        m.start() for m in _END.finditer(text) if m.start() <= limit and m.start() not in inside
    ]
    return text[: ends[-1]] if ends else text[: limit - 4].rsplit(" ", 1)[0] + " ..."


def _marked(line: Line) -> str:
    finds = f" {', '.join(line.finds)}" if line.finds else ""
    return f"{line.text} ({line.mark}{finds})"


def _rows(name: str, lines: Iterable[Line], *heads: str) -> list[str]:
    """``states[1] loading: what one sees (usual); way_out: a button`` for each line; ``heads`` stand before the text, every
    other field of the record behind it."""
    out: list[str] = []
    for i, line in enumerate(lines):
        head = ", ".join(str(getattr(line, h)) for h in heads if getattr(line, h))
        more = []
        for field in type(line).model_fields:
            if field in ("text", "mark", "finds", *heads):
                continue
            value = getattr(line, field)
            text = ", ".join(value) if isinstance(value, list) else str(value or "")
            if text:
                more.append(f"{field}: {text}")
        body = "; ".join([_marked(line), *more])
        out.append(f"{name}[{i}] {head + ': ' if head else ''}{body}")
    return out


def _ways(ways: Iterable[AppWay]) -> list[str]:
    out: list[str] = []
    for i, w in enumerate(ways):
        out += [f"ways[{i}] {w.app}.{row}" for row in _rows("steps", w.steps)]
        out += [f"ways[{i}] {w.app} good: {w.good}"] if w.good else []
        out += [f"ways[{i}] {w.app} weak: {w.weak}"] if w.weak else []
    return out


def part_text(p: Part) -> str:
    size = f"{p.width or '?'} x {p.height or '?'} percent" if p.width or p.height else ""
    named = (
        ("shape", p.shape),
        ("shows", p.content),
        ("text", p.text_style),
        ("colour", p.colour),
        ("tap", p.tap),
        ("states", p.states),
    )
    return "; ".join(x for x in (p.what, p.place, size, *(f"{k}: {v}" for k, v in named if v)) if x)


def layout_text(y: LayoutBody) -> str:
    out = [y.idea]
    for z in y.zones:
        above = f", above {z.above}" if z.above else ""
        out.append(f"{z.top}-{z.bottom} percent, {z.behaves}{above}: {z.name}")
        out += [f"  - {part_text(p)}" for p in z.parts]
    out += [f"after: {t}" for t in y.after]
    if y.colours:
        out.append("colours: " + ", ".join(f"{c.role} {c.colour}" for c in y.colours))
    out += [f"letters: {y.letters}"] if y.letters else []
    out += [f"density: {y.density}"] if y.density else []
    out += [f"states: {', '.join(y.states)}"] if y.states else []
    if isinstance(y, LayoutRef):
        out += [f"good: {t}" for t in y.good] + [f"not to take: {t}" for t in y.not_to_take]
    return "\n".join(x for x in out if x)


def sheet_text(s: SheetBase) -> str:
    """The whole sheet, one statement for each line."""
    out = [f"{s.number} {s.name} ({type(s).__name__.removesuffix('Sheet').lower()}, {s.depth})"]
    out += [f"in_short: {_marked(s.in_short)}"] if s.in_short else []
    if isinstance(s, FeatureSheet):
        out += _ways(s.ways) + _rows("steps", s.steps) + _rows("states", s.states, "state")
        for name in ("limits", "special", "goes_wrong", "other_side"):
            out += _rows(name, getattr(s, name))
    elif isinstance(s, JourneySheet):
        out += _ways(s.ways)
        for i, st in enumerate(s.steps):
            out.append(f"steps[{i}] {st.step}" + (f" [{st.screen}]" if st.screen else ""))
            out += [
                f"steps[{i}].{n}: {_marked(getattr(st, n))}" for n in ("does", "wants", "fears")
            ]
        out += _rows("gives_up", s.gives_up) + _rows("what_if", s.what_if, "case")
        out += _rows("messages", s.messages, "when", "to")
        for i, x in enumerate(s.stories):
            done = "; ".join(x.done_when)
            out.append(
                f"stories[{i}] {x.who} wants {x.wants} so that {x.so_that}; done when: {done}"
            )
    elif isinstance(s, ScreenSheet):
        out += [f"first_question: {_marked(s.first_question)}"] if s.first_question else []
        out += _rows("content", s.content, "part") + _rows("buttons", s.buttons, "button")
        for i, way in enumerate(s.ways):
            out += _rows(f"ways[{i}] {way.app}", way.steps)
        out += _rows("states", s.states, "state") + _rows("rules", s.rules)
        out += _rows("data", s.data) + _rows("pictures", s.pictures)
        out += _rows("filter_sort", s.filter_sort)
        out += _rows("components", s.components, "part", "option")
        out += [f"references: {', '.join(s.references)}"] if s.references else []
        out += [f"no_reference: {s.no_reference}"] if s.no_reference else []
        for i, y in enumerate(s.layouts):
            out.append(f"layouts[{i}] {y.name}")
            out += layout_text(y).splitlines()
            out += [f"fits_when: {y.fits_when}", f"trade_off: {y.trade_off}"]
            out += [f"borrows: {', '.join(y.borrows)}"] if y.borrows else []
    out += _rows("against_user", s.against_user) + _rows("guesses", s.guesses, "number")
    for i, p in enumerate(s.open_points):
        out.append(f"open_points[{i}] {p.question} ({p.belongs_to}); until_then: {p.until_then}")
    out += _rows("advice", s.advice)
    return "\n".join(out)


def content_text(records: Iterable[ContentRecord]) -> str:
    out: list[str] = []
    for j in records:
        out.append(f"{j.id} {j.thing} ({j.language})")
        for name in ("entries", "samples", "longest", "hard_cases", "words"):
            out += _rows(name, getattr(j, name))
        out += _rows("figures", j.figures)
    return "\n".join(out)


def in_short(s: SheetBase) -> str:
    """What a neighbour needs to know of a sheet: its sentence and what one does there."""
    out = [f"{s.number} {s.name}:"]
    if s.in_short:
        out.append(s.in_short.text)
    if isinstance(s, FeatureSheet):
        out += [x.text for x in s.steps]
    elif isinstance(s, JourneySheet):
        out += [st.does.text for st in s.steps]
    elif isinstance(s, ScreenSheet):
        out += [f"{b.button}: {b.follows or b.text}" for b in s.buttons]
    return " ".join(x if x.endswith((".", ":", "!", "?")) else f"{x}." for x in out if x)
