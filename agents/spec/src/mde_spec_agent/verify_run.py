"""``book verify <run>``: agent 4 alone on a copy of a finished book. The source run stays as it is.

The copy starts from the source's records and saved answers with every step before ``book_verify`` done, so only Verify's
calls, what the writers change for it, and what must follow (words, checks, the page, printing) are asked for. It never
marks another run as interrupted: a run of somebody else may be going on beside it.

``book mend <run>`` makes the same kind of copy, lets only plain code put right what the builder refuses, and prints it: no
model is asked, so a finished book that was paid for is not paid for again."""

from __future__ import annotations

import asyncio
import contextlib
import json
from typing import Any

from mde_core.ids import new_ulid
from mde_spec_agent.lanes.book.connecting import connect
from mde_spec_agent.lanes.book.engine import FROZEN, RECORDS
from mde_spec_agent.lanes.book.maker import lane_version
from mde_spec_agent.lanes.book.screen_keep import VERIFIED
from mde_spec_agent.run.pipeline import build_book_pipeline
from mde_spec_agent.run.store import NotFound
from mde_spec_agent.service import SpecService
from mde_spec_agent.views.book_load import load_book
from mde_spec_agent.views.book_looks import second_read
from mde_spec_core.book import dumps
from mde_spec_core.book.base import Flag
from mde_spec_core.book.builder import fit_for_builder
from mde_spec_core.book.builder_calls import mend_last
from mde_spec_core.book.builder_refs import mend_names

STEP = "book_verify"
PRINT = "book_print"
WITH_VERIFY = (VERIFIED, "verify.json", "book-before-verify.json")  # what agent 4 left still holds
_SAME = (
    "compass_id",
    "compass_path",
    "research_id",
    "research_path",
    "book",
    "only",
    "consumer_profile",
    "profile",
    "estimate",
    "preview",
    "book_version",
)


class NotFinished(ValueError):
    pass


def _copy(service: SpecService, source: str, *, offline: bool, step: str = STEP) -> str:
    store = service.store
    rec = store.get_run(source)
    done = [name for step in rec.get("done_steps") or [] for name in str(step).split("+")]
    if not rec.get("book") or "book_check" not in done:
        raise NotFinished(
            f"{source} is no finished book: this reads a book that went through its checks"
        )
    before: list[str] = []
    for stage in build_book_pipeline():
        if any(s.name == step for s in stage.steps):
            break
        before.append(stage.name)
    fields = {k: rec.get(k) for k in _SAME} | {"from_run": source, "offline": offline}
    # a program of its own: every copy is a new run, also while an earlier one still waits for its yes
    run_id = store.create_run(f"verify-{new_ulid()}", f"verify-{source}", fields).run_id
    store.write_text(run_id, RECORDS, store.read_text(source, RECORDS))
    for path in (FROZEN, *(WITH_VERIFY if step != STEP else ())):
        with contextlib.suppress(NotFound):
            store.write_text(run_id, path, store.read_text(source, path))
    store.update_run(run_id, done_steps=before)
    return run_id


async def verify_copy(service: SpecService, source: str, *, offline: bool) -> dict[str, Any]:
    """Make the copy and run it to where the book waits for a yes. It approves nothing."""
    if not offline:
        service._live_gate(None)  # pyright: ignore[reportPrivateUsage]
    run_id = _copy(service, source, offline=offline)
    service._spawn(run_id)  # pyright: ignore[reportPrivateUsage]
    while (task := service._tasks.get(run_id)) is not None:  # pyright: ignore[reportPrivateUsage]
        await asyncio.shield(task)
    rec = service.store.get_run(run_id)
    try:
        state = json.loads(service.store.read_text(run_id, VERIFIED))
    except (NotFound, ValueError):
        state = {}
    book = load_book(service.store, run_id)
    said = second_read(book, state) if book else []
    return {
        "run_id": run_id,
        "run_dir": str(service.store.run_dir(run_id)),
        "status": rec["status"],
        "partial_reason": rec.get("partial_reason") or rec.get("note") or "",
        "cost_micros": service.record.by_run().get(run_id, 0),
        "same_prompts": rec.get("book_version") == lane_version(),
        "said": said,
        "state": state,
    }


async def mend_copy(service: SpecService, source: str, *, test_yes: bool = False) -> dict[str, Any]:
    """A copy of a finished book with everything mended that code can mend, printed and waiting for a yes."""
    store = service.store
    run_id = _copy(service, source, offline=True, step=PRINT)
    book = load_book(store, run_id)
    assert book is not None
    connect(book)
    done = list(dict.fromkeys([*fit_for_builder(book), *mend_last(book), *mend_names(book)]))
    connect(book)
    # what a check found before is found again when it still holds; the print step says it
    book.flags = [f for f in book.flags if not f.code.startswith("B-")]
    for n, (where, what) in enumerate(done, 1):
        book.flags.append(Flag(id=f"FLG-M{n:03d}", code="mended", where=where, text=what))
    for n, f in enumerate(book.flags, 1):
        f.id = f"FLG-{n:03d}"
    store.write_text(run_id, RECORDS, dumps(book))
    service._spawn(run_id)  # pyright: ignore[reportPrivateUsage]
    while (task := service._tasks.get(run_id)) is not None:  # pyright: ignore[reportPrivateUsage]
        await asyncio.shield(task)
    store.update_run(run_id, offline=store.get_run(source).get("offline", True))
    left = service.blocking_checks(run_id)
    if test_yes and not left and store.get_run(run_id)["status"] == "awaiting_g2":
        rec = store.get_run(run_id)
        picked = {"look": n} if (n := int(rec.get("picked_look") or book.meta.chosen_look)) else {}
        service.approve_g2(run_id, str(rec.get("content_hash")), {"test": True, **picked})
    rec = store.get_run(run_id)
    return {
        "run_id": run_id,
        "run_dir": str(store.run_dir(run_id)),
        "status": rec["status"],
        "reason": rec.get("partial_reason") or rec.get("note") or "",
        "done": done,
        "left": [b["why"] for b in left],
    }
