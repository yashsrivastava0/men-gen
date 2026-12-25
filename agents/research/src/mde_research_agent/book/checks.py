"""Step 12: the final checks by code, and one repair.

The rules stand in ``check_lines.py`` (one line) and ``check_parts.py`` (whole parts). Here is their order, and what happens with
a problem: the sheet it stands on is written again once, with the problem named; what is still wrong is taken out by code.
"""

from __future__ import annotations

from collections.abc import Iterator

from mde_research_agent.book import check_parts as parts
from mde_research_agent.book.check_known import Known, Problem
from mde_research_agent.book.check_lines import line_problems, record_problems, sheet_problems
from mde_research_agent.book.check_remove import take_out, write_holes
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.contradictions import RULE, still_open
from mde_research_agent.book.sheets import PLACES, write_again
from mde_research_agent.domain.book import ResearchBook, Sheet

__all__ = ["Problem", "check_book", "repair_book"]

ROUNDS = 5
"""Taking a line out can uncover another problem (a verdict that lost its only find). It never takes more rounds than this."""


def _lines(known: Known, book: ResearchBook) -> Iterator[Problem]:
    """The rules for single lines, over the whole book."""
    for n, line in enumerate(book.summary, 1):
        yield from line_problems(known, f"summary.{n}", line)
    for app in book.apps:
        yield from record_problems(known, app, app.id, within=app.id)
    for place in PLACES.values():
        for sheet in getattr(book, place):
            yield from sheet_problems(known, sheet)
    yield from record_problems(known, book.look, "look", within="")
    for offer in book.offers:
        yield from line_problems(known, offer.id, offer)


def _direction_addresses(book: ResearchBook, found: Iterator[Problem]) -> Iterator[Problem]:
    """A direction is named by its own number (D01), not by its place in the look."""
    names = {f"look.directions.{n}": d.id for n, d in enumerate(book.look.directions, 1)}
    for p in found:
        yield Problem(names.get(p.address, p.address), p.rule, p.note)


def check_book(ctx: BookContext, ev: Evidence, book: ResearchBook) -> list[Problem]:
    """Every rule the book must keep. Pure code; an empty list means it may be printed."""
    known = Known.of_book(ctx, book)
    if ctx.label == "search-only":  # nobody wrote a sheet, so there is nothing to miss
        return [*_direction_addresses(book, _lines(known, book))]
    return [
        *_direction_addresses(book, _lines(known, book)),
        *parts.orders_answered(ctx, book),
        *parts.main_screens(book),
        *parts.layouts_sound(known, book),
        *parts.look_sound(ctx, book.look),
        *parts.offers_sound(ctx, known, book),
        *parts.table_sound(known, book),
        *parts.verdicts_sound(book),
        *parts.told_twice(book),
    ]


async def repair_book(
    ctx: BookContext, ev: Evidence, book: ResearchBook, problems: list[Problem]
) -> ResearchBook:
    """One repair: sheets with problems are written again once; what is still wrong is taken out by code, line by line."""
    book = await _written_again(ctx, ev, book, problems)
    ctx.numbers.seen(z.id for z in book.not_found)
    names = {o.id: o.name for o in ctx.work.orders}
    for _ in range(ROUNDS):
        left = check_book(ctx, ev, book)
        if not left:
            break
        for p in left:
            ctx.trace.note(
                "taken out",
                f"{p.address} ({p.rule}): {p.note}",
                orders=[p.address.partition(".")[0]],
            )
        book = write_holes(take_out(book, left), left, names, ctx.numbers.new)
    return book


async def _written_again(
    ctx: BookContext, ev: Evidence, book: ResearchBook, problems: list[Problem]
) -> ResearchBook:
    wrong: dict[str, list[str]] = {}
    for p in (p for p in problems if p.rule not in parts.NOT_BY_WRITING):
        wrong.setdefault(p.address.partition(".")[0], []).append(f"{p.address}: {p.note}")
    sheets: dict[str, Sheet] = {
        s.id: s for place in PLACES.values() for s in getattr(book, place) if s.id in wrong
    }
    if not sheets or not ctx.ask.has_model:
        return book
    made = await write_again(ctx, ev, sheets, wrong=wrong)
    for i, sheet in made.items():
        notes = [p.note for p in problems if p.rule == RULE and p.address == i]
        made[i] = still_open(sheet, sheets[i], notes)
    return book.model_copy(
        update={
            place: [made.get(s.id, s) for s in getattr(book, place)] for place in PLACES.values()
        }
    )
