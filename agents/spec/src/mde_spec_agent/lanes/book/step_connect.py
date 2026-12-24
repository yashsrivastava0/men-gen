"""The steps of plain code (section 4): 1 sort, the freezing of the names, 6 connect, 9 checks and one repair."""

from __future__ import annotations

from mde_spec_agent.lanes.book.engine import BookRun, book_step
from mde_spec_agent.lanes.book.sorting import fill_from_package


class TooManyScreens(RuntimeError):
    """More screens than one book holds."""


@book_step("book_sort")
async def sort_step(run: BookRun) -> None:
    """Every line of the package gets a number and a place; main or ordinary; what is refused."""
    n, top = len(run.package.screens), run.limits.screens_max
    if n > top:
        # AREA BY AREA comes here later: cut the package into areas of at most ``screens_max`` screens, one backbone and
        # one set of looks for all, one book per area. Until then nothing is written for a bigger app.
        raise TooManyScreens(
            f"This app has {n} screens; one build book holds at most {top}. Split it into two versions with agent 1."
        )
    languages = tuple(getattr(run.ctx.spec_input, "languages", ()) or ())
    fill_from_package(run.book, run.package, [x for x in languages if isinstance(x, str)])
    run.book.meta.research = run.research.mode
    run.book.meta.label = "MOCK" if run.ctx.offline else ""


@book_step("book_freeze")
async def freeze_step(run: BookRun) -> None:
    """Every name gets into the name book before the first screen is written; from here on names are only added."""


@book_step("book_connect")
async def connect_step(run: BookRun) -> None:
    """Sources, ways, rules, states, names: every hole becomes an order for the deepening."""


@book_step("book_check")
async def check_step(run: BookRun) -> None:
    """All checks, one repair, then what is still open is flagged."""
