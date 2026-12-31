"""Runs the twelve steps of a book in their order (``book/steps.py``). Plain code: every step is saved when it is done, a run
that was stopped reads the finished ones back and goes on at the next.

Nothing inside a step has to be saved: the pool remembers searches and pages, ``ctx.call`` finished calls. A step works on a
copy of the state, so a step that is stopped in the middle leaves nothing half done. What fails for one app or one sheet
is named in ``state.gaps`` and the run goes on. When the money is used up or somebody stops the run, the book is made from
what is there, with its gaps named, as soon as there are first drafts.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass, field, replace
from typing import Any, cast

from pydantic import BaseModel

from mde_core.errors import BudgetExceeded, CallCancelled, CassetteMissing
from mde_core.logging import get_logger
from mde_research_agent.book import checks, look, sheets
from mde_research_agent.book.apps import take_apart
from mde_research_agent.book.cast import choose_cast
from mde_research_agent.book.context import BookContext, Waiting
from mde_research_agent.book.earlier import LaterRun, starting_state, take_over
from mde_research_agent.book.gaps import close_gaps, note_down
from mde_research_agent.book.guard import STOPS, guarded, note_gap
from mde_research_agent.book.layouts import read_layouts
from mde_research_agent.book.must_haves import count_must_haves
from mde_research_agent.book.orders import areas_of, make_orders
from mde_research_agent.book.questions import ask
from mde_research_agent.book.reading import DOWN, answer
from mde_research_agent.book.steering import knob, load
from mde_research_agent.book.steps import NAMES, StepStore
from mde_research_agent.book.trace import read_trace
from mde_research_agent.calls.base import CallRunner, ResearchCallSpec, RunResult
from mde_research_agent.core.text import tokens
from mde_research_agent.domain.book import Book, Contradiction
from mde_research_agent.domain.book_run import BookState, Order, SheetSet

log = get_logger(__name__)
SEARCH_ONLY = ("orders", "cast", "apps", "questions", "finds")


NO_MODEL_ANSWER = (
    "The model gave no answer to any call: its key may be wrong or refused, or the service is down. Nothing more was "
    "researched."
)


@dataclass
class BookOutcome:
    """``waiting`` > 0: the run stopped because so many calls have no answer yet; it goes on with the same folder."""

    state: BookState
    book: Book | None = None
    waiting: int = 0
    reason: str = ""
    notes: list[str] = field(default_factory=list)


class Stop(Exception):
    """Nothing can be researched: said in plain words, no book."""


# --- the steps -----------------------------------------------------------------------------------------------------------
async def _orders(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    state.orders, state.stop = make_orders(ctx)
    return f"{len(state.orders)} orders, {len(state.stop.refused)} refused names"


async def _cast(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    check = ctx.pool.ports.check
    if check is not None and (why := await check()):
        raise Stop(why)
    await guarded(ctx, state, "choosing the apps", choose_cast(ctx, state))
    down = _service_down(ctx)
    if down:
        raise Stop(f"The search service does not answer ({down}). Nothing was researched.")
    if _no_model(ctx):
        raise Stop(NO_MODEL_ANSWER)
    return f"{len(state.cast)} apps of {len(state.candidates)} candidates"


def _no_model(ctx: BookContext) -> bool:
    """Every model call so far was refused or unanswered: a wrong key, or a model that is down. Going on would pay for
    searches and write a book of fallback text."""
    calls = [x for x in read_trace(ctx.folder) if x.kind == "call"]
    return bool(calls) and all(x.error in ("ProviderCallError", "CircuitOpen") for x in calls)


async def _apps(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    await guarded(ctx, state, "taking the apps apart", take_apart(ctx, state))
    return f"{len(state.finds)} finds, {len(state.profiles)} profiles, {len(state.layouts)} layouts"


async def _must_haves(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    await guarded(ctx, state, "the table of must-haves", count_must_haves(ctx, state))
    return f"{len(state.must_haves)} features"


async def _questions(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    asked = await guarded(ctx, state, "writing the questions", ask(ctx, state, todo))
    state.questions = [*state.questions, *(asked or [])]
    return f"{len(asked or [])} questions"


async def _finds(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    ids = {o.id for o in todo}
    mine = [q for q in state.questions if set(q.orders) & ids and not _is_done(state, q.id)]
    share = float(knob("reading", "first_round"))
    before = len(state.finds)
    got = await guarded(ctx, state, "searching and reading", answer(ctx, state, mine, share=share))
    if got is not None:
        note_down(state, got.down)
    if not ctx.search_only:
        refs = await guarded(ctx, state, "layout references", read_layouts(ctx, state))
        state.layouts = refs if refs is not None else state.layouts
    return f"{len(state.finds) - before} finds, {len(state.not_found)} questions open"


def _is_done(state: BookState, question: str) -> bool:
    """Answered in an earlier run."""
    text = next((q.text for q in state.questions if q.id == question), "")
    return any(f.question == question for f in state.finds) or any(
        z.question == text for z in state.not_found
    )


async def _by_order(
    ctx: BookContext,
    state: BookState,
    orders: Sequence[Order],
    write: Callable[[Sequence[Order]], Awaitable[SheetSet]],
    what: str,
) -> SheetSet:
    """All orders in one go; when that fails, one after the other, so that one bad order costs one sheet. Finished calls are
    read back, so going over it again costs nothing."""
    out = SheetSet()
    for area in areas_of(orders):
        try:
            out = out.merged(await write(area))
        except STOPS:
            raise
        except Exception as exc:
            log.warning("book.area_failed", what=what, error=type(exc).__name__)
            for o in area:
                got = await guarded(ctx, state, f"{what} {o.id} {o.name}", write([o]))
                out = out.merged(got) if got else out
    return out


async def _drafts(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    new = await _by_order(ctx, state, todo, lambda o: sheets.draft(ctx, state, o), "the sheet of")
    state.drafts = _in_place(state.drafts, new)
    return f"{_count(new)} sheets"


async def _builder(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    work = sheets.ask_builder(ctx, state, state.drafts, todo)
    state.builder_first = await guarded(ctx, state, "the questions of the developer", work) or []
    return f"{len(state.builder_first)} questions left"


async def _gaps(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    before = len(state.finds)
    await guarded(ctx, state, "the second search", close_gaps(ctx, state, todo))
    return f"{len(state.finds) - before} finds in {state.gap_rounds} rounds"


async def _enhance(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    new = await _by_order(
        ctx, state, todo, lambda o: sheets.enhance(ctx, state, o), "the final sheet of"
    )
    state.sheets = _in_place(state.drafts, new)
    work = sheets.ask_builder(ctx, state, state.sheets, todo)
    asked = await guarded(ctx, state, "the last questions of the developer", work) or []
    written = {o.id for o in todo}  # what was asked about a sheet that stays is still open
    state.builder_last = [*(q for q in state.builder_last if q.order not in written), *asked]
    return f"{_count(new)} sheets, {len(asked)} questions left"


async def _look(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    got = await guarded(ctx, state, "the look", look.write_look(ctx, state))
    state.look = got if got is not None else state.look
    return f"{len(state.look.directions)} directions"


async def _summary(ctx: BookContext, state: BookState, todo: Sequence[Order]) -> str:
    got = await guarded(ctx, state, "the summary", look.write_summary(ctx, state))
    state.summary, state.offers = got if got is not None else (state.summary, state.offers)
    return f"{len(state.summary)} lines, {len(state.offers)} offers"


Step = Callable[[BookContext, BookState, Sequence[Order]], Awaitable[str]]
RUN: dict[str, Step] = {
    "orders": _orders,
    "cast": _cast,
    "apps": _apps,
    "must_haves": _must_haves,
    "questions": _questions,
    "finds": _finds,
    "drafts": _drafts,
    "builder": _builder,
    "gaps": _gaps,
    "enhance": _enhance,
    "look": _look,
    "summary": _summary,
}


def _in_place(old: SheetSet, new: SheetSet) -> SheetSet:
    """New sheets in the place of the old ones. Content and hints are written as a whole, so their old records go when there
    are new ones."""
    out = old.merged(new)
    return out.model_copy(
        update={
            "content": new.content or old.content,
            "hints": new.hints or old.hints,
            "contradictions": _contradictions(old, new),
        }
    )


def _contradictions(old: SheetSet, new: SheetSet) -> list[Contradiction]:
    """Those about sheets that stay, then the new ones. One that is said again, with the same topic, stands once."""
    sheets = [*new.features, *new.journeys, *new.screens]
    written = {s.number for s in sheets if s != old.sheet(s.number)}
    stay = [c for c in old.contradictions if not c.about or set(c.about) - written]
    out = {tuple(tokens(c.topic)): c for c in stay}
    for c in new.contradictions:
        twin = out.get(key := tuple(tokens(c.topic)))
        about = [*(twin.about if twin else ()), *c.about]
        out[key] = c.model_copy(update={"about": list(dict.fromkeys(about))})
    return list(out.values())


def _count(s: SheetSet) -> int:
    return len(s.features) + len(s.journeys) + len(s.screens)


def _service_down(ctx: BookContext) -> str:
    """Why no web search at all worked, or ""."""
    if ctx.pool.ports.search is None:
        return "no search service is set up"
    records = [r for r in ctx.pool.search_records() if r.family != "store"]
    errors = [r.error for r in records if r.error in DOWN]
    if records and len(errors) == len(records):
        return max(sorted(set(errors)), key=errors.count).replace("_", " ")
    return ""


# --- the run ---------------------------------------------------------------------------------------------------------------
class _Silent:
    """Stands in for the runner when no call may be made any more: every call gives its fallback."""

    calls: tuple[()] = ()

    async def run(self, cs: ResearchCallSpec[Any, Any], inp: BaseModel) -> RunResult[Any]:
        return RunResult(output=cs.fallback(inp), used_fallback=True, reason="stopped")


def _todo(state: BookState, later: LaterRun | None) -> list[Order]:
    if later is None:
        return state.orders
    return [o for o in state.orders if o.id in later.changed]


async def _finish(ctx: BookContext, state: BookState) -> Book:
    """The final checks. When the money ends there, they are done once more without a call."""
    try:
        return await checks.finish(ctx, state)
    except (BudgetExceeded, CallCancelled) as exc:
        note_gap(state, f"The final checks had to do without a model ({_why(exc)}).")
        return await checks.finish(_quiet(ctx), state)


def _why(exc: BaseException) -> str:
    return "the budget is used up" if isinstance(exc, BudgetExceeded) else "the run was stopped"


def _quiet(ctx: BookContext) -> BookContext:
    """The same run without new calls: finished ones are still read back."""
    return replace(ctx, runner=cast(CallRunner, _Silent()), cancel=None)


async def _what_was_written(
    ctx: BookContext, state: BookState, step: str, todo: Sequence[Order]
) -> BookState:
    """A step that writes sheets and was stopped in the middle: what it finished is paid for and stays."""
    if step not in ("drafts", "enhance") or not any(
        (ctx.folder / "calls").glob("rsch.book.write_sheet*")
    ):
        return state
    work = state.model_copy(deep=True)
    await RUN[step](_quiet(ctx), work, todo)
    return work


async def _partial(
    ctx: BookContext, state: BookState, step: str, todo: Sequence[Order], exc: BaseException
) -> BookOutcome:
    """What can still be handed over when a run has to stop in the middle."""
    why = _why(exc)
    reason = f"{why[:1].upper()}{why[1:]} in the step {step!r}."
    state = await _what_was_written(ctx, state, step, todo)
    drafts = state.drafts
    if not (drafts.features or drafts.screens or drafts.journeys):
        return BookOutcome(state, reason=f"{reason} There were no sheets yet, so there is no book.")
    before = list(state.gaps)
    note_gap(state, reason)
    at = NAMES.index(step)
    if at < NAMES.index("drafts"):  # only a later run has sheets here: the old ones
        note_gap(state, f"Not written yet: {', '.join(f'{o.id} {o.name}' for o in todo)}.")
    texts = load("steering")["texts"]["not_done"]
    for name in NAMES[at:]:
        if name in texts:
            note_gap(state, texts[name])
    await _tell_gaps(ctx, [g for g in state.gaps if g not in before], step)
    if at < NAMES.index("enhance"):  # the drafts are newer than the sheets of an earlier run
        same = {q.order for q in state.builder_last if drafts.sheet(q.order) == state.sheets.sheet(q.order)}  # fmt: skip
        state.builder_last = [q for q in state.builder_last if q.order in same]
        state.sheets = drafts
    book = await checks.finish(_quiet(ctx), state)
    ctx.pool.forget_pictures()
    return BookOutcome(state, book=book, reason=reason, notes=_notes(ctx, state))


def _notes(ctx: BookContext, state: BookState) -> list[str]:
    pool = ctx.pool
    out = [
        f"orders: {len(state.orders)}   apps: {len(state.cast)}   questions: {len(state.questions)}",
        f"searches used: {pool.searches_used} of {ctx.limits.searches} (+{ctx.limits.extra_searches}), "
        f"store searches: {pool.store_searches_used}, pages read: {pool.pages_read} of {ctx.limits.pages}, "
        f"pictures: {pool.pictures_read}",
    ]
    if not ctx.search_only:
        out.append(
            f"finds kept: {len(state.finds)}, dropped: {len(state.dropped)}, not found: {len(state.not_found)}; "
            f"questions of the developer: {len(state.builder_first)} at first, {len(state.builder_last)} at the end"
        )
    return [*out, *(f"gap: {g}" for g in state.gaps)]


async def _announce(ctx: BookContext, names: Sequence[str]) -> None:
    """The steps as the parts of the plan, so the live view shows how far a run is."""
    ctx.steps_total, ctx.steps_done = len(names), 0
    texts = load("steering")["texts"]["steps"]
    targets = [
        {"id": n, "label": texts[n], "job": "book", "lane": "book", "priority": i}
        for i, n in enumerate(names, 1)
    ]
    await ctx.events.emit(
        "plan.ready",
        phase="plan",
        params={"n": len(targets)},
        detail={"targets": targets, "planned_searches": ctx.limits.searches},
    )


async def _tell_gaps(ctx: BookContext, new: Sequence[str], step: str) -> None:
    for text in new:
        await ctx.events.emit(
            "warning", phase=step, detail={"code": "gap", "message": text}, label=text
        )


async def run_book(ctx: BookContext, *, until: str = "") -> BookOutcome:
    """The whole run. ``until`` stops after that step (a pilot)."""
    store = StepStore(ctx.folder)
    names = SEARCH_ONLY if ctx.search_only else NAMES
    ctx.trace.line("run", ctx.run_id, id="run", went_in=f"{ctx.label or 'live'}, {ctx.pack.size}")
    later = None if ctx.search_only else take_over(ctx, store)
    state = starting_state(ctx.folder) if later else BookState()
    await _announce(ctx, names)
    told = len(ctx.pool.ports.notes)
    outcome = await _steps(ctx, store, state, names, later, until)
    for note in ctx.pool.ports.notes[
        told:
    ]:  # said by a service while the run went on: a refused key
        ctx.trace.note("services", note)
    came = outcome.reason or (f"{outcome.waiting} calls wait" if outcome.waiting else "done")
    if outcome.book is not None:
        came = f"{came}; book {outcome.book.status}"
    ctx.trace.line("run", ctx.run_id, id="run", came_out=came)
    return outcome


async def _steps(
    ctx: BookContext,
    store: StepStore,
    state: BookState,
    names: Sequence[str],
    later: LaterRun | None,
    until: str,
) -> BookOutcome:
    texts = load("steering")["texts"]["steps"]
    for name in names:
        # A run that only searches saves no step: with a model everything has to be done again, and the pool remembers.
        if store.done(name) and not ctx.search_only:
            state = store.load(name, state)
            ctx.finds_kept = len(state.finds)
            ctx.steps_done += 1
        else:
            work = state.model_copy(deep=True)
            ctx.pool.next_step()
            await ctx.events.emit("target.started", target_id=name, phase=name, label=texts[name])
            try:
                with ctx.trace.step(name) as out:
                    out["came_out"] = await RUN[name](ctx, work, _todo(work, later))
            except Waiting as exc:
                return BookOutcome(state, waiting=exc.open_calls, notes=_notes(ctx, state))
            except CassetteMissing:
                return BookOutcome(state, waiting=1, notes=_notes(ctx, state))
            except (BudgetExceeded, CallCancelled) as exc:
                return await _partial(ctx, state, name, _todo(state, later), exc)
            except Stop as exc:
                return BookOutcome(state, reason=str(exc), notes=_notes(ctx, state))
            fresh = [g for g in work.gaps if g not in state.gaps]
            state = work
            if not ctx.search_only:
                store.save(name, state)
            ctx.finds_kept = len(state.finds)
            ctx.steps_done += 1
            await ctx.events.emit(
                "target.covered", target_id=name, phase=name, label=f"{texts[name]}: {out['came_out']}"
            )  # fmt: skip
            await _tell_gaps(ctx, fresh, name)
        if name == until:
            return BookOutcome(state, reason=f"Stopped after {name!r}, as asked.", notes=_notes(ctx, state))  # fmt: skip
    if ctx.search_only:
        return BookOutcome(
            state,
            reason="Only searched and read: no model was asked, so there is no book.",
            notes=_notes(ctx, state),
        )
    try:
        book = await _finish(ctx, state)
    except (Waiting, CassetteMissing) as exc:
        waiting = exc.open_calls if isinstance(exc, Waiting) else 1
        return BookOutcome(state, waiting=waiting, notes=_notes(ctx, state))
    ctx.pool.forget_pictures()
    return BookOutcome(state, book=book, notes=_notes(ctx, state))
