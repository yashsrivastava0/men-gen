"""Put the nested sheets together from the flat records of a model.

A record that belongs nowhere (an unknown sheet, an app that is not in the cast, a zone of no layout, an empty text) is left out
with a note; nothing here raises, and nothing is judged: whether a line is true is the business of the checks.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel

from mde_research_agent.book.sheet_data import say, writing
from mde_research_agent.calls.book import wire
from mde_research_agent.domain.book import (
    AnswerBody,
    AppWay,
    BuildBody,
    ButtonLine,
    ContentBody,
    ContentLine,
    FeatureBody,
    FigureLine,
    JourneyBody,
    JourneyStep,
    Line,
    MessageLine,
    OptionLine,
    OurLayout,
    Part,
    ScreenBody,
    StateLine,
    StoryLine,
    Touch,
    WhatIfLine,
    WordLine,
    Zone,
)

Body = FeatureBody | JourneyBody | ScreenBody | ContentBody | BuildBody | AnswerBody
_ID = re.compile(r"[A-Za-z]+-?\d+|[A-Z]{3,}")


@dataclass
class Build:
    """What the parts of one answer are put together with."""

    names: Mapping[str, str]  # number of a sheet -> its name
    apps: Mapping[str, str]  # X id -> name
    adding: bool = False  # the lines will be added to a sheet that has its opening line already
    notes: list[str] = field(default_factory=list)

    def drop(self, what: str, why: str) -> None:
        self.notes.append(f"left out: {why}: {' '.join(what.split())[:120]}")

    def of(self, records: Iterable[Any], sheet: str) -> list[Any]:
        """The records of one sheet that say something."""
        out = []
        for r in records:
            if r.sheet.strip() != sheet:
                continue
            if not getattr(r, "text", "x").strip():
                self.drop(repr(r), "a line without words")
                continue
            out.append(r)
        return out

    def strays(self, out: BaseModel) -> None:
        for name in type(out).model_fields:
            for r in getattr(out, name):
                if r.sheet.strip() not in self.names:
                    self.drop(repr(r), f"no such sheet {r.sheet}")

    def app(self, given: str) -> str:
        """An app by its number, or by its name when the model wrote that; "" when it is not in the cast."""
        word = given.strip()
        if word in self.apps:
            return word
        found = [i for i in ids([word]) if i in self.apps]
        by_name = [i for i, name in self.apps.items() if name.casefold() == word.casefold()]
        return (found or by_name or [""])[0]


def ids(given: Iterable[str]) -> list[str]:
    """Clean record numbers: ``["K001, K002", " (K003)"]`` gives three. Each once, in order."""
    out: list[str] = []
    for text in given:
        for i in _ID.findall(text) or ([text.strip()] if text.strip() else []):
            if i not in out:
                out.append(i)
    return out


def _line(r: wire.Rec) -> dict[str, Any]:
    return {"text": r.text.strip(), "mark": r.mark, "rests_on": ids(r.rests_on)}


def _plain(records: Iterable[Any], part: str) -> list[Line]:
    return [Line(**_line(r)) for r in records if r.part == part]


def _head(
    b: Build,
    out: Any,
    sheet: str,
    records: Sequence[Any],
    part: str,
    bodies: Sequence[list[Any]] = (),
) -> Line:
    """The one line a sheet opens with. When the model forgot it, the first line of the sheet moves up (it is not copied);
    when none can move, a neutral sentence points below, and only an empty sheet says that nothing was found."""
    first = _plain(records, part)
    for extra in first[1:]:
        b.drop(extra.text, f"a second opening line of {sheet}")
    if first:
        return first[0]
    moved = None if b.adding else _first_out(bodies)
    name = b.names[sheet]
    return moved or (see_below(name) if speaks(out, sheet) else nothing_found(name))


def nothing_found(name: str) -> Line:
    return Line(text=say("nothing_found", name=name), mark="usual")


def see_below(name: str) -> Line:
    return Line(text=say("see_below", name=name), mark="usual")


def _first_out(lists: Iterable[list[Any]]) -> Line | None:
    """Take the first plain line out of the lists."""
    for lines in lists:
        if lines and type(lines[0]) is Line:
            return lines.pop(0)
    return None


def _app_ways(b: Build, records: Sequence[Any]) -> list[AppWay]:
    ways: dict[str, tuple[list[Line], list[Line]]] = {}
    for r in records:
        if r.part not in ("app_step", "app_detail"):
            continue
        app = b.app(r.app)
        if not app:
            b.drop(r.text, f"no such app {r.app}")
            continue
        steps, details = ways.setdefault(app, ([], []))
        (steps if r.part == "app_step" else details).append(Line(**_line(r)))
    return [AppWay(app=a, steps=steps, details=details) for a, (steps, details) in ways.items()]


def _states(records: Iterable[wire.StateRec]) -> list[StateLine]:
    return [
        StateLine.model_validate({"state": r.state, "name": r.name.strip(), **_line(r)})
        for r in records
    ]


def _feature(b: Build, out: wire.FeaturesOut, sheet: str) -> FeatureBody:
    lines = b.of(out.lines, sheet)
    ways, steps, limits = _app_ways(b, lines), _plain(lines, "step"), _plain(lines, "limit")
    special = _plain(lines, "special_case")
    head = _head(b, out, sheet, lines, "in_short", [steps, limits, special])
    return FeatureBody(
        in_short=head,
        app_ways=ways,
        steps=steps,
        states=_states(b.of(out.states, sheet)),
        limits=limits,
        special_cases=special,
        goes_wrong=_plain(lines, "goes_wrong"),
        other_side=_plain(lines, "other_side"),
        left_open=_plain(lines, "left_open"),
        advice=_plain(lines, "advice"),
    )


def _journey(b: Build, out: wire.JourneysOut, sheet: str) -> JourneyBody:
    lines = b.of(out.lines, sheet)
    ways, gives_up = _app_ways(b, lines), _plain(lines, "gives_up")
    head = _head(b, out, sheet, lines, "in_short", [gives_up])
    return JourneyBody(
        in_short=head,
        steps=[
            JourneyStep(
                screen=(ids([r.screen]) or [""])[0], wants=r.wants, fears=r.fears, **_line(r)
            )
            for r in b.of(out.steps, sheet)
        ],
        app_ways=ways,
        gives_up=gives_up,
        what_ifs=[WhatIfLine(case=r.case, **_line(r)) for r in b.of(out.what_ifs, sheet)],
        messages=[
            MessageLine(moment=r.moment, to=r.to, **_line(r)) for r in b.of(out.messages, sheet)
        ],
        stories=[StoryLine(done_when=r.done_when, **_line(r)) for r in b.of(out.stories, sheet)],
        left_open=_plain(lines, "left_open"),
        advice=_plain(lines, "advice"),
    )


def close_zones(zones: Sequence[Zone], slip: int) -> list[Zone]:
    """Sorted from top to bottom, with holes and overlaps of a few per cent closed: that is rounding, not content."""
    out: list[Zone] = []
    for z in sorted(zones, key=lambda z: (z.from_pct, z.to_pct)):
        before = out[-1].to_pct if out else 0
        start = before if abs(z.from_pct - before) <= slip else z.from_pct
        out.append(z.model_copy(update={"from_pct": start}))
    if out and 0 < 100 - out[-1].to_pct <= slip:
        out[-1] = out[-1].model_copy(update={"to_pct": 100})
    return out


def _layouts(b: Build, out: wire.ScreensOut, sheet: str) -> list[OurLayout]:
    w = writing()
    made: list[OurLayout] = []
    zones, parts, touches = (b.of(x, sheet) for x in (out.zones, out.parts, out.touches))
    for y in b.of(out.layouts, sheet):
        letter = y.layout.strip().casefold()
        mine = [z for z in zones if z.layout.strip().casefold() == letter]
        if not mine:
            b.drop(y.name, f"a layout of {sheet} without zones")
            continue
        built = [
            Zone(
                name=z.zone,
                from_pct=z.from_pct,
                to_pct=z.to_pct,
                holds=[
                    Part(what=p.what, place=p.place, size=p.size, shape=p.shape, content=p.content)
                    for p in parts
                    if (p.layout.strip().casefold(), p.zone.strip()) == (letter, z.zone.strip())
                ],
            )
            for z in mine
        ]
        names = {z.zone.strip() for z in mine}
        for p in parts:
            if p.layout.strip().casefold() == letter and p.zone.strip() not in names:
                b.drop(p.what, f"no zone {p.zone} in layout {letter} of {sheet}")
        made.append(
            OurLayout(
                text=y.text,
                mark="advice",
                rests_on=ids(y.rests_on),
                name=y.name,
                good_when=y.good_when,
                zones=close_zones(built, w.zone_slip),
                fixed=y.fixed,
                scrolls=y.scrolls,
                layers=y.layers,
                touches=[
                    Touch(on=t.on, follows=t.follows)
                    for t in touches
                    if t.layout.strip().casefold() == letter
                ],
                style=y.style,
            )
        )
    for extra in made[w.most_layouts :]:
        b.drop(extra.name, f"more layouts than {w.most_layouts} for {sheet}")
    return made[: w.most_layouts]


def _screen(b: Build, out: wire.ScreensOut, sheet: str) -> ScreenBody:
    lines = b.of(out.lines, sheet)
    ways, content = _app_ways(b, lines), _plain(lines, "content")
    return ScreenBody(
        first_question=_head(b, out, sheet, lines, "first_question"),
        content=content,
        buttons=[
            ButtonLine(name=r.name, states=r.states, follows=r.follows, **_line(r))
            for r in b.of(out.buttons, sheet)
        ],
        states=_states(b.of(out.states, sheet)),
        filter_sort=_plain(lines, "filter_sort"),
        components=[
            OptionLine(part=r.piece, option=r.option, fits_when=r.fits_when, **_line(r))
            for r in b.of(out.components, sheet)
        ],
        app_ways=ways,
        our_layouts=_layouts(b, out, sheet),
        left_open=_plain(lines, "left_open"),
        advice=_plain(lines, "advice"),
    )


def _content(b: Build, out: wire.ContentOut, sheet: str) -> ContentBody:
    return ContentBody(
        values=[
            ContentLine(field=r.field, kind=r.kind, language=r.language, **_line(r))
            for r in b.of(out.values, sheet)
        ],
        figures=[
            FigureLine(what=r.what, low=r.low, high=r.high, **_line(r))
            for r in b.of(out.figures, sheet)
        ],
        words=[
            WordLine(word=r.word, language=r.language, meaning=r.meaning, **_line(r))
            for r in b.of(out.words, sheet)
        ],
    )


def _build(b: Build, out: wire.BuildOut, sheet: str) -> BuildBody:
    lines = b.of(out.lines, sheet)
    runs = [r.runs_in for r in b.of(out.runs_in, sheet)]
    return BuildBody(
        offers=_plain(lines, "offer"),
        runs_in=runs[0] if runs else "not_stated",
        problems=_plain(lines, "problem"),
        advice=_plain(lines, "advice"),
    )


def _answer(b: Build, out: wire.AnswersOut, sheet: str) -> AnswerBody:
    lines = b.of(out.lines, sheet)
    rest = _plain(lines, "line")
    return AnswerBody(in_short=_head(b, out, sheet, lines, "in_short", [rest]), lines=rest)


MAKERS: dict[wire.Kind, Callable[[Build, Any, str], Body]] = {
    "feature": _feature,
    "path": _journey,
    "screen": _screen,
    "content": _content,
    "build": _build,
    "answer": _answer,
}


def speaks(out: Any, sheet: str) -> bool:
    """Does the answer hold a line about this sheet?"""
    return any(
        r.sheet.strip() == sheet and getattr(r, "text", "").strip()
        for name in type(out).model_fields
        for r in getattr(out, name)
    )


def has_lines(out: Any, sheet: str) -> bool:
    """Did the model say anything about this sheet? A verdict alone counts: "not found" is an answer."""
    verdicts = getattr(out, "verdicts", [])
    return speaks(out, sheet) or any(v.sheet.strip() == sheet for v in verdicts)


def bodies(b: Build, kind: wire.Kind, out: Any) -> dict[str, Body]:
    """One body for each sheet the answer says something about."""
    b.strays(out)
    return {sheet: MAKERS[kind](b, out, sheet) for sheet in b.names if has_lines(out, sheet)}


def join(old: Body, new: Body, name: str) -> Body:
    """The old body with the lists of the new one behind its own. A line that is there already is not told twice."""
    more: dict[str, Any] = {}
    for part in type(old).model_fields:
        a, z = getattr(old, part), getattr(new, part)
        if part == "app_ways":
            more[part] = _join_ways(a, z)
        elif isinstance(a, list):
            more[part] = [*a, *(item for item in z if item not in a)]
    head = "first_question" if isinstance(old, ScreenBody) else "in_short"
    if getattr(old, head, None) == nothing_found(name) and any(more.values()):  # found since
        lists = [more[p] for p in ("steps", "lines", "limits", "gives_up") if p in more]
        more[head] = _first_out(lists) or see_below(name)
    return old.model_copy(update=more)


def _join_ways(old: Sequence[AppWay], new: Sequence[AppWay]) -> list[AppWay]:
    out = {w.app: w for w in old}
    for w in new:
        have = out.get(w.app)
        out[w.app] = (
            AppWay(
                app=w.app,
                steps=[*have.steps, *(x for x in w.steps if x not in have.steps)],
                details=[*have.details, *(x for x in w.details if x not in have.details)],
            )
            if have
            else w
        )
    return list(out.values())
