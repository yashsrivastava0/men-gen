"""Put a book run together: read the export, open the run folder, wire the ports and the model calls, write the book.

The caller decides what is real: ``ports`` (the real web, or a made-up one in a test) and ``runner`` (live, mock, answers from
files, or none for a run that only searches). A folder that already holds the same run goes on where it stopped, with the day
it was started on.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from mde_core.clock import Clock, SystemClock
from mde_core.errors import BudgetExceeded
from mde_core.hashing import hash_json
from mde_research_agent.book.ask import Asker
from mde_research_agent.book.context import BookContext, BookPorts
from mde_research_agent.book.director import run_book
from mde_research_agent.book.limits import limits_for
from mde_research_agent.book.orders import read_work
from mde_research_agent.book.part import ONLY, part_of
from mde_research_agent.book.printer import print_book
from mde_research_agent.book.run_folder import OLD_BOOK, OLD_ORDERS, RunFolder
from mde_research_agent.book.tracing import Trace
from mde_research_agent.calls.base import CallRunner
from mde_research_agent.core.privacy import build_private_terms, find_private
from mde_research_agent.domain.book import ResearchBook, RunLabel

BOOK_JSON = "research_book.json"
BOOK_MD = "research_book.md"
NO_MONEY = "the budget for model calls is used up"


class NoPackage(ValueError):
    """The export carries no package: there is nothing to make a book from (the older engine serves it)."""


class OtherRun(ValueError):
    """The folder belongs to a run with other input."""


class RunAbout(BaseModel):
    """``run.json``: what must be the same for a run to go on in its folder."""

    run_id: str
    label: RunLabel
    today: date
    package_hash: str
    search_only: bool = False


@dataclass
class BookRun:
    ctx: BookContext
    about: RunAbout


def has_package(export: Mapping[str, Any]) -> bool:
    return bool(_brief(export).get("package"))


def _brief(export: Mapping[str, Any]) -> Mapping[str, Any]:
    brief = export.get("brief", export)
    return brief if isinstance(brief, Mapping) else {}


def open_run(
    export: Mapping[str, Any],
    *,
    folder: Path | str,
    run_id: str,
    ports: BookPorts,
    runner: CallRunner | None,
    label: RunLabel,
    today: date | None = None,
    clock: Clock | None = None,
    search_only: bool = False,
    only: Collection[str] = (),
) -> BookRun:
    """``only``: the numbers of some features, paths and screens; then only this part of the package is researched.
    Everything a run needs. Raises ``NoPackage`` or ``OtherRun``; reads and writes only inside ``folder``."""
    brief = _brief(export)
    package = brief.get("package")
    if not package:
        raise NoPackage("this export has no package; the research book is made from one")
    the_clock = clock or SystemClock()
    if only:
        brief, work = part_of(brief, only)
        package = brief["package"]
    else:
        work = read_work(brief)
    limits, note = limits_for(work.app.size)
    files = RunFolder(folder)
    digest = hash_json(package)
    before = files.read_json("run.json")
    about = (
        RunAbout.model_validate(before)
        if before
        else RunAbout(
            run_id=run_id,
            label=label,
            today=today or the_clock.now().date(),
            package_hash=digest,
            search_only=search_only,
        )
    )
    if (about.package_hash, about.label, about.search_only) != (digest, label, search_only):
        raise OtherRun(f"{files.root} holds another run (other package or other kind of run)")
    files.write_json(about, "run.json")
    trace = Trace(files, clock=the_clock)
    # The app's own name and whatever the person wrote about people and places never goes into a search.
    terms = build_private_terms(brief, own_brand=[work.app.name] if work.app.name else [])
    ctx = BookContext(
        work=work,
        limits=limits,
        ports=ports,
        ask=Asker(None if search_only else runner, files, trace, side_by_side=limits.side_by_side),
        folder=files,
        trace=trace,
        today=about.today,
        label=label,
        private=lambda query: bool(find_private(query, terms)),
        notes=[
            *([note] if note else []),
            *(
                [ONLY.format(ids=", ".join(o.id for o in work.of("feature", "path", "screen")))]
                if only
                else []
            ),
        ],
    )
    return BookRun(ctx=ctx, about=about)


def take_previous(run: BookRun, older: Path) -> None:
    """Make this run an update of the finished run in ``older``: its book and its work list are copied into the folder, so
    a restart needs nothing but the folder. Only what changed in the package is then researched again."""
    folder, old = run.ctx.folder, RunFolder(older)
    if folder.read_json(OLD_BOOK) is not None:
        return
    book = load_book(older)
    if orders := old.read_json("steps", "01-orders.json"):
        folder.write_json(orders, OLD_ORDERS)
    folder.write_json(book, OLD_BOOK)


async def make_book(run: BookRun, *, previous: ResearchBook | None = None) -> ResearchBook:
    """Run it to the end and write ``research_book.json`` and ``research_book.md`` into the folder."""
    if previous is None and (raw := run.ctx.folder.read_json(OLD_BOOK)):
        previous = ResearchBook.model_validate(raw)
    book = await run_book(run.ctx, search_only=run.about.search_only, previous=previous)
    save_book(run.ctx.folder, book)
    return book


async def finish_book(run: BookRun) -> ResearchBook:
    """``make_book``, and when the money for model calls runs out on the way, a partial book from what is there. The steps made
    without a model are not saved as finished: the same folder goes on with them when there is money again."""
    try:
        return await make_book(run)
    except BudgetExceeded:
        run.ctx.ask.stop(NO_MONEY)
        return await make_book(run)


def save_book(folder: RunFolder, book: ResearchBook) -> tuple[Path, Path]:
    return (
        folder.write_json(book, BOOK_JSON),
        folder.write_text(print_book(book), BOOK_MD),
    )


def load_book(path: Path) -> ResearchBook:
    """A book from its file or from the folder of its run."""
    file = path / BOOK_JSON if path.is_dir() else path
    return ResearchBook.model_validate_json(file.read_text(encoding="utf-8"))
