"""The command line of the research book: ``python -m mde_research_agent.book <command>``.

``run``    a book from an export with a package (``--search-only``: real searches and pages, no model; ``--mock``: no model
           and no network; ``LLM_MODE=live``: a live run). Give the same ``--out`` again to go on after a stop.
``trace``  what a run did, step by step
``why``    the way back from a line or a number of the book to its search
``print``  write ``research_book.md`` again from the JSON
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Sequence
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

from mde_core.clock import SystemClock
from mde_core.settings import load_settings
from mde_research_agent.book.director import BookOutcome, run_book
from mde_research_agent.book.estimate import (
    Actual,
    actual,
    cost_said,
    estimate,
    money_left,
    read_cost,
    said,
    too_dear,
    write_cost,
)
from mde_research_agent.book.printer import print_book
from mde_research_agent.book.setup import open_book_run, read_book_input
from mde_research_agent.book.steps import NAMES, StepStore
from mde_research_agent.book.trace import read_trace
from mde_research_agent.book.why import show_trace, why
from mde_research_agent.config import data_dir, load_research_settings
from mde_research_agent.domain.book import BOOK_FILE, BOOK_PRINT, Book

NO_MODEL = (
    "No model answers: LLM_MODE is not live. Use --search-only for real searches without a model, --mock for a run without "
    "network, or set LLM_MODE=live and the key of the model's vendor."
)


def say(text: object) -> None:
    sys.stdout.write(f"{text}\n")


def _run_folder(text: str) -> Path:
    """A folder, or the id of a run in the data folder."""
    path = Path(text)
    if path.is_dir():
        return path
    inside = data_dir(load_research_settings()) / "runs" / text
    if inside.is_dir():
        return inside
    raise SystemExit(f"no run folder: {text}")


def pairs(items: Sequence[str]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for item in items:
        key, _, value = item.partition("=")
        out[key.strip()] = float(value) if "." in value else int(value)
    return out


def write_book(folder: Path, book: Book) -> None:
    """The JSON and its print, side by side."""
    data = json.dumps(book.to_json_dict(), ensure_ascii=False, indent=1) + "\n"
    (folder / BOOK_FILE).write_text(data, encoding="utf-8")
    (folder / BOOK_PRINT).write_text(print_book(book).text, encoding="utf-8")


def read_book(folder: Path) -> Book:
    return Book.model_validate_json((folder / BOOK_FILE).read_text(encoding="utf-8"))


async def _run(args: argparse.Namespace) -> int:
    from mde_research_agent.compose import LiveNotReady, build_book_ports, build_gateway
    from mde_research_agent.devtools import book_ports_offline

    given = read_book_input(json.loads(args.export.read_text(encoding="utf-8")))
    if given is None:
        say(
            "This export has no package: the older engine takes it (python -m mde_research_agent.run)."
        )
        return 2
    core = (load_settings(llm_mode="mock") if args.mock else load_settings()).for_agent("research")
    if not args.mock and not args.search_only and core.llm_mode != "live":
        say(NO_MODEL)
        return 2
    folder: Path = args.out
    if args.redo_from:
        gone = StepStore(folder).forget_from(args.redo_from)
        say(f"forgotten: {', '.join(gone) or 'nothing'}")
    settings, clock = load_research_settings(), SystemClock()
    try:
        ports = book_ports_offline() if args.mock else build_book_ports(settings, clock=clock)
    except LiveNotReady as exc:
        say(f"No search key: set {', '.join(exc.missing)}. Nothing was researched.")
        return 2
    gateway = (
        None
        if args.search_only
        else build_gateway(core, settings, clock, offline=args.mock, for_book=True)
    )
    label = "SEARCH-ONLY" if args.search_only else "MOCK" if args.mock else ""
    try:
        ctx = open_book_run(
            given,
            run_id=args.run_id or folder.name,
            folder=folder,
            ports=ports,
            gateway=gateway,
            label=label,
            as_of=args.as_of,
            limits=pairs(args.set),
            only=[x.strip() for x in args.only.split(",") if x.strip()],
            earlier=args.from_run,
        )
        expected = estimate(ctx, core)
        spent = {"ledger": core.llm_budget_ledger, "run_id": args.run_id or folder.name}
        routes = sorted({core.model_for_route(r) for r in ("fast", "standard", "deep")})
        say(said(expected, ", ".join(routes)))
        if not args.mock and not args.search_only:
            paid = actual(folder, **spent).model_usd
            left = money_left(core, settings.research_live_budget_usd - Decimal(str(paid)))
            if why_not := too_dear(expected, left, already=paid):
                say(why_not)
                return 2
        try:
            out = await run_book(ctx, until=args.until)
        finally:
            write_cost(folder, expected, **spent)
    finally:
        await ports.aclose()
    if out.book is not None:
        write_book(folder, out.book)
    say(report(folder, out))
    return 0 if out.waiting == 0 else 3


def report(folder: Path, out: BookOutcome) -> str:
    """The counts of a run, from its trace."""
    lines = read_trace(folder)

    def n(kind: str) -> int:
        return sum(1 for x in lines if x.kind == kind and not x.cached and not x.error)

    rows = [
        f"folder: {folder}",
        f"searches: {n('search')}   pages: {n('page')}   pictures: {n('picture')}   model calls: {n('call')}",
        f"spent on search: USD {sum(x.cost_micros for x in lines if x.kind == 'search') / 1_000_000:.3f}",
        cost_said(
            Actual(**cost["actual"]) if (cost := read_cost(folder)) else actual(folder),
            cost.get("expected"),
        ),
    ]
    if out.waiting:
        rows.append(
            f"waiting: {out.waiting} calls have no answer yet; run the same command again when they are there"
        )
    if out.reason:
        rows.append(f"stopped: {out.reason}")
    if out.book is not None:
        rows.append(f"book: {folder / BOOK_FILE} ({out.book.status})")
    return "\n".join([*rows, *out.notes])


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="python -m mde_research_agent.book", description=(__doc__ or "").split("\n")[0]
    )
    sub = p.add_subparsers(dest="command", required=True)
    run = sub.add_parser("run", help="write a book from an export with a package")
    run.add_argument("--export", required=True, type=Path)
    run.add_argument(
        "--out", required=True, type=Path, help="the run folder; the same one again goes on"
    )
    kind = run.add_mutually_exclusive_group()
    kind.add_argument(
        "--search-only", action="store_true", help="real searches and pages, no model call"
    )
    kind.add_argument("--mock", action="store_true", help="mock model, no network")
    run.add_argument("--only", default="", help="write only these orders: F02,P01,S03,look")
    run.add_argument(
        "--set",
        action="append",
        default=[],
        metavar="LIMIT=NUMBER",
        help="change one limit: pages=80",
    )
    run.add_argument("--until", default="", choices=["", *NAMES], help="stop after this step")
    run.add_argument(
        "--redo-from",
        default="",
        choices=["", *NAMES],
        help="forget this step and the ones after it",
    )
    run.add_argument(
        "--from-run",
        type=Path,
        default=None,
        help="an earlier run: unchanged orders keep their sheets",
    )
    run.add_argument("--as-of", type=date.fromisoformat, default=None)
    run.add_argument("--run-id", default="")
    for name, text in (
        ("trace", "show what a run did"),
        ("print", "write the .md again from the JSON"),
    ):
        sub.add_parser(name, help=text).add_argument("run")
    w = sub.add_parser("why", help="the way back from a line or number of the book")
    w.add_argument("run")
    w.add_argument(
        "what",
        help="a number (K12, S02), an address (S02 states[1]), a line number of the .md, or some words",
    )
    return p


def main(argv: Sequence[str] | None = None) -> int:
    args = parser().parse_args(argv)
    if args.command == "run":
        return asyncio.run(_run(args))
    folder = _run_folder(args.run)
    if args.command == "trace":
        say(show_trace(folder))
    elif args.command == "why":
        say(why(folder, args.what))
    else:
        write_book(folder, read_book(folder))
        say(folder / BOOK_PRINT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
