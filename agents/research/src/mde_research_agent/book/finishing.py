"""The end of step 12: check, repair once, take out what is still wrong, and say what is missing."""

from __future__ import annotations

import asyncio
from collections.abc import Iterable, Sequence

from mde_research_agent.book.assemble import assemble, sources
from mde_research_agent.book.checks import Problem, check_book, repeated
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.loose import checks
from mde_research_agent.book.mending import Notes, drop_finds, take_out
from mde_research_agent.book.numbers import last_number, number
from mde_research_agent.book.pointing import in_words
from mde_research_agent.book.sheets import write_one
from mde_research_agent.book.writing import SHEETS, text_of
from mde_research_agent.domain.book import Book, NotFound, OpenPoint, sheets_of
from mde_research_agent.domain.book_run import BookState, Order, SheetSet

LINK_SECONDS = 20.0  # a site that says nothing for so long is not called gone


async def finish(ctx: BookContext, state: BookState) -> Book:
    book, notes = assemble(ctx, state), Notes()
    _broken_finds(book, check_book(ctx, book), notes)
    book = await _repair(ctx, state, book, check_book(ctx, book))
    _last_questions(book, state)
    # a repeated sentence goes from its own sheet; in two sheets it stays, because each is read alone
    across = [p for p, here in repeated(book) if not here]
    take_out(book, [p for p in check_book(ctx, book) if p not in across], notes)
    left = check_book(ctx, book)
    _name_holes(ctx, book, left)
    _references(book)
    names = {s.number: s.name for s in sheets_of(book)} | {
        d.id: d.name for d in book.look.directions
    }
    gaps = [*book.gaps, *notes.as_gaps(names)]
    if across:
        gaps.append(f"{len(across)} sentences stand in more than one sheet, because each sheet is read alone.")  # fmt: skip
    book.gaps = list(dict.fromkeys(gaps))
    book.counts.finds_kept = len(book.finds)
    used = state.model_copy(update={"finds": book.finds, "layouts": book.layouts})
    book.sources = sources(ctx, used)
    await _open_links(ctx, book)
    return Book.model_validate(book.model_dump())


async def _open_links(ctx: BookContext, book: Book) -> None:
    """Every link of the book is opened once. A page can go between its reading and today, above all under a sheet that was
    carried over from an older run."""
    site = ctx.pool.ports.site
    if site is None:
        return
    looks = (asyncio.wait_for(site.fetch(q.url), LINK_SECONDS) for q in book.sources)
    pages = await asyncio.gather(*looks, return_exceptions=True)
    for q, page in zip(book.sources, pages, strict=True):
        q.gone = not isinstance(page, BaseException) and page.reason == "not_found"


def _broken_finds(book: Book, problems: Sequence[Problem], notes: Notes) -> None:
    """A find whose words are not on its page, or that names what the user refused, goes at once: no writing can mend it."""
    known = {f.id for f in book.finds}
    bad = {p.root: p.code for p in problems if p.root in known and p.code in ("quote", "refused")}
    if bad:
        before = len(book.finds)
        lines = drop_finds(book, bad)
        book.counts.finds_dropped += before - len(book.finds)
        for k, code in bad.items():
            notes.lines.append(f"{k} was taken out: {checks()['codes'][code]['taken']}.")
        if lines:
            notes.lines.append(f"{lines} lines that stood only on these finds went with them.")


def _last_questions(book: Book, state: BookState) -> None:
    """What the developer still asked after the last pass is no secret of the run: it stands in its sheet as an open point,
    with the answer the developer would build with until whoever writes the specification has decided it."""
    sheets = {s.number: s for s in sheets_of(book)}
    asked = {s.number: s for s in (*state.sheets.features, *state.sheets.journeys, *state.sheets.screens)}  # fmt: skip
    for q in state.builder_last:
        sheet = sheets.get(q.order)
        question, until = (in_words(t, asked, q.order) for t in (q.text, q.safe_answer))
        if sheet is not None and all(p.question != question for p in sheet.open_points):
            owner = "user" if q.answer_by == "user" else "spec"
            sheet.open_points.append(
                OpenPoint(question=question, belongs_to=owner, until_then=until)
            )


# ------------------------------------------------------------------------------------------------------- the one repair
def _sheets(book: Book) -> SheetSet:
    return SheetSet(
        features=book.features,
        journeys=book.journeys,
        screens=book.screens,
        content=book.content,
        hints=book.hints,
        look_ups=book.look_ups,
        contradictions=book.contradictions,
    )


def _with(book: Book, sheets: SheetSet) -> Book:
    update = {name: getattr(sheets, name) for name in SheetSet.model_fields}
    return book.model_copy(update=update)


def _of(problems: Iterable[Problem], root: str) -> list[Problem]:
    return [p for p in problems if p.root == root]


async def _repair(
    ctx: BookContext, state: BookState, book: Book, problems: Sequence[Problem]
) -> Book:
    """Every full sheet with a problem that needs words is written once more, with its problems named; so is a sheet that is
    missing altogether. The new one is only taken when it has not more problems than the old one."""
    if ctx.search_only:
        return book
    alone = set(checks()["by_code_alone"])
    old = _sheets(book)
    across = [
        p for p, here in repeated(book) if not here
    ]  # two sheets may say the same: each is read alone
    problems = [p for p in problems if p not in across]
    work: list[tuple[Order, list[Problem]]] = []
    for order in state.orders:
        mine = _of(problems, order.id)
        missing = any(p.code == "no_sheet" for p in mine)
        worth = [p for p in mine if p.code not in alone]
        if order.kind in SHEETS and worth and (missing or order.depth == "full"):
            work.append((order, [p for p in mine if p.code not in ("private", "no_sheet")]))
    if not work:
        return book
    view = state.model_copy(
        update={"finds": book.finds, "layouts": book.layouts, "sheets": old, "drafts": old}
    )
    parts = await ctx.together(
        write_one(ctx, view, order, final=True, before=old, problems=[p.text for p in mine])
        for order, mine in work
    )
    fresh = old
    for part in parts:
        fresh = fresh.merged(part)
    after = check_book(ctx, _with(book, fresh))
    for order, mine in work:
        before = old.sheet(order.id)
        if before is not None and len(_of(after, order.id)) > len(mine):
            back = [n for n in ("features", "journeys", "screens") if before in getattr(old, n)]
            fresh = fresh.merged(SheetSet(**{back[0]: [before]}))
    return Book.model_validate(_with(book, fresh).model_dump())


# ------------------------------------------------------------------------------------------------------------ the holes
def _name_holes(ctx: BookContext, book: Book, left: Sequence[Problem]) -> None:
    """What the book still lacks: said in the gaps, and an order without a sheet becomes a "not found" with the searches
    that were made for it."""
    data = checks()
    for p in left:
        if p.code not in data["holes"] and p.code != "missing_step":
            continue
        name = ctx.pack.name_of(p.root)
        book.gaps.append(f"{p.root} {name}".strip() + f": {data['codes'][p.code]['taken']}.")
        if p.code in data["holes"]:
            book.status = "partial"
        if p.code == "no_sheet":
            tried = [r.query for r in ctx.pool.search_records() if p.root in r.orders and r.query]
            book.not_found.append(
                NotFound(
                    id=number("Z", last_number("Z", (z.id for z in book.not_found)) + 1),
                    about=[p.root],
                    question=name or p.root,
                    searches=list(dict.fromkeys(tried)),
                )
            )


def _references(book: Book) -> None:
    """A screen that lost its layout references says so."""
    known = {y.id: y.app or y.app_name for y in book.layouts}
    for s in book.screens:
        apps = {known[y] for y in s.references if y in known}
        if len(apps) < 2 and not s.no_reference:
            s.no_reference = text_of("one_app" if apps else "no_app")
