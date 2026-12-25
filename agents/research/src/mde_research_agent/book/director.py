"""The order of the twelve steps, and going on after a stop.

Plain code steers. Every step is saved when it is finished (``director_state.py``), so the same call of ``run_book`` on the
same folder goes on where a run stopped. The steps of the others are called through their modules, never copied here.
"""

from __future__ import annotations

from mde_research_agent.book import (
    apps,
    builder,
    cast,
    checks,
    contradictions,
    gather,
    late_guests,
    layouts,
    look,
    must_have,
    pool_pictures,
    profiles,
    questions,
    sheets,
    summary,
)
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.data_files import meaning, shared
from mde_research_agent.book.director_book import about, put_together, without_model
from mde_research_agent.book.director_state import Run
from mde_research_agent.book.question_store import asked_in, known_questions
from mde_research_agent.book.searching import desk_of
from mde_research_agent.domain.book import ResearchBook
from mde_research_agent.domain.book_work import LOOK_ORDER, GapQuestion

FOUND = ("questions", "searches", "pages", "pictures", "finds")


async def run_book(
    ctx: BookContext, *, search_only: bool = False, previous: ResearchBook | None = None
) -> ResearchBook:
    """The whole run. ``search_only``: steps 1 to 6 without a model (searching and reading for real, a book without
    sheets). ``previous``: a finished book of an older package; only orders that changed run again."""
    if previous is not None:
        from mde_research_agent.book.director_update import update_book

        return await update_book(ctx, previous)
    run = Run(ctx)
    await run.step(1, "orders", _nothing, "work")
    await run.step(2, "cast", lambda: _cast(run), "cast", "kind_words", "searches")
    await run.step(
        3,
        "apps",
        lambda: _apps(run),
        "cast",
        "material",
        "pages",
        "pictures",
        "finds",
        "questions",
        "searches",
    )
    if search_only:
        await run.step(5, "questions", lambda: _questions(run), "questions")
        await run.step(6, "search", lambda: _search(run), *FOUND)
        await run.step(12, "book", lambda: _only_searched(run), "book")
        return _book(run)
    await run.step(
        3, "taken-apart", lambda: _take_apart(run), "apps", "finds", "layouts", "pictures"
    )
    await run.step(4, "must-have", lambda: _must_have(run), "must_have")
    rounds = await research(run)
    await run.step(12, "summary", lambda: _summary(run), "summary", "offers")
    await run.step(12, "the-book", lambda: _finish(run, rounds), "book", "sheets")
    return _book(run)


async def research(run: Run) -> int:
    """Steps 5 to 11 for the orders of ``run.ctx``: ask, search, write, play the builder, close the gaps, enhance.
    Returns how many gap rounds were made."""
    await run.step(5, "questions", lambda: _questions(run), "questions")
    await run.step(6, "search", lambda: _search(run), *FOUND, "new_finds")
    await run.step(
        7,
        "layouts",
        lambda: _all_layouts(run),
        "cast",
        "apps",
        "pages",
        "finds",
        "layouts",
        "pictures",
    )
    await run.step(8, "draft", lambda: _draft(run), "sheets")
    await run.step(9, "builder", lambda: _builder(run), "gaps")
    rounds = await _gap_rounds(run)
    await run.step(11, "enhance", lambda: _enhance(run), "sheets")
    return rounds


# ------------------------------------------------------------------------------------------------- the single steps
async def _nothing() -> None:
    """Step 1 is done before the run starts (``orders.read_work``); it is only written down."""


async def _cast(run: Run) -> None:
    run.ev.cast = await cast.choose_cast(run.ctx)
    run.searches = desk_of(run.ctx).notes()


async def _apps(run: Run) -> None:
    await apps.gather_apps(run.ctx, run.ev)
    # the questions of the first reading: the trail needs them, and the next numbers go on after theirs
    run.questions = [q for q in known_questions(run.ctx).values() if q.round == 0]
    run.searches = desk_of(run.ctx).notes()


async def _take_apart(run: Run) -> None:
    """Profiles and pictures side by side, so that all requests of this step are written at once."""
    ctx, ev = run.ctx, run.ev

    async def write() -> None:
        ev.apps, more = await profiles.write_profiles(ctx, ev)
        ev.finds.extend(more)

    await ctx.ask.all([write(), _layouts(run, fill=False)])


async def _layouts(run: Run, *, fill: bool) -> None:
    """Look at every picture nobody has looked at; ``fill`` closes holes of main screens from words."""
    if fill:
        await pool_pictures.pictures_for_bare_apps(run.ctx, run.ev)
    run.ev.layouts.extend(await layouts.read_pictures(run.ctx, run.ev))
    if fill:
        run.ev.layouts.extend(await layouts.fill_layouts(run.ctx, run.ev))


async def _all_layouts(run: Run) -> None:
    await late_guests.take_in(run.ctx, run.ev)  # first: a guest may bring pictures too
    await _layouts(run, fill=True)


async def _must_have(run: Run) -> None:
    run.ev.must_have = await must_have.must_have_table(run.ctx, run.ev)


async def _questions(run: Run) -> None:
    run.questions = await questions.make_questions(run.ctx, run.ev, round=1)


async def _search(run: Run) -> None:
    run.new_finds = await gather.search_and_read(run.ctx, run.ev, run.questions)
    run.searches = desk_of(run.ctx).notes()


async def _draft(run: Run) -> None:
    run.sheets = await sheets.draft_sheets(run.ctx, run.ev)


async def _builder(run: Run) -> None:
    run.ev.gaps.extend(await builder.builder_check(run.ctx, run.ev, run.sheets, round=1))


async def _gap_rounds(run: Run) -> int:
    """Search for what the builder would have to make up, at most so often as the limits say. A round that brings
    almost nothing new is the last one."""
    ctx, done = run.ctx, 0
    for n in range(1, ctx.limits.gap_rounds + 1):
        if ctx.ask.stopped and asked_in(ctx, n + 1) is None:
            break  # a round that was begun before the stop gives what it has found
        if run.new_finds < ctx.limits.thin_round:
            ctx.trace.note("searching ends", f"the last round brought {run.new_finds} new finds")
            break
        gaps = open_gaps(run, most=desk_of(ctx).left_for(n + 1))
        # a round that stopped in the middle has used its searches, and still goes on
        if not gaps and asked_in(ctx, n + 1) is None:
            ctx.trace.note("searching ends", "no open question, or no search left")
            break
        await run.step(
            10,
            f"gap-round-{n}",
            lambda n=n, gaps=gaps: _gap_round(run, n + 1, gaps),  # type: ignore[misc]
            *FOUND,
            "cast",
            "apps",
            "layouts",
            "new_finds",
        )
        done = n
    return done


async def _gap_round(run: Run, round: int, gaps: list[GapQuestion]) -> None:
    ctx, ev = run.ctx, run.ev
    run.questions = await questions.make_questions(ctx, ev, round=round, gaps=gaps)
    run.new_finds = await gather.search_and_read(ctx, ev, run.questions)
    await late_guests.take_in(ctx, ev)
    await _layouts(run, fill=False)
    run.searches = desk_of(ctx).notes()


def open_gaps(run: Run, *, most: int) -> list[GapQuestion]:
    """Questions research can answer and no find of a gap round has answered: not more than there are searches left,
    those of main orders first."""
    later = [n.find for n in run.ev.finds if n.find.round > 1]
    out = []
    for g in run.ev.gaps:
        words = meaning(g.question)
        answered = any(
            g.sheet in f.about and (f.kind == g.wants or shared(words, meaning(f.fact)) >= 3)
            for f in later
        )
        if g.who == "research" and not answered:
            out.append(g)
    main = {o.id for o in run.ctx.work.orders if o.main}
    return sorted(out, key=lambda g: g.sheet not in main)[:most]


async def _enhance(run: Run) -> None:
    """The final sheets and the look side by side: neither needs the other."""
    ctx, ev, draft = run.ctx, run.ev, run.sheets

    async def write() -> None:
        run.sheets = await sheets.enhance_sheets(ctx, ev, draft, ev.gaps)

    async def style() -> None:
        looks.append(await look.write_look(ctx, ev))

    looks = [draft.look]
    look_asked = (
        ctx.work.order(LOOK_ORDER) is not None
    )  # not when only a feature was added to an older book
    await ctx.ask.all([write(), style()] if look_asked else [write()])
    run.sheets.look = looks[-1]


async def _summary(run: Run) -> None:
    run.summary, run.offers = await summary.write_summary(run.ctx, run.ev, run.sheets)


async def _finish(run: Run, rounds: int) -> None:
    book = await checked(run, put_together(run, rounds=rounds))
    # the counts and notes are those of the very end: the repair asks too
    run.book = book.model_copy(update={"about": about(run, rounds=rounds)})


async def checked(run: Run, book: ResearchBook) -> ResearchBook:
    """The final checks and one repair."""
    written = {s.id: s for place in sheets.PLACES.values() for s in getattr(book, place)}
    problems = [
        *checks.check_book(run.ctx, run.ev, book),
        *await contradictions.contradictions(run.ctx, written),
    ]
    if problems:
        run.ctx.trace.note(
            "problems", f"{len(problems)}: " + ", ".join(sorted({p.rule for p in problems}))
        )
        book = await checks.repair_book(run.ctx, run.ev, book, problems)
    return book


async def _only_searched(run: Run) -> None:
    run.book = without_model(run)


def _book(run: Run) -> ResearchBook:
    if run.book is None:
        raise RuntimeError("the last step made no book")  # a bug: the last step always makes one
    return run.book
