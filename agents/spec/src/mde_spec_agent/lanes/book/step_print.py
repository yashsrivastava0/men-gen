"""Step 9, the last part: print the book, cut the portions, write what the second yes needs (hash, self-check)."""

from __future__ import annotations

import json

from mde_spec_agent.lanes.book.engine import FOLDER, BookRun, book_step
from mde_spec_agent.lanes.book.step_connect import checked
from mde_spec_core.book import Finding
from mde_spec_core.book.plan import build_plan
from mde_spec_core.book.printer import print_book
from mde_spec_core.canon import sha256_json

SELF_CHECK = "evidence/self-check.json"


def book_hash(files: dict[str, str]) -> str:
    """The hash the second yes carries: every file of the book, by path and content."""
    return sha256_json(dict(sorted(files.items())))


def self_check(findings: list[Finding]) -> str:
    """What the second yes reads. A hole is said, never a blocker: the page shows it and the user decides."""
    rows = [
        {
            "code": f"B-{f.check:02d}",
            "severity": "warning",
            "where": f.where,
            "why": f.what,
            "fix": f.fix,
        }
        for f in findings
    ]
    return json.dumps({"book": True, "errors": rows}, ensure_ascii=False, indent=1) + "\n"


@book_step("book_print")
async def print_step(run: BookRun) -> None:
    """Print every file from the records, check them, and set the hash the second yes needs."""
    files = print_book(run.book)
    plan = build_plan(run.book, files)
    files["build/plan.json"] = json.dumps(plan, ensure_ascii=False, indent=1) + "\n"
    found = checked(run, files, plan)
    store, run_id = run.ctx.store, run.ctx.run_id
    for path, text in files.items():
        store.write_text(run_id, f"{FOLDER}/{path}", text)
    store.write_text(run_id, SELF_CHECK, self_check(found))
    store.update_run(run_id, content_hash=book_hash(files))
