"""Step 9, the last part: print the book, cut the portions, write what the second yes needs (hash, self-check).

:func:`render_book` is the one way a book folder is made: the step uses it, and the second yes uses it once more to print
the final book with the chosen look."""

from __future__ import annotations

import json
from typing import Any

from mde_spec_agent.lanes.book.engine import FOLDER, BookRun, book_step
from mde_spec_agent.lanes.book.step_connect import checked, flag_holes
from mde_spec_agent.run.store import RunStore
from mde_spec_core.book import Book, Finding
from mde_spec_core.book.book import ResearchSheet
from mde_spec_core.book.plan import PLAN_FILE, build_plan, portion_files
from mde_spec_core.book.printer import print_book
from mde_spec_core.canon import sha256_json

SELF_CHECK = "evidence/self-check.json"
BLOCKS = (24,)  # a name that leads nowhere: the builder does not start with such a book


def book_hash(files: dict[str, str]) -> str:
    """The hash the second yes carries: every file of the book, by path and content."""
    return sha256_json(dict(sorted(files.items())))


def self_check(findings: list[Finding]) -> str:
    """What the second yes reads. A hole is said and the user decides; only what the builder refuses is a blocker."""
    rows = [
        {
            "code": f"B-{f.check:02d}",
            "severity": "blocker" if f.check in BLOCKS else "warning",
            "where": f.where,
            "why": f.what,
            "fix": f.fix,
        }
        for f in findings
    ]
    return json.dumps({"book": True, "errors": rows}, ensure_ascii=False, indent=1) + "\n"


def render_book(book: Book) -> tuple[dict[str, str], dict[str, Any]]:
    """Every file of the book with its plan, and the plan."""
    files = print_book(book)
    plan = build_plan(book, files)
    files |= portion_files(book, plan, files)
    files[PLAN_FILE] = json.dumps(plan, ensure_ascii=False, indent=1) + "\n"
    return files, plan


def write_book(store: RunStore, run_id: str, files: dict[str, str]) -> None:
    """Write the folder; a file of an earlier print that is not in this one goes (never before the new ones are there)."""
    for path, text in files.items():
        store.write_text(run_id, f"{FOLDER}/{path}", text)
    root = store.run_dir(run_id) / FOLDER
    for old in root.rglob("*"):
        if old.is_file() and old.relative_to(root).as_posix() not in files:
            old.unlink()


def research_sheets(run: BookRun) -> list[ResearchSheet]:
    """The research sheets of the screens whose layouts take something from research, unchanged."""
    out = []
    for looks in run.book.screen_looks:
        if any(x.takes_from for x in looks.layouts):
            text = run.research.sheet(looks.id)
            if text:
                out.append(ResearchSheet(number=looks.id, text=text))
    return sorted(out, key=lambda x: x.number)


@book_step("book_print")
async def print_step(run: BookRun) -> None:
    """Print every file from the records, check them, and set the hash the second yes needs."""
    run.book.research = research_sheets(run)
    files, plan = render_book(run.book)
    found = checked(run, files, plan)
    if flag_holes(
        run, found
    ):  # only the printed book shows them: said in it too, so it is printed once more
        run.number_flags()
        files, plan = render_book(run.book)
        found = checked(run, files, plan)
    store, run_id = run.ctx.store, run.ctx.run_id
    write_book(store, run_id, files)
    store.write_text(run_id, SELF_CHECK, self_check(found))
    store.update_run(run_id, content_hash=book_hash(files))
