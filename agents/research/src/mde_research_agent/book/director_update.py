"""One more feature, or a changed one: only the orders that changed run again.

Everything else of the older book stays as it is, character for character: its sheets, finds, layouts, sources, the first
page and the offers. New records get numbers after the old ones. The new part is an ordinary run over fewer orders, with
the apps, finds and pages of the older book as what is known already.

Which orders changed is seen from their fingerprints. The book does not hold them, so the older run's work list is read
from ``previous-orders.json`` in the run folder (``compose.take_previous`` puts a copy of the older run's step 1 there).
Without it only new orders and those with a new name can be told, and the book says so.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from dataclasses import replace
from typing import Any

from mde_research_agent.book.check_known import Problem
from mde_research_agent.book.check_remove import take_out
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.director import checked, research
from mde_research_agent.book.director_book import SHEET_PLACES, about, put_together
from mde_research_agent.book.director_state import Kept, Run
from mde_research_agent.book.layout_check import cleaned
from mde_research_agent.book.must_have import is_later
from mde_research_agent.book.orders import keep_numbers
from mde_research_agent.book.query_guard import Guard
from mde_research_agent.book.run_folder import OLD_ORDERS
from mde_research_agent.book.searching import desk_of
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import same_thing
from mde_research_agent.domain.book import MustHaveRow, ResearchBook, Sheet
from mde_research_agent.domain.book_lines import all_lines, lines_of, records
from mde_research_agent.domain.book_work import (
    LOOK_ORDER,
    CastApp,
    FindNote,
    Order,
    PageNote,
    StoreFacts,
    WorkList,
)

NO_FINGERPRINTS = (
    "The work list of the older book was not there: only new and renamed orders were researched again. A change inside "
    "an order that kept its name could not be seen."
)
NOTHING_NEW = "Nothing in the package changed for this book."


async def update_book(ctx: BookContext, old: ResearchBook) -> ResearchBook:
    keep_numbers(
        ctx.work,
        {
            "content": {s.thing: s.id for s in old.content},
            "build": {s.name: s.id for s in old.build_hints},
        },
    )
    whole, before = old, _older_work(ctx)
    sheets = {s.id: s for place in SHEET_PLACES for s in getattr(old, place)}
    changed = changed_orders(ctx, old, sheets, before)
    old = without_refused(old, ctx.work.stop)  # what is refused by now is no evidence either
    if not changed and old is whole and set(sheets) <= {o.id for o in ctx.work.orders}:
        ctx.trace.note("update", NOTHING_NEW)
        return old
    if before is None:
        ctx.notes.append(NO_FINGERPRINTS)
    names = ", ".join(o.id for o in changed) or "nothing"
    ctx.notes.append(f"Made from the book of {old.about.made_on}. Researched again: {names}.")
    ctx.numbers.seen(_numbers(old))
    if before is not None:
        ctx.work.app.kind_words = before.app.kind_words  # as the older run learned them
    desk_of(ctx)  # the desk of the whole package: its guard knows every name
    run, rounds = Run(ctx, seeded(old)), 0
    await run.step(1, "orders", _nothing, "work")  # all orders: the next update compares with them
    if changed:
        run.ctx = _only(ctx, changed)
        rounds = await research(run)
        run.ctx = ctx
        if any(o.id == LOOK_ORDER for o in changed):
            old = old.model_copy(update={"look": run.sheets.look})
    await run.step(12, "the-book", lambda: _finish(run, old, changed, rounds), "book")
    if run.book is None:
        raise RuntimeError("the last step made no book")
    return run.book


async def _nothing() -> None:
    """The work list is made before the run starts; the step only writes it down."""


def _only(ctx: BookContext, orders: list[Order]) -> BookContext:
    """The same run (numbers, trace, notes, limits) with fewer orders."""
    return replace(ctx, work=ctx.work.model_copy(update={"orders": orders}))


# ------------------------------------------------------------------------------------------------- what has changed
def _older_work(ctx: BookContext) -> WorkList | None:
    raw = ctx.folder.read_json(OLD_ORDERS)
    try:
        return Kept.model_validate(raw).work if raw else None
    except ValueError:
        return None


def changed_orders(
    ctx: BookContext,
    old: ResearchBook,
    sheets: dict[str, Sheet],
    before: WorkList | None,
) -> list[Order]:
    """New orders, orders the package describes in another way, and sheets that speak of something refused by now."""
    prints = {o.id: o.fingerprint for o in before.orders} if before else {}
    stop_before = set(before.stop) if before else set[str]()
    new_stop = [s for s in ctx.work.stop if s not in stop_before] if before else []
    known = {*sheets, *(i for z in old.not_found for i in z.about), LOOK_ORDER}
    out = []
    for o in ctx.work.orders:
        sheet = sheets.get(o.id)
        if o.id not in known:
            out.append(o)
        elif prints:
            if prints.get(o.id) != o.fingerprint or (sheet and _speaks_of(sheet, new_stop)):
                out.append(o)
        elif sheet and o.kind != "look_up" and sheet.name != o.name:
            out.append(o)
    return out


def _speaks_of(sheet: Sheet, stop: Iterable[str]) -> bool:
    return any(names_refused(line.text, stop) for _, line in lines_of(sheet, sheet.id))


def without_refused(book: ResearchBook, stop: Sequence[str]) -> ResearchBook:
    """The older book without what the user has refused since: finds, layouts and every line that speaks of it or rests on
    nothing else. The same object when there is nothing to take out."""
    gone = {f.id for f in book.finds if names_refused(f"{f.fact} {f.quote}", stop)}
    layouts = []
    for y in book.layouts:
        body = cleaned(y, stop)
        same = body is not None and all(getattr(y, k) == v for k, v in dict(body).items())
        if body is None or names_refused(y.screen, stop):
            gone.add(y.id)
        else:
            layouts.append(y if same else y.model_copy(update=dict(body)))
    bad = [
        Problem(address, "refused", "the user refused this")
        for address, line in all_lines(book)
        if names_refused(line.text, stop) or (line.rests_on and set(line.rests_on) <= gone)
    ]
    if not gone and not bad and layouts == book.layouts:
        return book
    left = take_out(book.model_copy(update={"layouts": layouts}), bad)
    left = left.model_copy(update={"finds": [f for f in book.finds if f.id not in gone]})
    return ResearchBook.model_validate(_unnamed(left.model_dump(mode="json", by_alias=True), gone))


def _unnamed(node: Any, gone: set[str]) -> Any:
    """Nothing names a record that is gone."""
    if isinstance(node, dict):
        return {k: _unnamed(v, gone) for k, v in node.items()}
    if isinstance(node, list):
        return [_unnamed(x, gone) for x in node if not (isinstance(x, str) and x in gone)]
    return node


# ----------------------------------------------------------------------------------------------- what is known already
def seeded(old: ResearchBook) -> Evidence:
    """The older book as evidence. The texts of its pages lie in another folder: a page that is needed again is read
    again under its old number."""
    return Evidence(
        cast=[
            CastApp(
                id=a.id,
                name=a.name,
                kind=a.kind,
                why=a.why,
                help_url=a.help_url,
                store=StoreFacts(name=a.name, url=a.store_url) if a.store_url else None,
            )
            for a in old.apps
        ],
        apps=list(old.apps),
        must_have=list(old.must_have),
        finds=[FindNote(find=f, page=f.source) for f in old.finds],
        layouts=list(old.layouts),
        pages=[
            PageNote(
                id=s.id,
                url=s.url,
                title=s.title,
                kind=s.kind,
                app=s.app,
                language=s.language,
                read_on=s.read_on,
                published=s.published,
            )
            for s in old.sources
        ],
    )


def _numbers(old: ResearchBook) -> list[str]:
    parts = (old.apps, old.layouts, old.offers, old.not_found, old.finds, old.sources)
    return [*records(old), *(r.id for part in parts for r in part)]


# ------------------------------------------------------------------------------------------------------ put together
async def _finish(run: Run, old: ResearchBook, changed: list[Order], rounds: int) -> None:
    """The new sheets are checked and repaired like every book; then the old records go back in as they were."""
    ctx, again = run.ctx, {o.id for o in changed}
    run.ctx = _only(ctx, changed)
    new = await checked(run, put_together(run, rounds=rounds))
    run.ctx = ctx
    order_ids = [o.id for o in ctx.work.orders]
    sheets = {}
    for place in SHEET_PLACES:
        rows = [s for s in getattr(old, place) if s.id in order_ids and s.id not in again]
        rows += getattr(new, place)
        sheets[place] = sorted(rows, key=lambda s: order_ids.index(s.id))
    run.book = old.model_copy(
        update={
            **sheets,
            "look": old.look,
            "summary": [x for x in old.summary if not names_refused(x.text, ctx.work.stop)],
            "must_have": [r for row in old.must_have if (r := _row(ctx, row))],
            "layouts": _with_new(old.layouts, new.layouts),
            "finds": _with_new(old.finds, new.finds),
            "sources": _with_new(old.sources, new.sources),
            "not_found": [
                *(z for z in old.not_found if set(z.about) <= set(order_ids) - again),
                *new.not_found,
            ],
            "offers": [
                o
                for o in old.offers
                if not names_refused(f"{o.title} {o.text}", ctx.work.stop)
                and not any(same_thing(o.title, x.name) for x in changed)
            ],
            "about": about(run, rounds=rounds),
        }
    )


def _with_new[T](old: list[T], new: list[T]) -> list[T]:
    """The old records untouched and in their place, the new ones behind them."""
    known = {getattr(x, "id", "") for x in old}
    return [*old, *(x for x in new if getattr(x, "id", "") not in known)]


def _row(ctx: BookContext, row: MustHaveRow) -> MustHaveRow | None:
    """A row of the table against the package of today: the counts stay, only the column "ours" may change."""
    numbers = ctx.work.package_numbers  # features, and rules that say how a thing is handled here
    ids = [i for i in row.ours_ids if i in numbers]
    ids += [
        i
        for i, name in numbers.items()
        if i.startswith("F") and i not in ids and same_thing(name, row.feature)
    ]
    if Guard(ctx.work, ctx.private).refused_in(row.feature):
        ours = "refused"
    elif ids:
        ours = "there"
    elif is_later(row.feature, ctx.work.later):
        ours = "later"
    else:
        gone = row.ours == "refused" or (row.ours == "there" and bool(row.ours_ids))
        ours = "missing" if gone else row.ours  # "there" without a number holds for the whole app
    if ours == row.ours and ids == row.ours_ids:
        return row
    return row.model_copy(update={"ours": ours, "ours_ids": ids})
