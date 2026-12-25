"""Before the book is printed: do its sheets fit together?

Every sheet is written on its own, so two of them can say different things about one thing: a message in two wordings, a button
that is pale here and gone there. The developer of the builder check reads the sheets that touch each other together and
names what does not fit. Each contradiction goes to the one repair every book gets (``checks.py``, ``mend.py``); what a repair
does not solve stays on the sheet as an open point.
"""

from __future__ import annotations

import re
from collections.abc import Iterable

from mde_research_agent.book.builder import BUILT_FROM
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
FOR_THE_USER = "package_says_both"
"""Our package itself says two things: nobody but the user can decide it, so no sheet is changed for it."""
_NOT_OURS = (
    ".app_ways",
    ".goes_wrong",
    ".reviews",
    ".our_layouts",
    ".components",
    ".advice",
    ".left_open",
)
"""What other apps do, the drawings, the reasons and the open questions: none of it is built as it stands."""
_QUOTED = re.compile('[“"„«]([^”"“»]{2,})[”"“»]')


async def contradictions(ctx: BookContext, sheets: dict[str, Sheet]) -> list[Problem]:
    """What two sheets say differently, each named on the sheet that has to change."""
    if not ctx.ask.may_answer:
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
            if count.get(sheet, 0) >= 2 * most:  # two calls may have read the same sheet
                ctx.trace.note("too many contradictions", note, orders=[sheet])
                continue
            told.add((sheet, words or note))
            count[sheet] = count.get(sheet, 0) + 1
            out.append(Problem(sheet, FOR_THE_USER if q.who == "user" else RULE, note))
    return out


def still_open(sheet: Sheet, before: Sheet, problems: Iterable[Problem]) -> Sheet:
    """The sheet with what a repair has not solved, as open points: contradictions whose line stands on it as before, and
    those of our own package, which only the user can decide. An older open question that quotes words of this sheet which
    the repair has changed is out of date and goes."""
    now = {_line(x) for x in sheet_text(sheet).splitlines()}
    old = [_line(x) for x in sheet_text(before).splitlines()]
    mine = [p for p in problems if p.address == sheet.id]

    def stands(note: str) -> bool:
        words = first_words(note)
        lines = [x for x in old if words in x]
        return any(x in now for x in lines) if words and lines else now == set(old)

    left = [p.note for p in mine if p.rule == RULE and stands(p.note)]
    points = [OpenPoint(question=n, who="spec") for n in left]
    points += [OpenPoint(question=p.note, who="user") for p in mine if p.rule == FOR_THE_USER]
    was, there = _flat(sheet_text(before)), _flat(sheet_text(sheet))
    asked = [
        p for p in sheet.open_points if p.who != "spec" or not _changed(p.question, was, there)
    ]
    if not points and len(asked) == len(sheet.open_points):
        return sheet
    return sheet.model_copy(update={"open_points": [*asked, *points]})


def _changed(question: str, was: str, there: str) -> bool:
    """Does the question quote words that stood on the sheet and stand there no more?"""
    quoted = (_flat(q).strip(" .,;:") for q in _QUOTED.findall(question))
    return any(q in was and q not in there for q in quoted if q)


def first_words(note: str) -> str:
    """The first words between quotation marks: those of the sheet that has to change."""
    found = _QUOTED.search(note)
    return _flat(found.group(1)).strip(" .,;:") if found else ""


def _line(row: str) -> str:
    """The words of a printed line without its address, which moves when a line before it goes away."""
    return _flat(row.partition("] ")[2] or row)


def _flat(text: str) -> str:
    return " ".join(text.split()).casefold()


# ------------------------------------------------------------------------------------------------------ what is read together
def _groups(ctx: BookContext, sheets: dict[str, Sheet]) -> list[list[BuildSheet]]:
    """Every two sheets that touch each other (a path and its screens, a screen and its features, a record and the screens
    that show it) shall be read together once. A group takes in, one by one, the sheet that brings most new pairs for its
    length, until the call is full; the number of calls is limited, and the richest groups come first."""
    w = writing()
    orders = [o for o in ctx.work.orders if o.id in sheets and o.kind in BUILT_FROM]
    rows = {o.id: _row(o, sheets[o.id]) for o in orders}
    size = {i: len(r.says) + len(r.sheet) for i, r in rows.items()}
    todo = {frozenset((o.id, n)) for o in orders for n in o.neighbours if n in rows}
    out: list[list[BuildSheet]] = []
    never = 0  # pairs that are too long for one call
    while todo and len(out) < w.together_calls:
        group = _group(todo, size, w.together_chars)
        if len(group) < 2:
            alone = {pair for pair in todo if group and group[0] in pair} or set(todo)
            never += len(alone)
            todo -= alone
            continue
        todo -= {frozenset((a, b)) for a in group for b in group}
        out.append([rows[i] for i in rows if i in group])
    if left := never + len(todo):
        ctx.trace.note("not read together", f"{left} pairs of sheets that touch each other")
    return out


def _group(todo: set[frozenset[str]], size: dict[str, int], room: int) -> list[str]:
    """One call: first the sheet with most open pairs for its length, then whatever closes most of them."""
    group: list[str] = []
    while True:
        gain = {
            i: sum(frozenset((i, g)) in todo for g in group)
            if group
            else sum(i in pair for pair in todo)
            for i in size
            if i not in group and size[i] <= room
        }
        best = max(gain, key=lambda i: gain[i] / (size[i] + 1000), default=None)
        if best is None or not gain[best]:
            return group
        group.append(best)
        room -= size[best]


def _row(order: Order, sheet: Sheet) -> BuildSheet:
    return BuildSheet(
        id=order.id,
        name=order.name,
        kind=order.kind,
        main=order.main,
        says=order.text,
        sheet=our_text(sheet),
    )


def our_text(sheet: Sheet) -> str:
    """The lines that say how OUR app works. What other apps do and the drawings of a screen contradict nothing."""
    out: list[str] = []
    ours = False
    for line in sheet_text(sheet).splitlines():
        if not line.startswith(" "):  # zones and touches stand indented under their line
            head = line.partition("] ")[0]
            ours = "[found" not in head and not any(part in head for part in _NOT_OURS)
        if ours:
            out.append(line)
    return "\n".join(out)
