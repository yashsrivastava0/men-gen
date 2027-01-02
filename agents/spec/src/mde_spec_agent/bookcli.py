"""``python -m mde_spec_agent book show|why|trace <run>``: read a build book from a terminal. The API gives the same
texts (``views/why``, ``views/trace``). ``book take-back <run>`` takes back a change that ended without a new book.
``book verify <run>`` runs agent 4 alone on a copy of a finished book. ``book mend <run>`` puts right on a copy, by code
alone and free of charge, what the builder refuses in a finished book.

``<run>`` is a run id, a run folder, a book folder or a ``records.json``."""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

from mde_spec_agent import service_book
from mde_spec_agent.config import data_dir
from mde_spec_agent.lanes.book.engine import FOLDER
from mde_spec_agent.lanes.book.research_in import ResearchIn
from mde_spec_agent.lanes.book.why import find, text_of, tree, why
from mde_spec_core.book import RECORDS_FILE, Book, load
from mde_spec_core.book.trace import read_trace


class NoBook(ValueError):
    pass


def folder_of(run: str) -> Path:
    """The folder that holds ``trace.jsonl`` and ``book/``."""
    for path in (Path(run), data_dir() / "runs" / run):
        if path.is_file():
            path = path.parent
        if path.name == FOLDER and (path / RECORDS_FILE).is_file():
            return path.parent
        if path.is_dir():
            return path
    raise NoBook(f"{run}: no such run or folder")


def read_book(folder: Path) -> Book:
    path = folder / FOLDER / RECORDS_FILE
    if not path.is_file():
        raise NoBook(f"{folder} holds no build book")
    return load(path)


def _research(folder: Path) -> ResearchIn:
    path = folder / "run.json"
    rec = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    return ResearchIn.load(rec.get("research_path"))


def summary(book: Book) -> str:
    m = book.meta
    main = sum(b.main for b in book.briefs)
    rows = [
        f"{m.name} ({', '.join(m.languages)}), research: {m.research}{', ' + m.label if m.label else ''}",
        f"{len(book.briefs)} screens ({main} main), {len(book.paths)} paths, {len(book.rules)} rules",
        f"{len(book.works)} sheets, {sum(len(x.layouts) for x in book.screen_looks)} layouts, {len(book.looks)} looks",
        f"{len(book.things)} things, {len(book.routes)} routes, {len(book.operations)} server calls, {len(book.names)} names",
        f"{len(book.decisions)} decisions, {len(book.open_points)} open points, {len(book.offers)} offers",
        f"{len(book.flags)} flagged",
    ]
    return "\n".join([*rows, *(f"  {f.id} {f.where}: {f.text}" for f in book.flags)])


def show(folder: Path, wanted: str) -> str:
    """The summary; with a number the printed file of it, or the record as JSON."""
    book = read_book(folder)
    if not wanted:
        return summary(book)
    printed = [p for p in sorted((folder / FOLDER).rglob("*.md")) if p.stem == wanted]
    if printed:
        return "\n\n".join(p.read_text(encoding="utf-8").rstrip() for p in printed)
    found = find(book, wanted)
    if not found:
        return f"{wanted}: not in this book"
    if len(found) > 1:
        return "\n".join(f"{k}: {text_of(v)}" for k, v in found)
    return json.dumps(found[0][1].model_dump(mode="json"), ensure_ascii=False, indent=1)


def trace_text(folder: Path) -> str:
    lines = read_trace(folder)
    return tree(lines) if lines else "this run has no trace"


def why_text(folder: Path, number: str, book: Book | None = None) -> str:
    book = book or read_book(folder)
    return why(book, number, trace=read_trace(folder), research=_research(folder))


def take_back(folder: Path) -> str:
    from mde_spec_agent.service import SpecService, SpecServiceError

    if folder.parent.name != "runs" or not (folder / "run.json").is_file():
        raise NoBook(f"{folder} is no run of the app")
    try:
        service = SpecService(data=folder.parents[1])
        snap = asyncio.run(service_book.take_back(service, folder.name))
    except SpecServiceError as exc:
        raise NoBook(f"{exc.message} {exc.fix}".rstrip()) from exc
    return f"The change is taken back. The earlier book waits for your yes: {snap['content_hash']}"


def verify(folder: Path, *, offline: bool) -> str:
    from mde_spec_agent.service import SpecServiceError, build_service
    from mde_spec_agent.verify_run import NotFinished, verify_copy

    if folder.parent.name != "runs" or not (folder / "run.json").is_file():
        raise NoBook(f"{folder} is no run of the app")
    try:
        service = build_service(data=folder.parents[1])
        got = asyncio.run(verify_copy(service, folder.name, offline=offline))
    except NotFinished as exc:
        raise NoBook(str(exc)) from exc
    except SpecServiceError as exc:
        raise NoBook(f"{exc.message} {exc.fix}".rstrip()) from exc
    head = [
        f"run {got['run_id']} ({got['status']}{', ' + got['partial_reason'] if got['partial_reason'] else ''}), "
        f"USD {got['cost_micros'] / 1_000_000:.4f}",
        got["run_dir"],
    ]
    if not got["same_prompts"]:
        head.append(
            "The source was written with other prompts: the checks after Verify may have written more."
        )
    return "\n".join([*head, *got["said"]])


def mend(folder: Path, *, yes: bool) -> str:
    from mde_spec_agent.service import SpecServiceError, build_service
    from mde_spec_agent.verify_run import NotFinished, mend_copy

    if folder.parent.name != "runs" or not (folder / "run.json").is_file():
        raise NoBook(f"{folder} is no run of the app")
    try:
        service = build_service(data=folder.parents[1])
        got = asyncio.run(mend_copy(service, folder.name, test_yes=yes))
    except NotFinished as exc:
        raise NoBook(str(exc)) from exc
    except SpecServiceError as exc:
        raise NoBook(f"{exc.message} {exc.fix}".rstrip()) from exc
    said = [f"mended: {where}: {what}" for where, what in got["done"]]
    said += [f"still open, the builder refuses it: {x}" for x in got["left"]]
    head = f"run {got['run_id']} ({got['status']}{', ' + got['reason'] if got['reason'] else ''})"
    return "\n".join([head, f"{got['run_dir']}/{FOLDER}", *(said or ["nothing to mend"])])


def _run(args: argparse.Namespace) -> int:
    try:
        folder = folder_of(args.run)
        if args.book_command == "trace":
            text = trace_text(folder)
        elif args.book_command == "why":
            text = why_text(folder, " ".join(args.number))
        elif args.book_command == "take-back":
            text = take_back(folder.resolve())
        elif args.book_command == "verify":
            text = verify(folder.resolve(), offline=args.offline)
        elif args.book_command == "mend":
            text = mend(folder.resolve(), yes=args.yes)
        else:
            text = show(folder, args.number or "")
    except NoBook as exc:
        sys.stderr.write(f"{exc}\n")
        return 2
    sys.stdout.write(text + "\n")
    return 0


def add_parser(sub: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:  # pyright: ignore[reportPrivateUsage]
    book = sub.add_parser("book", help="a build book: show, why, trace, take-back, verify, mend")
    bsub = book.add_subparsers(dest="book_command", required=True)
    s = bsub.add_parser("show", help="the book in short, or one sheet or record")
    s.add_argument("run")
    s.add_argument("number", nargs="?", help="SCR-003, RUL-005, SCR-003.send_order ...")
    w = bsub.add_parser("why", help="where a line comes from")
    w.add_argument("run")
    w.add_argument("number", nargs="+", help="a number, or some words of the line")
    t = bsub.add_parser("trace", help="the run as a tree, with times, tokens and cost")
    t.add_argument("run")
    b = bsub.add_parser("take-back", help="the book from before a change that did not finish")
    b.add_argument("run")
    v = bsub.add_parser("verify", help="agent 4 alone, on a copy of a finished book")
    v.add_argument("run")
    v.add_argument("--offline", action="store_true", help="no model call: deterministic stand-ins")
    m = bsub.add_parser(
        "mend", help="a copy the builder can read, made by code alone: no model call"
    )
    m.add_argument("run")
    m.add_argument("--yes", action="store_true", help="approve the copy too, as a test approval")
    for p in (s, w, t, b, v, m):
        p.set_defaults(func=_run)
