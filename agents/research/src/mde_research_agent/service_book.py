"""A research book inside the service: the same queue, budget, events and record as a run of the older engine.

The run works in ``<data_dir>/runs/<run_id>/book`` (its own folder: the store keeps its row in the folder above). The finished
book is that run's result, so ``/runs/<id>/result`` gives it back and ``/api/books`` shows it. The trace is turned into the
events the page already knows: a step is a topic, a search is a search, a page is a page.
"""

from __future__ import annotations

import asyncio
import tempfile
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import TYPE_CHECKING, Any
from urllib.parse import urlsplit

from mde_core.errors import NotFound
from mde_core.hashing import hash_json
from mde_core.money import micros_to_usd
from mde_research_agent.book.compose import BookRun, finish_book, has_package, open_run
from mde_research_agent.book.context import BookPorts
from mde_research_agent.calls.base import CallRunner
from mde_research_agent.config import BOOK_TIMEOUTS
from mde_research_agent.domain.book import SCHEMA, ResearchBook
from mde_research_agent.domain.book_work import TraceLine

if TYPE_CHECKING:
    from mde_research_agent.engine.context import RunContext
    from mde_research_agent.service import LiveRun, ResearchService

PortMaker = Callable[[], tuple[BookPorts, list[Callable[[], Awaitable[None]]]]]
FOLDER = "book"


def wants_book(export: Mapping[str, Any], setting: str, ports: PortMaker | None) -> bool:
    """An export with a package gets a book, unless ``RESEARCH_BOOK=off`` asks for the older way."""
    return setting == "on" and ports is not None and has_package(export)


def is_book(result: Mapping[str, Any]) -> bool:
    return result.get("schema") == SCHEMA


def not_a_book(result: Mapping[str, Any], run_id: str) -> None:
    """The review pages read the older result. A book has its own page, so they say that nothing is here for them."""
    if is_book(result):
        raise NotFound(f"review of run {run_id}: it made a research book, see /api/books/{run_id}")


def book_folder(data_dir: Path | None, run_id: str) -> Path:
    if data_dir is None:  # a service that keeps nothing on disk (tests, scripts)
        return Path(tempfile.mkdtemp(prefix="research-book-"))
    return data_dir / "runs" / run_id / FOLDER


@dataclass
class Shown:
    """Turns trace lines into run events, one after the other, without holding up the run."""

    ctx: RunContext
    lines: asyncio.Queue[TraceLine | None] = field(default_factory=asyncio.Queue)

    async def pump(self) -> None:
        while (line := await self.lines.get()) is not None:
            await self.show(line)

    async def show(self, line: TraceLine) -> None:
        emit, budget = self.ctx.events.emit, self.ctx.budget
        if line.kind == "step":
            topic = line.name.partition(" ")[2].replace("-", " ") or line.name
            detail = {"job": line.name, "topic": topic}
            await emit("target.covered", phase=topic, params=detail, detail=detail)
        elif line.kind == "search":
            budget.searches_used += 0 if line.saved else 1
            await emit(
                "query.issued",
                phase="search",
                params={"query": line.takes},
                detail={"query": line.takes, "provider": line.name},
            )
        elif line.kind == "page":
            domain = urlsplit(line.takes).hostname or line.name
            if line.error:
                await emit(
                    "page.skipped",
                    phase="read",
                    params={"domain": domain, "reason": line.error},
                    detail={"domain": domain, "reason": line.error},
                )
                return
            budget.pages_read += 0 if line.saved else 1
            await emit(
                "page.read", phase="read", params={"domain": domain}, detail={"domain": domain}
            )


async def run_book_for(
    service: ResearchService, live: LiveRun, ctx: RunContext, gateway: Any, started: datetime
) -> str:
    """Make the book of one run and commit it. Returns the status for the record. Stops go through to the caller."""
    assert live.export is not None
    assert service.book_ports is not None
    row = await service.get_row(live.tenant_id, live.run_id)
    period = service.control.period_scope if service.control is not None else None
    ports, closers = service.book_ports()
    shown = Shown(ctx)
    pump = asyncio.create_task(shown.pump())
    try:
        opened = open_run(
            live.export,
            folder=book_folder(service.data_dir, live.run_id),
            run_id=live.run_id,
            ports=ports,
            runner=CallRunner(
                gateway,
                run_id=live.run_id,
                clock=service.clock,
                ids=service.ids,
                extra_scopes=(period,) if period else (),
                attempt_s=BOOK_TIMEOUTS,
            ),
            label="live" if service.mode == "live" else "mock",
            today=service.as_of,
            clock=service.clock,
        )
        live.book = opened
        if live.pending_skip:
            opened.ctx.ask.stop("skipped at the user's request")
        opened.ctx.trace.on_line = shown.lines.put_nowait
        book = await finish_book(opened)
    finally:
        shown.lines.put_nowait(None)
        await pump
        for close in closers:
            await close()
    await asyncio.shield(_commit(service, live, ctx, opened, book, dict(row.meta or {})))
    return book.about.status


async def _commit(
    service: ResearchService,
    live: LiveRun,
    ctx: RunContext,
    opened: BookRun,
    book: ResearchBook,
    meta: dict[str, Any],
) -> None:
    rid = live.run_id
    await service.store.update_run(live.tenant_id, rid, status="committing")
    result = book.model_dump(mode="json", by_alias=True)
    events = await service.store.events_after(rid, 0, limit=100_000)
    credits = service.run_credits(rid)
    evidence: dict[str, Any] = {"events": [e.model_dump(mode="json") for e in events]}
    if credits:
        evidence["credits"] = credits
        meta["credits"] = credits
    digest = hash_json(result)
    await service.store.save_result(rid, result, evidence, digest)
    status = book.about.status
    await service.store.update_run(
        live.tenant_id,
        rid,
        status=status,
        finished_at=service.clock.now(),
        result_status=status,
        content_hash=digest,
        reason="; ".join(book.about.notes)[:300] or None,
        meta=meta,
    )
    counts = {
        "status": status,
        "facts": len(book.finds),
        "pages": book.about.counts.pages_read,
        "searches": book.about.counts.searches,
        "usd": str(micros_to_usd(opened.ctx.ask.cost_micros)),
        "elapsed_s": int(ctx.budget.elapsed()),
    }
    await ctx.events.emit("run.finished", phase="commit", params=counts, detail=counts)
