"""Turns the answers of the writing calls into the shapes of the book.

Code decides what a model may not: the numbers. A find, a layout or an app that was not shown to the call is taken out; the
name of a sheet, the text of a guess, dates, counts and the numbers of new records are filled in here.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from datetime import date

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.sheet_text import cut
from mde_research_agent.book.writing import most, pages_by_id, text_of
from mde_research_agent.calls.book import sheet_answers as a
from mde_research_agent.calls.book.writing import OrderIn
from mde_research_agent.core.safety import forbidden_in
from mde_research_agent.core.text import tokens
from mde_research_agent.domain import book as b
from mde_research_agent.domain.book_run import BookState, Order, PageRecord, SheetSet
from mde_research_agent.intake.pack import PPath

_INLINE = re.compile(r"\s*[\(\[]\s*((?:[KYQ]\d+)(?:\s*(?:,|;|and)\s*[KYQ]\d+)*)\s*[\)\]]")
_ID = re.compile(r"[KYQ]\d+")


def clean(text: str, limit: int = 0) -> str:
    """One line of text, cut at a sentence; "" when it holds an address, a secret or an instruction to a machine."""
    text = " ".join(text.split())
    return "" if not text or forbidden_in(text) else cut(text, limit or most("line_chars"))


def cleaned(items: Iterable[str], limit: int = 0) -> list[str]:
    return list(dict.fromkeys(t for t in (clean(x, limit) for x in items) if t))


@dataclass
class Shown:
    """What one call was shown: only these numbers may come back."""

    finds: dict[str, b.Find]
    layouts: dict[str, b.LayoutRef] = field(default_factory=dict)
    apps: dict[str, str] = field(default_factory=dict)  # X id -> name
    numbers: frozenset[str] = frozenset()  # every number of the package
    pages: dict[str, PageRecord] = field(default_factory=dict)

    @classmethod
    def of(cls, ctx: BookContext, state: BookState, orders: Sequence[OrderIn]) -> Shown:
        ids = {f.id for o in orders for f in o.finds}
        ys = {y.id for o in orders for y in o.layouts}
        return cls(
            finds={f.id: f for f in state.finds if f.id in ids},
            layouts={y.id: y for y in state.layouts if y.id in ys},
            apps={x.id: x.name for x in state.cast},
            numbers=frozenset(ctx.pack.index()),
            pages=pages_by_id(ctx),
        )

    # ------------------------------------------------------------------------------------------------------- lines
    def refs(self, ids: Iterable[str]) -> list[str]:
        return list(dict.fromkeys(k.strip() for k in ids if k.strip() in self.finds))

    def names_a_record(self, text: str) -> bool:
        """A number of the package, or a layout that was read: both can be looked up."""
        known = (*self.numbers, *self.layouts)
        return any(re.search(rf"(?<!\w){re.escape(n)}(?!\w)", text) for n in known if n in text)

    def app_id(self, said: str) -> str:
        """The number of an app of the cast, whether the answer gives its number, its name or both ("X01 Name"); the name
        itself for an app that only turned up in finds; "" when no find speaks of such an app."""
        said = clean(said)
        head = said.split(" ")[0].strip(":,.")
        if head in self.apps:
            return head
        key = _bare_name(said)
        for number, name in self.apps.items():
            if key and key == _bare_name(name):
                return number
        near = (f.app_name for f in self.finds.values() if not f.app and f.app_name)
        return next((clean(n) for n in near if key and key == _bare_name(n)), "")

    def _speaks_of(self, find: str, app: str) -> bool:
        f = self.finds[find]
        if app in self.apps:
            return f.app in ("", app)
        return not f.app and (not f.app_name or _bare_name(f.app_name) == _bare_name(app))

    def line(self, row: a.Row, *, app: str = "") -> b.Line | None:
        """The line, or None when nothing is left of it. ``app``: finds of another app do not carry a line about this one.

        "Found" without a find stays as it is: the final check names it and the repair may still bring the find. "Usual"
        with a find is a conclusion, and a conclusion from nothing is only "usual"."""
        inside = [i for m in _INLINE.finditer(row.text) for i in _ID.findall(m[1])]
        text = clean(_INLINE.sub("", row.text))
        if not text:
            return None
        finds = self.refs([*row.finds, *inside])
        if app:
            finds = [k for k in finds if self._speaks_of(k, app)]
        mark = row.mark
        if mark == "usual" and finds:
            mark = "advice"
        elif mark == "advice" and not finds:
            # a message holds only its own words, so its record is named beside it ("one hour before (R21)")
            beside = " ".join(v for v in row.model_dump().values() if isinstance(v, str))
            if not self.names_a_record(beside):
                mark = "usual"
        return b.Line(text=text, mark=mark, finds=finds)

    def lines(self, rows: Iterable[a.Row]) -> list[b.Line]:
        out: dict[str, b.Line] = {}
        for row in rows:
            if line := self.line(row):
                out.setdefault(line.text.casefold(), line)
        return list(out.values())

    def needed(self, row: a.Row | None) -> b.Line:
        line = self.line(row) if row else None
        return line or b.Line(text=text_of("not_known"), mark="usual")


def _bare_name(name: str) -> str:
    """ "OLIO: Share more" and "Olio" are one app."""
    return " ".join(tokens(re.split(r"[:|(]| [-–] ", name)[0]))


def fields_of(line: b.Line) -> dict[str, object]:
    return {"text": line.text, "mark": line.mark, "finds": line.finds}


# ------------------------------------------------------------------------------------------------- parts of every sheet
def ways(rows: Iterable[a.WayRow], notes: Iterable[a.WayNote], shown: Shown) -> list[b.AppWay]:
    """Two to four apps, one by one: those of the cast and those whose own pages were read. Only steps that a find of that app
    (or of none) carries."""
    out: dict[str, b.AppWay] = {}
    for row in rows:
        app = shown.app_id(row.app)
        line = shown.line(row, app=app) if app else None
        if line and line.finds:
            line.mark = "found" if row.mark == "found" else "advice"
            out.setdefault(app, b.AppWay(app=app)).steps.append(line)
    for note in notes:
        if way := out.get(shown.app_id(note.app)):
            way.good, way.weak = clean(note.good), clean(note.weak)
    return list(out.values())[: most("ways")]


def states(rows: Iterable[a.StateRow], shown: Shown) -> list[b.StateNote]:
    out = []
    for row in rows:
        if (line := shown.line(row)) and clean(row.state):
            out.append(
                b.StateNote(
                    **fields_of(line),  # type: ignore[arg-type]
                    state=clean(row.state),
                    way_out=clean(row.way_out),
                )
            )
    return out


def guesses(order: Order, rows: Sequence[a.GuessRow], shown: Shown) -> list[b.GuessNote]:
    """One note for each guess of the order. A verdict needs a find; without one it is "no page says anything"."""
    out = []
    for g in order.guesses:
        row = next((r for r in rows if r.number == g.number), None)
        line = shown.line(row) if row else None
        if row and line and line.finds and row.verdict != "no_evidence":
            body, verdict = fields_of(line), row.verdict
        else:
            body, verdict = {"text": text_of("no_evidence"), "mark": "usual"}, "no_evidence"
        out.append(b.GuessNote(number=g.number, guess=g.text, verdict=verdict, **body))  # type: ignore[arg-type]
    return out


def open_points(rows: Iterable[a.OpenRow]) -> list[b.OpenPoint]:
    return [
        b.OpenPoint(question=q, belongs_to=r.belongs_to, until_then=clean(r.until_then))
        for r in rows
        if (q := clean(r.question))
    ]


def _base(ctx: BookContext, state: BookState, order: Order) -> dict[str, object]:
    return {
        "number": order.id,
        "name": order.name,
        "depth": order.depth,
        "neighbours": order.neighbours,
        "not_found": [z.id for z in state.not_found if order.id in z.about],
    }


def against(ctx: BookContext, order: Order, rows: Iterable[a.Row], shown: Shown) -> list[b.Line]:
    """Finds against the user: what the model said, and every find that is marked so and was not mentioned."""
    lines = [x for x in shown.lines(rows) if x.finds]
    named = {k for x in lines for k in x.finds}
    own = {order.id, *getattr(ctx.pack.find(order.id), "rules", ())}
    lines += [
        b.Line(text=f.fact, mark="found", finds=[f.id])
        for f in shown.finds.values()
        if f.id not in named and own & set(f.against)
    ]
    return lines


def _common(
    ctx: BookContext, state: BookState, order: Order, out: a.Common, shown: Shown
) -> dict[str, object]:
    return {
        **_base(ctx, state, order),
        "in_short": shown.line(out.in_short),
        "advice": shown.lines(out.advice),
        "against_user": against(ctx, order, out.against_user, shown),
        "guesses": guesses(order, out.guesses, shown),
        "open_points": open_points(out.open_points),
    }


def clashes(order: Order, rows: Iterable[a.ClashRow], shown: Shown) -> list[b.Contradiction]:
    out = []
    for r in rows:
        sides = [(clean(r.first), r.first_find), (clean(r.second), r.second_find)]
        known = all(t and k in shown.finds for t, k in sides) and sides[0][1] != sides[1][1]
        if known and (topic := clean(r.topic)):
            out.append(
                b.Contradiction(
                    topic=topic,
                    about=[order.id],
                    sides=[b.Side(text=t, find=k, when=_published(shown, k)) for t, k in sides],
                )
            )
    return out


def _published(shown: Shown, find: str) -> date | None:
    page = shown.pages.get(shown.finds[find].page)
    return page.published if page else None


# ------------------------------------------------------------------------------------------------------- full sheets
def feature(
    ctx: BookContext, state: BookState, order: Order, out: a.FeatureOut, shown: Shown
) -> b.FeatureSheet:
    return b.FeatureSheet(
        **_common(ctx, state, order, out, shown),  # type: ignore[arg-type]
        ways=ways(out.ways, out.way_notes, shown),
        steps=shown.lines(out.steps),
        states=states(out.states, shown),
        limits=shown.lines(out.limits),
        special=shown.lines(out.special),
        goes_wrong=shown.lines(out.goes_wrong),
        other_side=shown.lines(out.other_side),
    )


def journey(
    ctx: BookContext, state: BookState, order: Order, out: a.JourneyOut, shown: Shown
) -> b.JourneySheet:
    rec = ctx.pack.find(order.id)
    steps = []
    for i, st in enumerate(rec.steps if isinstance(rec, PPath) else (), 1):
        row = next((r for r in out.steps if r.step == i), None)
        if row:
            steps.append(
                b.JourneyStep(
                    step=st.text,
                    screen=st.screen,
                    does=shown.needed(row.does),
                    wants=shown.needed(row.wants),
                    fears=shown.needed(row.fears),
                )
            )
    what_if = [
        b.WhatIf(**fields_of(x), case=clean(r.case))  # type: ignore[arg-type]
        for r in out.what_if
        if (x := shown.line(r)) and clean(r.case)
    ]
    messages = [
        b.MessageNote(**fields_of(x), when=clean(r.when), to=clean(r.to))  # type: ignore[arg-type]
        for r in out.messages
        if (x := shown.line(r)) and clean(r.when)
    ]
    stories = [
        b.UserStory(
            who=clean(r.who),
            wants=clean(r.wants),
            so_that=clean(r.so_that),
            done_when=cleaned(r.done_when),
            finds=shown.refs(r.finds),
        )
        for r in out.stories
        if clean(r.who) and clean(r.wants)
    ]
    return b.JourneySheet(
        **_common(ctx, state, order, out, shown),  # type: ignore[arg-type]
        ways=ways(out.ways, out.way_notes, shown),
        steps=steps,
        gives_up=shown.lines(out.gives_up),
        what_if=what_if,
        messages=messages,
        stories=stories,
    )


def screen(
    ctx: BookContext, state: BookState, order: Order, out: a.ScreenOut, shown: Shown
) -> b.ScreenSheet:
    named = list(dict.fromkeys(y for y in out.references if y in shown.layouts))
    refs = named or list(shown.layouts)
    drawn = out.layouts if isinstance(out, a.FinalScreenOut) else []
    return b.ScreenSheet(
        **_common(ctx, state, order, out, shown),  # type: ignore[arg-type]
        main=order.main,
        ways=ways(out.ways, out.way_notes, shown),
        rules=shown.lines(out.rules),
        data=shown.lines(out.data),
        pictures=shown.lines(out.pictures),
        first_question=shown.line(out.first_question),
        content=[
            b.ContentPart(**fields_of(x), part=clean(r.part))  # type: ignore[arg-type]
            for r in out.content
            if (x := shown.line(r)) and clean(r.part)
        ],
        buttons=[
            b.ButtonNote(
                **fields_of(x),  # type: ignore[arg-type]
                button=clean(r.button),
                states=cleaned(r.states),
                follows=clean(r.follows),
            )
            for r in out.buttons
            if (x := shown.line(r)) and clean(r.button)
        ],
        states=states(out.states, shown),
        filter_sort=shown.lines(out.filter_sort),
        components=[
            b.ComponentOption(
                **fields_of(x),  # type: ignore[arg-type]
                part=clean(r.part),
                option=clean(r.option),
                fits_when=clean(r.fits_when),
            )
            for r in out.components
            if (x := shown.line(r)) and clean(r.part) and clean(r.option)
        ],
        references=refs,
        no_reference=no_reference(refs, shown, clean(out.no_reference)),
        layouts=[y for r in drawn if (y := our_layout(r, shown))],
    )


def no_reference(refs: Sequence[str], shown: Shown, said: str) -> str:
    """Why there are fewer than two apps to look at; "" when there are two."""
    apps = {shown.layouts[y].app or shown.layouts[y].app_name for y in refs}
    if len(apps) >= 2:
        return ""
    return said or text_of("one_app" if apps else "no_app")


def our_layout(r: a.LayoutRow, shown: Shown) -> b.OurLayout | None:
    zones = [
        b.Zone(name=n, top=z.top, bottom=z.bottom, behaves=z.behaves, above=clean(z.above))
        for z in r.zones
        if (n := clean(z.name))
    ]
    if not zones or not clean(r.idea):
        return None
    for p in r.parts:
        if what := clean(p.what):
            words = {
                k: clean(getattr(p, k))
                for k in ("place", "shape", "content", "text_style", "colour", "tap", "states")
            }
            _zone_of(zones, p.zone).parts.append(
                b.Part(what=what, width=p.width, height=p.height, **words)
            )
    known = {*shown.finds, *shown.layouts}
    return b.OurLayout(
        name=clean(r.name) or clean(r.idea, 60),
        idea=clean(r.idea),
        fits_when=clean(r.fits_when),
        trade_off=clean(r.trade_off),
        borrows=list(dict.fromkeys(x for x in r.borrows if x in known)),
        zones=zones,
        after=cleaned(r.after),
        colours=[
            b.ColourUse(role=clean(c.role), colour=clean(c.colour))
            for c in r.colours
            if clean(c.role) and clean(c.colour)
        ],
        letters=clean(r.letters),
        density=clean(r.density),
        states=cleaned(r.states),
    )


def _zone_of(zones: list[b.Zone], name: str) -> b.Zone:
    """The zone a part names: the same words, else the most words in common, else the tallest one."""
    want = set(name.casefold().split())
    return max(
        zones,
        key=lambda z: (
            z.name.casefold() == name.strip().casefold(),
            len(want & set(z.name.casefold().split())),
            z.bottom - z.top,
        ),
    )


# ------------------------------------------------------------------------------------------------------ short sheets
def short(
    ctx: BookContext, state: BookState, orders: Sequence[Order], out: a.ShortOut, shown: Shown
) -> SheetSet:
    done = SheetSet()
    for order in orders:
        rows = [r for r in out.rows if r.sheet == order.id]
        if rows:
            sheet = _short(ctx, state, order, rows, out, shown)
            if isinstance(sheet, b.ScreenSheet):
                done.screens.append(sheet)
            else:
                done.features.append(sheet)
    return done


def _short(
    ctx: BookContext,
    state: BookState,
    order: Order,
    rows: Sequence[a.ShortRow],
    out: a.ShortOut,
    shown: Shown,
) -> b.FeatureSheet | b.ScreenSheet:
    def of(*parts: str) -> list[tuple[a.ShortRow, b.Line]]:
        return [(r, x) for r in rows if r.part in parts and (x := shown.line(r))]

    def one(part: str) -> b.Line | None:
        return next((x for _, x in of(part)), None)

    base = {
        **_base(ctx, state, order),
        "in_short": one("in_short"),
        "against_user": against(ctx, order, [], shown),
        "guesses": guesses(order, [g for g in out.guesses if g.sheet == order.id], shown),
        "open_points": open_points(p for p in out.open_points if p.sheet == order.id),
    }
    notes = [
        b.StateNote(**fields_of(x), state=clean(r.name) or "usual", way_out=clean(r.more))  # type: ignore[arg-type]
        for r, x in of("state")
    ]
    if order.kind != "screen":
        return b.FeatureSheet(
            **base,  # type: ignore[arg-type]
            steps=[x for _, x in of("step", "content", "button")],
            states=notes,
            limits=[x for _, x in of("limit")],
            goes_wrong=[x for _, x in of("goes_wrong")],
            advice=[x for _, x in of("advice")],
        )
    refs = list(shown.layouts)
    helps = [y for y in refs if order.id in shown.layouts[y].helps]
    return b.ScreenSheet(
        **base,  # type: ignore[arg-type]
        main=order.main,
        first_question=one("first_question"),
        content=[
            b.ContentPart(**fields_of(x), part=clean(r.name) or order.name)  # type: ignore[arg-type]
            for r, x in of("content", "step")
        ],
        buttons=[
            b.ButtonNote(**fields_of(x), button=clean(r.name), follows=clean(r.more))  # type: ignore[arg-type]
            for r, x in of("button")
            if clean(r.name)
        ],
        states=notes,
        advice=[x for _, x in of("limit", "goes_wrong", "advice")],
        references=helps,
        no_reference=no_reference(helps, shown, ""),
    )
