"""The steps of plain code (section 4): 1 sort, the freezing of the names, 6 connect, 9 checks and one repair."""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable, Mapping, Sequence
from typing import Any

from mde_spec_agent.lanes.book import (
    side_page,
    side_words,
    step_backbone,
    step_looks,
    step_screens,
    step_side,
)
from mde_spec_agent.lanes.book.connecting import connect, gaps
from mde_spec_agent.lanes.book.engine import FROZEN, BookRun, book_step
from mde_spec_agent.lanes.book.screen_keep import Keep, names_given_later
from mde_spec_agent.lanes.book.screen_write import LAST
from mde_spec_agent.lanes.book.sorting import apply_changes, check_size, fill_from_package
from mde_spec_core.book import CheckInput, Finding, dumps
from mde_spec_core.book.builder import fit_for_builder
from mde_spec_core.book.builder_calls import mend_last
from mde_spec_core.book.builder_names import rename_reserved
from mde_spec_core.book.builder_refs import mend_names
from mde_spec_core.book.checks import numbers, run_checks
from mde_spec_core.book.checks_intake import intake_problems
from mde_spec_core.book.names import collect, doubles

CHECKS_FILE = "book-checks.json"
# what others rest on is mended first: a sheet written before its name book would be written against the old one
ORDER = ("loosen", "settle", "things", "ways", "operations", "character", "look", "patterns", "screen_works", "screen_layouts")  # fmt: skip
Repair = Callable[[BookRun, list[Finding]], Awaitable[None]]


@book_step("book_sort")
async def sort_step(run: BookRun) -> None:
    """Every line of the package gets a number and a place; main or ordinary; what is refused."""
    check_size(len(run.package.screens))
    fill_from_package(run.book, run.package)
    apply_changes(run.book, run.final, run.changes)
    run.book.meta.research_sheets = run.research.digests([x.record for x in run.book.lines])
    run.book.meta.research = run.research.mode
    run.book.meta.label = run.ctx.label or ("MOCK" if run.ctx.offline else "")


@book_step("book_freeze")
async def freeze_step(run: BookRun) -> None:
    """Patterns and components, then every name gets into the name book before the first screen is written; from here on
    names are only added."""
    await step_looks.patterns_of_the_app(run)
    for old, new in rename_reserved(run.book).items():
        run.note("names", f"{old} is now {new}: the old name is a word of the programming language")
    run.book.names = collect(run.book)
    for twice in doubles(run.book.names):
        run.flag("names", twice, f"The name {twice} stands for two things.")
    run.note("names", f"{len(run.book.names)} names frozen")
    run.ctx.store.write_text(run.ctx.run_id, FROZEN, dumps(run.book))
    names_given_later(run)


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
    holes = sum(1 for f in found if f.severity == "hole")
    run.ctx.emit("validators.done", step=run.step or None, gate="the book", blockers=holes, warnings=len(found) - holes)  # fmt: skip
    return found


@book_step("book_check")
async def check_step(run: BookRun) -> None:
    """All checks, one repair, then what is still open is flagged: a flagged hole is honest, a hidden one is a bug."""
    connect(run.book)
    _fit(run)
    told = step_screens.told_by_others(run)
    stood = step_screens.in_name_book(run, told)
    await repair(run, [*checked(run), *told])
    step_screens.mended_names(run, stood)
    if run.book.words:  # a repaired sheet says other sentences than the ones that were worded
        await side_words.write(run, round=2)
    connect(run.book)
    _fit(run)  # a repaired part is written for the builder again
    await _what_the_builder_refuses(run)
    # what the writers left open and the builder would stop at: nobody is asked about it again
    for where, what in [*mend_last(run.book), *mend_names(run.book)]:
        run.flag("mended", where, what)
    connect(run.book)
    flag_holes(run, checked(run))


def _fit(run: BookRun) -> None:
    for where, what in fit_for_builder(run.book):
        run.flag("mended", where, what)


async def _what_the_builder_refuses(run: BookRun) -> None:
    """A repaired sheet may bring a new name that leads nowhere, and the builder refuses the whole book for one of them.
    So the sheets this is about, and no others, are mended one last time."""
    left = [f for f in intake_problems(run.book) if f.order.startswith("screen_works:")]
    if not left:
        return
    await step_screens.repair_works(run, left, round=LAST)
    if run.book.words:
        await side_words.write(run, round=3)
    connect(run.book)
    _fit(run)


async def repair(run: BookRun, findings: Sequence[Finding]) -> None:
    """Every hole goes back once to the call that wrote it. One that the earlier book had already said, after its own
    repair, and that a change did not touch, is said again and not paid for again."""
    by_call: dict[str, list[Finding]] = {}
    tried = Keep(run).tried()
    for f in findings:
        if (f"B-{f.check:02d}", f.where, f.what) in tried and f.where.partition(".")[
            0
        ] not in run.touched:
            continue
        call = f.order.partition(":")[0]
        if f.severity == "hole" and call:
            by_call.setdefault(call, []).append(f)
    can = repairs()
    for call in sorted(by_call, key=lambda c: (ORDER.index(c) if c in ORDER else len(ORDER), c)):
        wheres = sorted({f.order.partition(":")[2] for f in by_call[call]})
        said = f"{len(by_call[call])} findings"
        run.trace.line("repair", call, parent=f"step:{run.step}", orders=wheres, came_out=said)
        if call in can:
            await can[call](run, by_call[call])


def flag_holes(run: BookRun, findings: Sequence[Finding]) -> int:
    """What is still open is said in the book. How many were not said yet."""
    before = len(run.book.flags)
    for f in findings:
        if f.severity == "hole":
            run.flag(f"B-{f.check:02d}", f.where, f.what, f.order)
    return len(run.book.flags) - before


@book_step("book_page")
async def page_step(run: BookRun) -> None:
    """What the user reads before the second yes, and the offers. Checked like the rest, with one repair."""
    await side_page.write(run)

    def of_the_page() -> list[Finding]:
        return [f for f in checked(run) if f.order.startswith("user_page:")]

    await repair(run, of_the_page())
    flag_holes(run, of_the_page())
