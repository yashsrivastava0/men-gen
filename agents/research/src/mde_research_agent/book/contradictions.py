"""Before the book is printed: do its sheets fit together?

Every sheet is written on its own, so two of them can say different things about one thing: a message in two wordings, a button
that is pale here and gone there. The developer of the builder check reads the sheets that are used together, path by path, and
names what does not fit. Each contradiction goes to the one repair every book gets (``checks.py``); what a repair does not solve
stays on the sheet as an open point.
"""

from __future__ import annotations

import re

from mde_research_agent.book.check_known import Problem
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.sheet_build import ids
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.sheet_input import about_app
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.calls.book.builder_check import SPEC, BuilderIn, BuildSheet
from mde_research_agent.domain.book import OpenPoint, Sheet
from mde_research_agent.domain.book_work import Order

RULE = "contradiction"
_QUOTED = re.compile('[“"„«]([^”"“»]{2,})[”"“»]')
_ON_THE_WAY = ("path", "screen", "feature")
"""In this order a path that is too long for one call is cut: the features it uses go last."""


async def contradictions(ctx: BookContext, sheets: dict[str, Sheet]) -> list[Problem]:
    """What two sheets say differently, each named on the sheet that has to change."""
    if not ctx.ask.has_model:
        return []
    most, about = writing().contradictions, about_app(ctx)
    groups = _groups(ctx, sheets)
    results = await ctx.ask.all(
        ctx.ask.ask(
            SPEC,
            BuilderIn(about=about, most=most, sheets=group, together=True),
            orders=[s.id for s in group],
            takes=f"do {len(group)} sheets fit together?",
        )
        for group in groups
    )
    out: list[Problem] = []
    count: dict[str, int] = {}
    told: set[tuple[str, str]] = set()
    for group, result in zip(groups, results, strict=True):
        there = {s.id for s in group}
        for q in result.output.questions:
            sheet = (ids([q.sheet]) or [""])[0]
            note = " ".join(q.question.split())
            words = first_words(note)
            if sheet not in there or not note or (sheet, words or note) in told:
                continue
            if words and words not in _flat(sheet_text(sheets[sheet])):
                ctx.trace.note(
                    "no contradiction", f"{sheet} does not say “{words}”", orders=[sheet]
                )
                continue
            if count.get(sheet, 0) >= most:
                continue
            told.add((sheet, words or note))
            count[sheet] = count.get(sheet, 0) + 1
            out.append(Problem(sheet, RULE, note))
    return out


def still_open(sheet: Sheet, before: Sheet, notes: list[str]) -> Sheet:
    """The sheet with the contradictions a repair has not solved: the words named first still stand on it."""
    text, same = _flat(sheet_text(sheet)), sheet_text(sheet) == sheet_text(before)
    left = [n for n in notes if (words in text if (words := first_words(n)) else same)]
    points = [OpenPoint(question=n, who="spec") for n in left]
    return (
        sheet.model_copy(update={"open_points": [*sheet.open_points, *points]}) if left else sheet
    )


def first_words(note: str) -> str:
    """The first words between quotation marks: those of the sheet that has to change."""
    found = _QUOTED.search(note)
    return _flat(found.group(1)).strip(" .,;:") if found else ""


def _flat(text: str) -> str:
    return " ".join(text.split()).casefold()


# ------------------------------------------------------------------------------------------------------ what is read together
def _groups(ctx: BookContext, sheets: dict[str, Sheet]) -> list[list[BuildSheet]]:
    """The sheets of a path together; short paths that follow each other share a call, so a common sheet is read once."""
    room = writing().together_chars
    rows = {o.id: _row(o, sheets[o.id]) for o in ctx.work.orders if o.id in sheets}
    size = {i: len(r.says) + len(r.sheet) for i, r in rows.items()}
    groups: list[list[str]] = []
    for way in ctx.work.of("path"):
        mine = _fits([i for i in _on_the_way(ctx, way) if i in rows], size, room)
        if len(mine) < 2:
            continue
        last = groups[-1] if groups else []
        joined = [*last, *(i for i in mine if i not in last)]
        if groups and sum(size[i] for i in joined) <= room:
            groups[-1] = joined
        else:
            groups.append(mine)
    for o in ctx.work.of("content", "build"):  # with the group that uses it most, if there is room
        if o.id in rows and groups:
            best = max(groups, key=lambda g: len(set(g) & set(o.neighbours)))
            if set(best) & set(o.neighbours) and sum(size[i] for i in best) + size[o.id] <= room:
                best.append(o.id)
    order = list(rows)
    return [[rows[i] for i in sorted(g, key=order.index)] for g in groups]


def _on_the_way(ctx: BookContext, way: Order) -> list[str]:
    kinds = {o.id: o.kind for o in ctx.work.orders}
    near = [n for n in way.neighbours if kinds.get(n) in _ON_THE_WAY]
    return [way.id, *sorted(near, key=lambda n: _ON_THE_WAY.index(kinds[n]))]


def _fits(found: list[str], size: dict[str, int], room: int) -> list[str]:
    out: list[str] = []
    for i in found:
        if size[i] <= room:
            out.append(i)
            room -= size[i]
    return out


def _row(order: Order, sheet: Sheet) -> BuildSheet:
    return BuildSheet(
        id=order.id,
        name=order.name,
        kind=order.kind,
        main=order.main,
        says="\n".join(x for x in (order.text, order.named) if x),
        sheet=sheet_text(sheet),
    )
