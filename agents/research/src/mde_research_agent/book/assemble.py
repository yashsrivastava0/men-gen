"""Step 12, first part: the book from the state. Sources, counts and stamps come from the pool and the trace, never from a
model. No judgement here."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.house import house_rules
from mde_research_agent.book.trace import read_trace
from mde_research_agent.domain.book import Book, BookCounts, Line, OrderStamp, SourcePage
from mde_research_agent.domain.book_run import BookState, TraceLine

SEARCH_ONLY = "SEARCH-ONLY"


def counts(ctx: BookContext, state: BookState) -> BookCounts:
    """What the run did, each thing once: a line that only read back a saved answer or page repeats the id of the first."""
    lines = read_trace(ctx.folder)

    def ids(kind: str) -> set[str]:
        return {x.id for x in lines if x.kind == kind and not x.error}

    fell_back = {x.id for x in lines if x.kind == "call" and x.came_out == "fallback"}
    return BookCounts(
        searches=len(ids("search")),
        pages=len(ids("page")),
        pictures=len(ids("picture")),
        calls=len(ids("call") | fell_back),
        fallbacks=len(fell_back),
        gap_rounds=state.gap_rounds,
        finds_kept=len(state.finds),
        finds_dropped=len(state.dropped),
        cost_micros=sum(x.cost_micros for x in lines),
    )


def sources(ctx: BookContext, state: BookState) -> list[SourcePage]:
    """Only pages that a kept find, a layout or a build hint names."""
    used = {f.page for f in state.finds} | {y.page for y in state.layouts}
    links = {h.link for h in state.sheets.hints if h.link}
    return [
        SourcePage.model_validate(p.model_dump(include=set(SourcePage.model_fields)))
        for p in ctx.pool.pages()
        if p.id in used or p.url in links
    ]


def unwritten(ctx: BookContext, state: BookState) -> list[str]:
    """Sheets whose last writing gave no answer, in words for the gaps."""
    last: dict[tuple[str, ...], TraceLine] = {}
    for x in read_trace(ctx.folder):
        if x.kind == "call" and x.error != "waiting" and x.name.startswith("rsch.book."):
            stage = x.name.split(".")[2]
            if stage in ("write_sheet", "enhance_sheet", "look", "summary"):
                last[("sheet" if stage.endswith("sheet") else stage, *x.orders)] = x
    return [
        f"{', '.join(x.orders)}: the last writing gave no answer; only what stood before or the plain finds are printed"
        for x in last.values()
        if x.came_out == "fallback"
    ]


def assemble(ctx: BookContext, state: BookState) -> Book:
    """The book from the state: sources, counts and stamps filled by code. A layout that helps none of our screens and that
    no sheet and no direction of the look names is left out: nobody would read it."""
    sheets, pack = state.sheets, ctx.pack
    gaps = [*state.gaps, *unwritten(ctx, state)]
    if ctx.search_only:
        gaps.append("No model wrote this book: every sheet holds only what was found.")
    book = Book(
        label=ctx.label or (SEARCH_ONLY if ctx.search_only else ""),
        status="partial" if gaps else "complete",
        gaps=list(dict.fromkeys(gaps)),
        run_id=ctx.run_id,
        as_of=ctx.as_of,
        program_id=ctx.program_id,
        brief_hash=ctx.brief_hash,
        package_hash=pack.digest,
        size=pack.size,
        languages=list(ctx.languages),
        country=ctx.country_name or ctx.country,
        summary=state.summary,
        apps=state.profiles,
        no_rival=state.no_rival,
        must_haves=state.must_haves,
        everywhere=[Line(text=x, mark="usual") for x in house_rules()] if sheets.screens else [],
        features=sheets.features,
        journeys=sheets.journeys,
        screens=sheets.screens,
        layouts=state.layouts,
        look=state.look,
        content=sheets.content,
        hints=sheets.hints,
        offers=state.offers,
        look_ups=sheets.look_ups,
        contradictions=sheets.contradictions,
        not_found=state.not_found,
        finds=state.finds,
        sources=sources(ctx, state),
        orders=[OrderStamp(id=o.id, stamp=o.stamp) for o in state.orders],
        refs={rec.ref: n for n, rec in pack.index().items() if getattr(rec, "ref", "")},
        counts=counts(ctx, state),
    )
    if not ctx.search_only:
        rest = book.model_dump_json(exclude={"layouts"})
        book.layouts = [y for y in book.layouts if y.helps or f'"{y.id}"' in rest]
        book.sources = sources(ctx, state.model_copy(update={"layouts": book.layouts}))
    # a deep copy: what the final checks take out of the book stays in the saved state
    return Book.model_validate(book.model_dump())
