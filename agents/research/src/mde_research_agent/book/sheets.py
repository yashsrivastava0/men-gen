"""Steps 8 and 11: the first draft of every sheet, and the final one."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, cast

from mde_research_agent.book.check_known import Known
from mde_research_agent.book.check_lines import sheet_problems
from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.book.sheet_build import Body, Build, bodies, has_lines, join, nothing_found
from mde_research_agent.book.sheet_data import say, writing
from mde_research_agent.book.sheet_input import (
    KIND_OF,
    Second,
    group,
    make_input,
    make_job,
)
from mde_research_agent.book.sheet_text import opening, sheet_text
from mde_research_agent.calls.base import ResearchCallSpec, RunResult
from mde_research_agent.calls.book.enhance_sheet import BY_KIND as ENHANCE
from mde_research_agent.calls.book.wire import AskedRow, Kind, SheetJob, SheetsIn
from mde_research_agent.calls.book.write_sheet import BY_KIND as WRITE
from mde_research_agent.domain.book import (
    Answer,
    AnswerBody,
    BuildBody,
    BuildHint,
    ContentBody,
    ContentSheet,
    FeatureBody,
    FeatureSheet,
    FigureCheck,
    JourneyBody,
    JourneySheet,
    OpenPoint,
    ScreenBody,
    ScreenSheet,
    Sheet,
)
from mde_research_agent.domain.book_lines import lines_of
from mde_research_agent.domain.book_work import GapQuestion, Order

PLACES = {
    FeatureSheet: "features",
    JourneySheet: "paths",
    ScreenSheet: "screens",
    ContentSheet: "content",
    BuildHint: "build_hints",
    Answer: "answers",
    FigureCheck: "figure_checks",
}
"""Which list of the book a sheet stands in."""
ONLY_FROM_FINDS = ("build", "look_up", "figure")
"""These say nothing without a find, so no model is asked when there is none."""


@dataclass
class Written:
    """What came out of one round of writing calls."""

    bodies: dict[str, Body] = field(default_factory=dict)
    verdicts: dict[str, str] = field(default_factory=dict)
    answered: dict[str, set[int]] = field(default_factory=dict)
    plain: list[str] = field(default_factory=list)  # put together by code: the model gave nothing


# ------------------------------------------------------------------------------------------- from a body to a sheet


def _official(ev: Evidence, order: Order, body: Body) -> tuple[str, str]:
    """The official page a build hint rests on: the first documentation page among its finds."""
    used = [i for _, line in lines_of(body, "") for i in line.rests_on]
    finds = {f.id: f for f in ev.finds_for(order.id)}
    for i in [*used, *finds]:
        page = ev.page(finds[i].source) if i in finds else None
        if page is not None and page.kind == "docs":
            return page.id, page.read_on
    return "", ""


def to_sheet(
    ctx: BookContext,
    ev: Evidence,
    order: Order,
    body: Body,
    *,
    verdict: str = "",
    open_points: Iterable[OpenPoint] = (),
) -> Sheet:
    """The body plus what code knows about the sheet."""
    ordinary = order.kind in ("feature", "path", "screen") and not order.main
    head: dict[str, Any] = {
        "id": order.id,
        "name": order.name,
        "size": "short" if ordinary else "full",
        "neighbours": order.neighbours,
        "open_points": list(open_points),
    }
    said = {name: getattr(body, name) for name in type(body).model_fields}
    if order.kind == "feature":
        return FeatureSheet(**head, **said)
    if order.kind == "path":
        return JourneySheet(**head, **said)
    if order.kind == "screen":
        refs = [y.id for y in ev.layouts_for(order.id)]
        return ScreenSheet(**head, **said, main=order.main, layout_refs=refs)
    if order.kind == "content":
        return ContentSheet(**head, **said, thing=(order.about or [order.id])[0])
    if order.kind == "build":
        official, read_on = _official(ev, order, body)
        return BuildHint(**head, **said, helps=order.about, official=official, read_on=read_on)
    if order.kind == "look_up":
        return Answer(**head, **said, question=order.text or order.name, helps=order.about)
    answer = cast(AnswerBody, body)
    first = [] if answer.in_short == nothing_found(order.name) else [answer.in_short]
    return FigureCheck(
        **head,
        ours=order.text or order.name,
        verdict=cast(Any, verdict or "not_found"),
        lines=[*first, *answer.lines],
    )


def body_of(sheet: Sheet) -> Body:
    """The part of a sheet that was written, without what code knows."""
    if isinstance(sheet, FigureCheck):
        lines = sheet.lines or [nothing_found(sheet.name)]
        return AnswerBody(in_short=lines[0], lines=lines[1:])
    for shape in (FeatureBody, JourneyBody, ScreenBody, ContentBody, BuildBody, AnswerBody):
        if isinstance(sheet, shape):
            return shape(**{name: getattr(sheet, name) for name in shape.model_fields})
    raise TypeError(type(sheet).__name__)


def by_id(sheets: Sheets) -> dict[str, Sheet]:
    return {s.id: s for place in PLACES.values() for s in getattr(sheets, place)}


def put_together(ctx: BookContext, made: Mapping[str, Sheet], look: Sheets | None = None) -> Sheets:
    """The sheets in the order of the work list."""
    out = Sheets(look=look.look) if look else Sheets()
    ranked = [o.id for o in ctx.work.orders if o.id in made]
    for i in [*ranked, *(i for i in made if i not in ranked)]:
        getattr(out, PLACES[type(made[i])]).append(made[i])
    return out


# ------------------------------------------------------------------------------------------------- asking and reading


async def _write(
    ctx: BookContext,
    ev: Evidence,
    specs: Mapping[Kind, ResearchCallSpec[SheetsIn, Any]],
    orders: list[Order],
    jobs: Mapping[str, SheetJob],
    *,
    adding: bool = False,
) -> Written:
    """Ask for every sheet, side by side, and read the answers. A sheet the model left out is made by plain code."""
    done = Written()
    ask = [o for o in orders if jobs[o.id].finds or o.kind not in ONLY_FROM_FINDS]
    by_code = [[jobs[o.id]] for o in orders if o not in ask]
    groups = group(ask, jobs)
    inputs = [make_input(ctx, ev, g) for g in groups]
    results: list[RunResult[Any]] = await ctx.ask.all(
        ctx.ask.ask(
            specs[inp.kind],
            inp,
            orders=[j.id for j in inp.jobs],
            takes=f"{sum(len(j.finds) for j in inp.jobs)} finds, {sum(len(j.layouts) for j in inp.jobs)} layouts",
        )
        for inp in inputs
    )
    for inp, result in zip(inputs, results, strict=True):
        _read(ctx, ev, done, inp, result.output, adding=adding and result.used_fallback)
        if result.used_fallback:
            done.plain += [j.id for j in inp.jobs]
        by_code += [[j] for j in inp.jobs if not has_lines(result.output, j.id)]
    for alone in by_code:
        inp = make_input(ctx, ev, alone)
        _read(ctx, ev, done, inp, specs[inp.kind].fallback(inp), adding=adding)
        done.plain += [j.id for j in alone if j.finds and j.id not in done.plain]
    return done


def _read(
    ctx: BookContext, ev: Evidence, done: Written, inp: SheetsIn, out: Any, *, adding: bool
) -> None:
    build = Build(
        names={j.id: j.name for j in inp.jobs}, apps={a.id: a.name for a in ev.cast}, adding=adding
    )
    done.bodies.update(bodies(build, inp.kind, out))
    done.verdicts.update({v.sheet.strip(): v.verdict for v in getattr(out, "verdicts", [])})
    for a in getattr(out, "answered", []):
        done.answered.setdefault(a.sheet.strip(), set()).add(a.n)
    for note in build.notes:
        ctx.trace.note("record left out", note, orders=[j.id for j in inp.jobs])


def _empty(order: Order) -> Body:
    """An order nothing was found for, and no model said anything about."""
    out = {"feature": FeatureBody, "path": JourneyBody, "look_up": AnswerBody, "figure": AnswerBody}
    if order.kind == "screen":
        return ScreenBody(first_question=nothing_found(order.name))
    if order.kind == "content":
        return ContentBody()
    if order.kind == "build":
        return BuildBody()
    return out[order.kind](in_short=nothing_found(order.name))


# ----------------------------------------------------------------------------------------------------- the two steps


async def draft_sheets(ctx: BookContext, ev: Evidence) -> Sheets:
    """A draft for every order but the look."""
    orders = [o for o in ctx.work.orders if o.kind in KIND_OF]
    jobs = {o.id: make_job(ctx, ev, o, near={}) for o in orders}
    done = await _write(ctx, ev, WRITE, orders, jobs)
    if done.plain:
        ctx.notes.append(say("plain", n=len(done.plain), ids=", ".join(done.plain)))
    return put_together(
        ctx,
        {
            o.id: to_sheet(
                ctx, ev, o, done.bodies.get(o.id) or _empty(o), verdict=done.verdicts.get(o.id, "")
            )
            for o in orders
        },
    )


async def enhance_sheets(
    ctx: BookContext, ev: Evidence, draft: Sheets, gaps: list[GapQuestion]
) -> Sheets:
    """Every sheet again with the new finds: deeper, compared, connected. Never a new fact, source or number."""
    sheets = by_id(draft)
    known = Known.of_evidence(ctx, ev, sheets)
    wrong = {
        i: [f"{p.address}: {p.note}" for p in sheet_problems(known, sheet)]
        for i, sheet in sheets.items()
    }
    made = await write_again(ctx, ev, sheets, wrong=wrong, gaps=gaps)
    return put_together(ctx, {**sheets, **made}, draft)


async def write_again(
    ctx: BookContext,
    ev: Evidence,
    sheets: Mapping[str, Sheet],
    *,
    wrong: Mapping[str, list[str]],
    gaps: Iterable[GapQuestion] = (),
) -> dict[str, Sheet]:
    """The second writing of the sheets that have something to gain from it: new finds, a wrong line, or a question that a
    find answers or that we can propose an answer to. A sheet with nothing but questions to the user stays as it is, without
    a call; its open questions stand on it all the same."""
    asked: dict[str, list[GapQuestion]] = {}
    for g in gaps:
        asked.setdefault(g.sheet, []).append(g)
    near = {i: opening(s) for i, s in sheets.items()}
    orders: list[Order] = []
    jobs: dict[str, SheetJob] = {}
    out: dict[str, Sheet] = {}
    for i, sheet in sheets.items():
        order = ctx.work.order(i)
        if order is None:
            continue
        rows = [
            AskedRow(n=n, question=g.question, who=g.who) for n, g in enumerate(asked.get(i, []), 1)
        ]
        second = Second(
            draft=sheet_text(sheet),
            used=frozenset(k for _, line in lines_of(sheet, i) for k in line.rests_on),
            asked=rows,
            wrong=list(wrong.get(i, [])),
        )
        job = make_job(ctx, ev, order, near=near, second=second)
        if any(f.new for f in job.finds) or second.wrong or any(a.who != "user" for a in rows):
            orders.append(order)
            jobs[i] = job
        elif rows:
            out[i] = sheet.model_copy(update={"open_points": _open(sheet, asked[i], set())})
    done = await _write(ctx, ev, ENHANCE, orders, jobs, adding=True)
    kept: list[str] = []
    for order in orders:
        i, sheet = order.id, sheets[order.id]
        body, by_code = done.bodies.get(i), i in done.plain
        if body is None or by_code or _thinner(body, sheet):
            if body is not None and not by_code:
                kept.append(i)
                body = _plain_news(ctx, ev, jobs[i])
            body = join(body_of(sheet), body, order.name) if body else body_of(sheet)
        old = sheet.verdict if isinstance(sheet, FigureCheck) else ""
        verdict = old if by_code and old != "not_found" else done.verdicts.get(i, old)
        points = _open(sheet, asked.get(i, []), done.answered.get(i, set()))
        new = to_sheet(ctx, ev, order, body, verdict=verdict, open_points=points)
        out[i] = new.model_copy(update={"not_found": sheet.not_found})
    if kept:
        ctx.notes.append(say("kept_draft", ids=", ".join(kept)))
    return out


def _plain_news(ctx: BookContext, ev: Evidence, job: SheetJob) -> Body | None:
    """The new finds of a sheet as plain lines, for a draft that stays."""
    inp, done = make_input(ctx, ev, [job]), Written()
    _read(ctx, ev, done, inp, ENHANCE[inp.kind].fallback(inp), adding=True)
    return done.bodies.get(job.id)


def _thinner(body: Body, draft: Sheet) -> bool:
    before = len(list(lines_of(body_of(draft), "")))
    return len(list(lines_of(body, ""))) < before * writing().least_of_draft


def _open(sheet: Sheet, asked: list[GapQuestion], answered: set[int]) -> list[OpenPoint]:
    """What nobody answered: it stands on the sheet, with who can answer it."""
    points = list(sheet.open_points)
    for n, g in enumerate(asked, 1):
        point = OpenPoint(question=g.question, who=g.who)
        if n not in answered and point not in points:
            points.append(point)
    return points
