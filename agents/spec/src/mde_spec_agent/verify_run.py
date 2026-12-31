"""``book verify <run>``: agent 4 alone on a copy of a finished book. The source run stays as it is.

The copy starts from the source's records and saved answers with every step before ``book_verify`` done, so only Verify's
calls, what the writers change for it, and what must follow (words, checks, the page, printing) are asked for. It never
marks another run as interrupted: a run of somebody else may be going on beside it."""

from __future__ import annotations

import asyncio
import contextlib
import json
from typing import Any

from mde_core.ids import new_ulid
from mde_spec_agent.lanes.book.engine import FROZEN, RECORDS
from mde_spec_agent.lanes.book.maker import lane_version
from mde_spec_agent.lanes.book.screen_keep import VERIFIED
from mde_spec_agent.run.pipeline import build_book_pipeline
from mde_spec_agent.run.store import NotFound
from mde_spec_agent.service import SpecService
from mde_spec_agent.views.book_load import load_book
from mde_spec_agent.views.book_looks import second_read

STEP = "book_verify"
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


def _copy(service: SpecService, source: str, *, offline: bool) -> str:
    store = service.store
    rec = store.get_run(source)
    done = [name for step in rec.get("done_steps") or [] for name in str(step).split("+")]
    if not rec.get("book") or "book_check" not in done:
        raise NotFinished(
            f"{source} is no finished book: Verify reads a book that went through its checks"
        )
    before: list[str] = []
    for stage in build_book_pipeline():
        if any(s.name == STEP for s in stage.steps):
            break
        before.append(stage.name)
    fields = {k: rec.get(k) for k in _SAME} | {"from_run": source, "offline": offline}
    # a program of its own: every copy is a new run, also while an earlier one still waits for its yes
    run_id = store.create_run(f"verify-{new_ulid()}", f"verify-{source}", fields).run_id
    store.write_text(run_id, RECORDS, store.read_text(source, RECORDS))
    with contextlib.suppress(NotFound):
        store.write_text(run_id, FROZEN, store.read_text(source, FROZEN))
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
