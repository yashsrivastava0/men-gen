"""The research book from the command line.

``python -m mde_research_agent.book run --package <export.json> [--search-only] [--out DIR]``  make a book, or go on with one
``python -m mde_research_agent.book trace <run folder>``                    the run as a tree: times, counts, waste
``python -m mde_research_agent.book why <run folder> <address>``            from a line of the book back to its order
``python -m mde_research_agent.book print <run folder>``                    print ``research_book.md`` again

``run`` uses the model mode of the environment (``LLM_MODE``: mock or live) and the real web. ``--search-only`` asks no model:
it searches and reads for real and makes a book without sheets. The same ``--out`` folder goes on where a run stopped.
``--previous <run folder>`` brings the book of an older run up to date: only what changed in the package runs again.
``--pages N`` and ``--searches N`` lower the limits of the app's size for a cheaper, thinner book; they never raise them.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Collection, Mapping
from pathlib import Path
from typing import Any

from mde_core.clock import SystemClock
from mde_core.errors import BudgetExceeded
from mde_core.settings import load_settings
from mde_research_agent.book.compose import (
    BOOK_MD,
    NoPackage,
    OtherRun,
    finish_book,
    load_book,
    open_run,
    save_book,
    take_previous,
)
from mde_research_agent.book.ports import real_ports
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.calls.base import CallRunner
from mde_research_agent.config import BOOK_TIMEOUTS, data_dir, load_research_settings
from mde_research_agent.domain.book import ResearchBook, RunLabel
from mde_research_agent.domain.book_work import BookLimits
from mde_research_agent.ids import UlidIds


def run_number(folder: RunFolder, new: str) -> str:
    """The number of the run in this folder. A run that goes on keeps its number: it is also the scope of its budget, so one
    limit holds for all its starts together."""
    return str((folder.read_json("run.json") or {}).get("run_id") or new)


def cheaper(limits: BookLimits, *, pages: int, searches: int) -> BookLimits:
    """The limits of the app's size, lowered. 0 leaves a limit as it is, and nothing here can raise one."""
    return limits.model_copy(
        update={
            "pages": min(pages or limits.pages, limits.pages),
            "searches": min(searches or limits.searches, limits.searches),
        }
    )


async def run(
    export: Mapping[str, Any],
    out: Path | None,
    *,
    search_only: bool = False,
    previous: Path | None = None,
    pages: int = 0,
    searches: int = 0,
    only: Collection[str] = (),
) -> tuple[ResearchBook, Path]:
    from mde_research_agent.compose import build_gateway

    cfg, core, clock, ids = load_research_settings(), load_settings(), SystemClock(), UlidIds()
    run_id = ids.new("rrn")
    folder = out or data_dir(cfg) / "runs" / run_id
    run_id = run_number(RunFolder(folder), run_id)
    ports, closers = real_ports(cfg)
    label: RunLabel = (
        "search-only" if search_only else "live" if core.llm_mode == "live" else "mock"
    )
    runner = (
        None
        if search_only
        else CallRunner(
            build_gateway(core, cfg, clock, for_book=True),
            run_id=run_id,
            ids=ids,
            clock=clock,
            attempt_s=BOOK_TIMEOUTS,
        )
    )
    try:
        opened = open_run(
            export,
            folder=folder,
            run_id=run_id,
            ports=ports,
            runner=runner,
            label=label,
            clock=clock,
            search_only=search_only,
            only=only,
        )
        opened.ctx.limits = cheaper(opened.ctx.limits, pages=pages, searches=searches)
        if previous is not None:
            take_previous(opened, previous)
        return await finish_book(opened), folder
    finally:
        for close in closers:
            await close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="mde_research_agent.book", description="The research book"
    )
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("run", help="make a book from agent 1's package, or go on with one")
    p.add_argument("--package", required=True, type=Path, help="agent 1's export (JSON)")
    p.add_argument("--out", type=Path, default=None, help="the run folder")
    p.add_argument("--search-only", action="store_true", help="search and read for real, no model")
    p.add_argument(
        "--previous",
        type=Path,
        default=None,
        help="the folder of an older run of this app: only what changed in the package is researched again",
    )
    p.add_argument("--pages", type=int, default=0, help="read fewer pages: a cheaper, thinner book")
    p.add_argument("--searches", type=int, default=0, help="search less often")
    p.add_argument(
        "--only",
        default="",
        help="only these features, paths and screens, as F01,P02,S03: a cheap book for a part of the app",
    )
    p = sub.add_parser("trace", help="the run as a tree")
    p.add_argument("run", type=Path)
    p = sub.add_parser("why", help="where a line of the book comes from")
    p.add_argument("run", type=Path)
    p.add_argument("address", help="an address such as S03.states.2, or a number such as K014")
    p = sub.add_parser("print", help="print the book again from its JSON")
    p.add_argument("run", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.command == "run":
            export = json.loads(args.package.read_text(encoding="utf-8"))
            book, folder = asyncio.run(
                run(
                    export,
                    args.out,
                    search_only=args.search_only,
                    previous=args.previous,
                    pages=args.pages,
                    searches=args.searches,
                    only=[x.strip() for x in args.only.split(",") if x.strip()],
                )
            )
            c = book.about.counts
            sys.stdout.write(
                f"{book.about.status} ({book.about.label}): {len(book.finds)} finds from {len(book.sources)} pages, "
                f"{c.searches} searches, {c.model_calls} model calls\n{folder / BOOK_MD}\n"
            )
        elif args.command == "print":
            _, path = save_book(RunFolder(args.run), load_book(args.run))
            sys.stdout.write(f"{path}\n")
        else:
            from mde_research_agent.book import trail

            text = (
                trail.tree(args.run)
                if args.command == "trace"
                else trail.why(args.run, args.address)
            )
            sys.stdout.write(text.rstrip() + "\n")
    except BudgetExceeded as exc:
        sys.stderr.write(f"stopped by the budget: {exc}. The same command goes on from here.\n")
        return 3
    except (NoPackage, OtherRun, OSError, KeyError, ValueError) as exc:
        sys.stderr.write(f"{exc.args[0] if exc.args else exc}\n")
        return 2
    return 0
