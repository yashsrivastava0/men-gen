"""The steps of plain code (section 4): 1 sort, the freezing of the names, 6 connect, 9 checks and one repair."""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable, Mapping
from typing import Any

from mde_spec_agent.lanes.book import (
    step_backbone,
    step_looks,
    step_screens,
    step_side,
)
from mde_spec_agent.lanes.book.connecting import connect, gaps
from mde_spec_agent.lanes.book.engine import BookRun, book_step
from mde_spec_agent.lanes.book.sorting import apply_changes, check_size, fill_from_package
from mde_spec_core.book import CheckInput, Finding
from mde_spec_core.book.checks import numbers, run_checks
from mde_spec_core.book.names import collect, doubles

CHECKS_FILE = "book-checks.json"
Repair = Callable[[BookRun, list[Finding]], Awaitable[None]]


@book_step("book_sort")
async def sort_step(run: BookRun) -> None:
    """Every line of the package gets a number and a place; main or ordinary; what is refused."""
    check_size(len(run.package.screens))
    languages = tuple(getattr(run.ctx.spec_input, "languages", ()) or ())
    fill_from_package(run.book, run.package, [x for x in languages if isinstance(x, str)])
    apply_changes(run.book, run.previous, run.changes)
    run.book.meta.research = run.research.mode
    run.book.meta.label = "MOCK" if run.ctx.offline else ""


@book_step("book_freeze")
async def freeze_step(run: BookRun) -> None:
    """Every name gets into the name book before the first screen is written; from here on names are only added."""
    run.book.names = collect(run.book)
    for twice in doubles(run.book.names):
        run.flag("names", twice, f"The name {twice} stands for two things.")
    run.note("names", f"{len(run.book.names)} names frozen")


@book_step("book_connect")
async def connect_step(run: BookRun) -> None:
    """Sources, ways, rules, states, names: every hole becomes an order for the deepening."""
    connect(run.book)
    for screen, found in gaps(run).items():
        for f in found:
            run.note("gap", f"check {f.check}: {f.where}", [screen])


def repairs() -> dict[str, Repair]:
    """Which function writes a part again: ``{call: repair}``, from the steps that own the calls."""
    out: dict[str, Repair] = {}
    for module in (step_backbone, step_looks, step_screens, step_side):
        out.update(module.REPAIRS)
    return out


def checked(
    run: BookRun, files: Mapping[str, str] | None = None, plan: Mapping[str, Any] | None = None
) -> list[Finding]:
    """All checks, as they stand now. With ``files`` and ``plan`` also those that read the printed book. The numbers and
    the findings go into ``book-checks.json`` beside the book."""
    found = run_checks(
        CheckInput(
            book=run.book,
            limits=run.limits,
            files=files or {},
            plan=plan or {},
            memory=step_looks.memory_of(run),
        )
    )
    data = {"numbers": numbers(found), "findings": [f.model_dump(mode="json") for f in found]}
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    run.ctx.store.write_text(run.ctx.run_id, CHECKS_FILE, text)
    return found


@book_step("book_check")
async def check_step(run: BookRun) -> None:
    """All checks, one repair, then what is still open is flagged: a flagged hole is honest, a hidden one is a bug."""
    connect(run.book)
    by_call: dict[str, list[Finding]] = {}
    for f in checked(run):
        call = f.order.partition(":")[0]
        if f.severity == "hole" and call:
            by_call.setdefault(call, []).append(f)
    can = repairs()
    for call in sorted(by_call):
        wheres = sorted({f.order.partition(":")[2] for f in by_call[call]})
        said = f"{len(by_call[call])} findings"
        run.trace.line("repair", call, parent=f"step:{run.step}", orders=wheres, came_out=said)
        if call in can:
            await can[call](run, by_call[call])
    connect(run.book)
    for f in checked(run):
        if f.severity == "hole":
            run.flag(f"B-{f.check:02d}", f.where, f.what, f.order)
