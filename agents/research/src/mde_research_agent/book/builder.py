"""Step 9: play the builder. What would I still have to make up?"""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.book.sheet_build import ids
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.sheet_input import about_app
from mde_research_agent.book.sheet_text import empty_parts, opening, sheet_text
from mde_research_agent.book.sheets import by_id
from mde_research_agent.calls.book.builder_check import SPEC, BuilderIn, BuildSheet
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import jaccard, stem_set
from mde_research_agent.domain.book_work import GapQuestion

BUILT_FROM = ("feature", "path", "screen", "content", "build")
"""Nobody builds from an answer or a figure check, so those are not asked about."""
SAME = 0.75
"""Two questions that share this much of their words ask the same."""


def _same(a: str, b: str) -> bool:
    return a == b or jaccard(stem_set(a), stem_set(b)) >= SAME


async def builder_check(
    ctx: BookContext, ev: Evidence, sheets: Sheets, *, round: int
) -> list[GapQuestion]:
    """At most ``ctx.limits.builder_questions`` for each sheet; each says who can answer it."""
    most = ctx.limits.builder_questions
    before = [g for g in ev.gaps if g.round < round]
    groups = _groups(ctx, sheets, before)
    about = about_app(ctx)
    results = await ctx.ask.all(
        ctx.ask.ask(
            SPEC,
            BuilderIn(about=about, most=most, sheets=group),
            orders=[s.id for s in group],
            takes=f"round {round}, {len(group)} sheets",
        )
        for group in groups
    )
    asked: dict[str, list[str]] = {}
    for g in before:
        asked.setdefault(g.sheet, []).append(g.question)
    known = {s.id for group in groups for s in group}
    out: list[GapQuestion] = []
    count: dict[str, int] = {}
    for q in (q for r in results for q in r.output.questions):
        sheet = (ids([q.sheet]) or [""])[0]
        sheet = q.sheet.strip() if q.sheet.strip() in known else sheet
        question = " ".join(q.question.split())
        old = asked.setdefault(sheet, [])
        if sheet not in known or not question or names_refused(question, ctx.work.stop):
            ctx.trace.note("question left out", question, orders=[sheet] if sheet in known else ())
            continue
        if count.get(sheet, 0) >= most or any(_same(question, o) for o in old):
            continue
        count[sheet] = count.get(sheet, 0) + 1
        old.append(question)
        out.append(
            GapQuestion(sheet=sheet, question=question, who=q.who, wants=q.wants, round=round)
        )
    return out


def _groups(ctx: BookContext, sheets: Sheets, before: list[GapQuestion]) -> list[list[BuildSheet]]:
    """Several sheets in one call, as far as they fit; neighbours stay together because the package's order is kept."""
    w = writing()
    made = by_id(sheets)
    near = {i: opening(s) for i, s in made.items()}
    out: list[list[BuildSheet]] = []
    room = 0
    for i, sheet in made.items():
        order = ctx.work.order(i)
        if order is None or order.kind not in BUILT_FROM:
            continue
        one = BuildSheet(
            id=i,
            name=order.name,
            kind=order.kind,
            main=order.main,
            says="\n".join(x for x in (order.text, order.named) if x),
            sheet=sheet_text(sheet),
            empty=empty_parts(sheet),
            near=[near[n] for n in order.neighbours if n in near],
            asked=[g.question for g in before if g.sheet == i],
        )
        size = len(one.says) + len(one.sheet)
        if not out or len(out[-1]) >= w.group["builder"] or size > room:
            out.append([])
            room = w.builder_chars
        out[-1].append(one)
        room -= size
    return out
