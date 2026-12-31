"""The run service: the lifecycle of a Research run, independent of HTTP.

``start_run`` checks the approved export (hash binding, RV-13), creates the run row (one active run per program) and
starts the run as a background task held by this service (no ``BackgroundTasks``, so shutdown can cancel it and a
restart can mark orphans interrupted). The task: plan -> rounds -> checker -> assemble -> validate -> COMMIT. The commit
is shielded and ordered: the immutable, hashed ``research.json`` is stored FIRST, then the status flips, then the final
event is emitted, so a consumer never sees ``run.finished`` before the data. Skip, per-topic cancel and owner
rejections are commands against a live run or a committed result; rejections are an overlay and never change the
hashed file.
"""

from __future__ import annotations

import asyncio
import contextlib
import gzip
import hashlib
import json
import math
import tempfile
import time
from collections.abc import Callable
from dataclasses import dataclass, field, replace
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any, cast

from mde_core.cancel import CancellationToken
from mde_core.clock import Clock, SystemClock
from mde_core.errors import (
    BudgetExceeded,
    CallCancelled,
    CassetteMissing,
    Conflict,
    LiveCallForbidden,
    NotFound,
)
from mde_core.hashing import hash_json
from mde_core.logging import get_logger
from mde_core.money import micros_to_usd
from mde_core.settings import Settings
from mde_research_agent.adapters.services import (
    book_services,
    missing_book_key,
    missing_engine_key,
)
from mde_research_agent.assemble.output import assemble_output
from mde_research_agent.assemble.store import compact_view
from mde_research_agent.book.context import BookContext, Events, Waiting
from mde_research_agent.book.director import BookOutcome, run_book
from mde_research_agent.book.estimate import (
    Estimate,
    estimate,
    planned,
    read_cost,
    too_dear,
    write_cost,
)
from mde_research_agent.book.setup import BookInput, open_book_run, read_book_input
from mde_research_agent.book.trace import read_trace
from mde_research_agent.calls import assemble as asm_call
from mde_research_agent.catalog.models import Catalog
from mde_research_agent.config import ResearchSettings, keys_present
from mde_research_agent.core.hashing import content_hash
from mde_research_agent.domain.book import BOOK_FILE, BOOK_PRINT, BOOK_SCHEMA, Book
from mde_research_agent.domain.events import Counters, RunSnapshot
from mde_research_agent.domain.input import ResearchInput
from mde_research_agent.engine.context import RunContext
from mde_research_agent.engine.director import Director, DirectorResult
from mde_research_agent.engine.factory import new_context
from mde_research_agent.engine.spend import GuardSpendBook
from mde_research_agent.events.reducer import fold
from mde_research_agent.events.writer import EventWriter
from mde_research_agent.ids import Ids, UlidIds
from mde_research_agent.intake import read_export
from mde_research_agent.intake.tolerant import m, s, to_int
from mde_research_agent.metrics import run_metrics
from mde_research_agent.ports.bundle import BookPorts
from mde_research_agent.ports.fetch import FetchPort
from mde_research_agent.ports.search import SearchPort
from mde_research_agent.report import render_report
from mde_research_agent.review import ReviewIndex, build_index, overview, review_page, sources_page
from mde_research_agent.spend import BudgetControl, SpendRecord, ledger_run_spend
from mde_research_agent.spend import credits as credit_ledger_module
from mde_research_agent.spend.credits import (
    CreditLedger,
    describe,
    key_fingerprint,
    per_run,
    set_current_run,
)
from mde_research_agent.spotcheck import VERDICTS, SpotCheckStore, draw, summarize
from mde_research_agent.store.ports import ACTIVE_STATUSES, Decision, RunRow, Store
from mde_research_agent.validators import ValidationContext, run_all
from mde_research_agent.validators.registry import ENFORCED, must_refuse

log = get_logger(__name__)

CREDITS_THROTTLE_S = 60.0  # Tavily's /usage is rate limited: at most one call a minute, however often it is asked for
CREDITS_BACKOFF_MAX_S = 3600.0


class NotReady(Conflict):
    """The app cannot start a run yet. ``missing`` names what to set (variable NAMES only, never values)."""

    code = "not_ready"

    def __init__(self, missing: list[str]) -> None:
        super().__init__(
            "Research cannot start yet. Set: " + ", ".join(missing) + ".",
            details={"missing": list(missing)},
        )
        self.missing = list(missing)


class BudgetShort(Conflict):
    """The money left cannot finish this run, so it does not start."""

    def __init__(self, text: str) -> None:
        super().__init__(text, details={"reason": "budget_short"})
        self.code = "budget_short"


class BudgetBlocked(Conflict):
    """No new run may start: the budget tripwire was reached or the budget is used up."""

    def __init__(self, reason: str) -> None:
        text = (
            "The budget tripwire was reached, so no new research starts. The run in progress finishes."
            if reason == "budget_tripwire"
            else "The budget is used up."
        )
        super().__init__(text, details={"reason": reason})
        self.code = reason
        self.reason = reason


@dataclass
class LiveRun:
    run_id: str
    tenant_id: str
    program_id: str
    inp: ResearchInput
    task: asyncio.Task[None] | None = None
    ctx: RunContext | None = None
    director: Director | None = None
    pending_skip: bool = False
    pending_cancels: list[str] = field(default_factory=list)


@dataclass
class LiveBook:
    """A run that writes a research book (an export with a package): its own input, the stop button and its events."""

    run_id: str
    tenant_id: str
    program_id: str
    given: BookInput
    task: asyncio.Task[None] | None = None
    cancel: CancellationToken = field(default_factory=CancellationToken)
    events: EventWriter | None = None


def _write_print(folder: Path, book: Book) -> None:
    """``research_book.md`` in the run folder. The JSON is the result; the print can be made again from it."""
    folder.mkdir(parents=True, exist_ok=True)
    try:
        from mde_research_agent.book.printer import print_book

        (folder / BOOK_PRINT).write_text(print_book(book).text, encoding="utf-8")
    except Exception:
        log.exception("research_book_print_failed", run_id=book.run_id)


def _write_json(folder: Path, book: dict[str, Any]) -> None:
    """``research_book.json`` in the run folder, for a store that keeps results elsewhere."""
    path = folder / BOOK_FILE
    if not path.is_file():
        path.write_text(json.dumps(book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


class ResearchService:
    def __init__(
        self,
        *,
        store: Store,
        catalog: Catalog,
        settings: ResearchSettings,
        gateway: Any,
        search: SearchPort | None,
        fetch: FetchPort,
        clock: Clock | None = None,
        ids: Ids | None = None,
        as_of: date | None = None,
        mode: str = "mock",
        checker_vendor: str = "same",
        ledger_path: Any = None,
        live_budget_micros: int | None = None,
        sleep: Any = None,
        language: str = "en",
        closers: list[Any] | None = None,
        missing: list[str] | None = None,
        control: BudgetControl | None = None,
        record: SpendRecord | None = None,
        data_dir: Path | None = None,
        inputs: Any = None,
        estimates: Any = None,
        max_concurrent: int = 4,
        gateway_factory: Callable[..., Any] | None = None,
        stale_after_s: int = 600,
        own_store: bool = False,
        credits: CreditLedger | None = None,
        credits_http: Any = None,
        second_search: SearchPort | None = None,
        book_ports: Callable[[], BookPorts] | None = None,
        core: Settings | None = None,
    ) -> None:
        self.store = store
        self.catalog = catalog
        self.settings = settings
        self.gateway = gateway
        self.search = search
        # the other configured provider: one extra query on `engines: both` topics (engine/worker.py search_second)
        self.second_search = second_search
        self.fetch = fetch
        # builds the outside world of one book run; None (test doubles): every export takes the older engine
        self.book_ports = book_ports
        self.core = core  # the model routes, for the estimate of a book; None: no estimate
        self.service_notes: list[str] = []  # what the book services said, e.g. a refused key
        self.clock = clock or SystemClock()
        self.ids = ids or UlidIds()
        self.as_of = as_of
        self.mode = mode
        self.checker_vendor = checker_vendor
        self.ledger_path = ledger_path
        self.live_budget_micros = live_budget_micros
        self.sleep = sleep
        self.language = language
        self.live: dict[str, LiveRun | LiveBook] = {}
        self._closers = closers or []
        self.missing = list(missing or [])
        self.control = control
        self.record = record
        self.data_dir = data_dir
        self.inputs = inputs
        self.estimates = estimates
        self.max_concurrent = max(1, max_concurrent)
        self.gateway_factory = gateway_factory
        self.stale_after_s = stale_after_s
        self.own_store = (
            own_store  # a single-process store (file): every active run at startup is an orphan
        )
        self._review_cache: dict[str, ReviewIndex] = {}
        self.bakeoff: Any = None  # the Tools bake-off (set by the app composition)
        # The global provider-credit ledger (advisory). A service with a data folder and no ledger of its own gets one
        # IN that folder, so a test service never reaches the owner's file. ``credits_http`` is the client the
        # ``GET /usage`` check uses; without one (tests) nothing is ever asked of the network.
        if credits is None and data_dir is not None:
            credits = CreditLedger(data_dir / credit_ledger_module.FILE_NAME, clock=self.clock)
        self.credits = credits
        self.credits_http = credits_http
        self._credits_next_ok = 0.0  # monotonic seconds before which /usage is not asked again
        self._credits_check: dict[str, Any] = {"checked_at": None, "error": None}
        self._credits_lock = asyncio.Lock()
        self._mono: Callable[[], float] = time.monotonic
        self._background: set[asyncio.Task[Any]] = set()
        self.queue: list[str] = []
        self._running: set[str] = set()
        self._pump_lock = asyncio.Lock()

    # --- readiness ------------------------------------------------------------------------------------
    @property
    def ready(self) -> bool:
        return self.gateway is not None and not self.missing

    def _require_ready(self, *, book: bool = False) -> None:
        # a book run has services of its own, some without a key: a missing key of the older engine does not stop it
        missing = [m for m in self.missing if not (book and m == missing_engine_key())]
        if book and not any(self.settings.key_of(x.key_field) for x in book_services()):
            missing.append(missing_book_key())
        if self.gateway is None or missing:
            raise NotReady(missing or ["a model gateway (MDE_FORBID_LIVE must be unset)"])
        if not book and self.search is None:
            raise NotReady([missing_engine_key()])
        self._require_budget()

    def _book_input(self, export: dict[str, Any]) -> BookInput | None:
        """The package of an export when it gets a book; None: the older engine takes it."""
        if self.book_ports is None or not self.settings.book_enabled:
            return None
        return read_book_input(export)

    def book_estimate(self, export: dict[str, Any]) -> Estimate | None:
        """What a book about this export is expected to use; None: no book for it, or no way to say."""
        given = self._book_input(export)
        if given is None or self.core is None:
            return None
        return estimate(planned(given.pack), self.core)

    def _require_room(self, given: BookInput) -> None:
        """A live book starts only when the money left can finish it."""
        if self.mode != "live" or self.core is None or self.control is None:
            return
        left = min(
            self.settings.research_live_budget_usd,
            Decimal(self.control.state().remaining_micros) / Decimal(1_000_000),
        )
        if why_not := too_dear(estimate(planned(given.pack), self.core), left):
            raise BudgetShort(why_not)

    async def say_yes(self, tenant_id: str, run_id: str) -> dict[str, Any]:
        """The person's yes to what a book found. Said again about the same book, the first yes stands."""
        book = await self.result(tenant_id, run_id)
        if book.get("schema") != BOOK_SCHEMA:
            raise NotFound("this run wrote no research book")
        row = await self.get_row(tenant_id, run_id)
        meta = row.meta or {}
        if (meta.get("yes") or {}).get("content_hash") == row.content_hash:
            return meta["yes"]
        yes = {
            "at": self.clock.now().isoformat(),
            "content_hash": row.content_hash,
            "found": {
                key: len(book.get(key) or [])
                for key in ("features", "journeys", "screens", "finds", "sources", "apps")
            },
        }
        await self.store.update_run(tenant_id, run_id, meta={**meta, "yes": yes})
        return yes

    def _require_budget(self) -> None:
        if self.control is not None:
            ok, reason = self.control.can_start()
            if not ok:
                raise BudgetBlocked(reason)

    # --- starting ------------------------------------------------------------------------------------
    async def start_run(
        self,
        tenant_id: str,
        program_id: str | None,
        export: dict[str, Any],
        *,
        input_id: str | None = None,
        input_name: str | None = None,
        raw: bytes | None = None,
    ) -> RunRow:
        given = self._book_input(export)
        if self.mode == "live" or self.gateway is None:
            self._require_ready(book=given is not None)
        else:
            self._require_budget()
        if given is not None:
            return await self._start_book(
                tenant_id,
                program_id,
                export,
                given,
                input_id=input_id,
                input_name=input_name,
                raw=raw,
            )
        inp = read_export(
            export, self.catalog, program_id=program_id
        )  # raises ExportRefused (RV-13 and friends)
        pid = program_id or inp.program_id
        now = self.clock.now()
        size = (
            self.estimates.size_class(inp.load.load_class if inp.load else "standard", light=False)
            if self.estimates is not None
            else None
        )
        row = RunRow(
            run_id=self.ids.new("rrn"),
            tenant_id=tenant_id,
            program_id=pid,
            status="queued",
            brief_hash=inp.brief_hash,
            brief_version=inp.brief_version,
            load_class=inp.load.load_class if inp.load else None,
            load_score=inp.load.score if inp.load else None,
            plan_source=inp.quality.plan_source,
            export_sha256=hash_json(export),
            input_json=inp.model_dump(mode="json", exclude={"private"}),
            meta={
                "input_id": input_id,
                "input_name": input_name,
                "size_class": size,
                "idea": inp.idea.summary[:200],
            },
            created_at=now,
        )
        await self.store.create_run(row)  # RunActive -> 409
        self._save_input_copy(row.run_id, raw)
        live = LiveRun(run_id=row.run_id, tenant_id=tenant_id, program_id=pid, inp=inp)
        self.live[row.run_id] = live
        self.queue.append(row.run_id)
        await self._pump()
        return await self.get_row(tenant_id, row.run_id)

    async def _start_book(
        self,
        tenant_id: str,
        program_id: str | None,
        export: dict[str, Any],
        given: BookInput,
        *,
        input_id: str | None,
        input_name: str | None,
        raw: bytes | None,
    ) -> RunRow:
        brief = m(export.get("brief")) or export
        baseline = m(export.get("approved_baseline"))
        pid = (
            program_id
            or given.program_id
            or s(m(brief.get("meta")).get("program_id"))
            or self.ids.new("prg")
        )
        brief_hash = (
            given.brief_hash
            or s(brief.get("_hash"))
            or s(export.get("brief_hash"))
            or s(baseline.get("hash"))
            or hash_json(brief)
        )
        given = replace(given, program_id=pid, brief_hash=brief_hash)
        self._require_room(given)
        row = RunRow(
            run_id=self.ids.new("rrn"),
            tenant_id=tenant_id,
            program_id=pid,
            status="queued",
            brief_hash=brief_hash,
            brief_version=to_int(baseline.get("version") or brief.get("version"), 0),
            plan_source="book",
            export_sha256=hash_json(export),
            input_json={"book": True, "quality": {}},
            meta={
                "input_id": input_id,
                "input_name": input_name,
                "size_class": given.pack.size,
                "idea": given.pack.app.sentence.text[:200],
            },
            created_at=self.clock.now(),
        )
        await self.store.create_run(row)  # RunActive -> 409
        self._save_input_copy(row.run_id, raw)
        self.live[row.run_id] = LiveBook(
            run_id=row.run_id, tenant_id=tenant_id, program_id=pid, given=given
        )
        self.queue.append(row.run_id)
        await self._pump()
        return await self.get_row(tenant_id, row.run_id)

    def _save_input_copy(self, run_id: str, raw: bytes | None) -> None:
        """The run keeps its own copy of the input: later edits to the file do not change the run."""
        if self.data_dir is None or raw is None:
            return
        try:
            d = self.data_dir / "runs" / run_id
            d.mkdir(parents=True, exist_ok=True)
            (d / "input.json.gz").write_bytes(gzip.compress(raw, 5))
        except OSError:
            log.exception("research_input_copy_failed", run_id=run_id)

    async def start_from_input(self, tenant_id: str, input_id: str) -> tuple[RunRow, bool]:
        """Start a run on a listed input. A second start for an input that is already running returns that run."""
        if self.inputs is None:
            raise NotFound("inputs")
        for r in await self.store.active_runs():
            if r.tenant_id == tenant_id and (r.meta or {}).get("input_id") == input_id:
                return r, False
        loaded = self.inputs.load_export(input_id)
        if loaded is None:
            raise NotFound(f"input {input_id}")
        entry, export, raw = loaded
        row = await self.start_run(
            tenant_id, None, export, input_id=entry.id, input_name=entry.name, raw=raw
        )
        return row, True

    # --- the queue ---------------------------------------------------------------------------------------
    def queue_position(self, run_id: str) -> int | None:
        """1 for the next run to start; None when the run is not waiting."""
        try:
            return self.queue.index(run_id) + 1
        except ValueError:
            return None

    async def _pump(self) -> None:
        """Start queued runs while there is room (``max_concurrent``). Never raises."""
        async with self._pump_lock:
            while self.queue and len(self._running) < self.max_concurrent:
                rid = self.queue.pop(0)
                live = self.live.get(rid)
                if live is None:
                    continue
                self._running.add(rid)
                work = (
                    self._execute_book(live) if isinstance(live, LiveBook) else self._execute(live)
                )
                live.task = asyncio.create_task(work, name=f"research-run-{rid}")

    def _pump_later(self) -> None:
        with contextlib.suppress(RuntimeError):
            asyncio.get_running_loop().create_task(self._pump())

    async def cancel_queued(self, tenant_id: str, run_id: str) -> RunRow:
        row = await self.get_row(tenant_id, run_id)
        if run_id not in self.queue:
            return row
        self.queue.remove(run_id)
        self.live.pop(run_id, None)
        await self._terminal(
            row,
            "run.failed",
            "cancelled",
            "The run was cancelled before it started.",
            status="cancelled",
        )
        return await self.get_row(tenant_id, run_id)

    # --- the run ---------------------------------------------------------------------------------------
    def _remaining_budget(self) -> int | None:
        """What the budget still allows (the only limit is money): the period total minus what it has spent."""
        if self.control is not None:
            return self.control.state().remaining_micros
        if (
            self.mode == "live" and self.live_budget_micros is not None
        ):  # developer scripts: the shared ledger
            from mde_research_agent.engine.spend import research_spent_micros

            return max(0, self.live_budget_micros - research_spent_micros(self.ledger_path))
        return None

    async def _execute(self, live: LiveRun) -> None:
        rid = live.run_id
        set_current_run(
            rid
        )  # this task's own context: MeteredSearch books each search's credits to this run
        started = self.clock.now()
        entry_id: str | None = None
        status_for_record = "failed"
        try:
            await self.store.update_run(live.tenant_id, rid, status="running", started_at=started)
            row_cap = self._remaining_budget()
            period_scope = self.control.period_scope if self.control is not None else None
            search: Any = self.search or cast("SearchPort", _NoSearch())
            second: Any = self.second_search if self.search is not None else None
            fetch: Any = self.fetch
            if self.data_dir is not None and self.search is not None and self.mode == "live":
                from mde_research_agent.adapters.recording import RecordingFetch, RecordingSearch

                cassettes = self.data_dir / "runs" / rid / "cassettes"
                search = RecordingSearch(search, cassettes)
                fetch = RecordingFetch(fetch, cassettes)
                if second is not None:  # its own folder: a request is keyed without the provider
                    second = RecordingSearch(second, cassettes / "second")
            run_gateway = self.gateway
            if (
                self.gateway_factory is not None
                and self.control is not None
                and self.data_dir is not None
                and self.mode == "live"
            ):
                run_gateway = self.gateway_factory(
                    self.control, cassette_dir=self.data_dir / "runs" / rid / "cassettes" / "llm"
                )
            ctx = new_context(
                inp=live.inp,
                catalog=self.catalog,
                search=search,
                fetch=fetch,
                gateway=run_gateway,
                events=self.store,
                clock=self.clock,
                ids=self.ids,
                as_of=self.as_of or self.clock.now().date(),
                run_id=rid,
                run_cap_micros=row_cap,
                period_scope=period_scope,
                language=self.language,
                checker_vendor=self.checker_vendor,
                sleep=self.sleep,
                second_search=second,
            )
            live.ctx = ctx
            if self.record is not None and self.mode == "live":
                row0 = await self.get_row(live.tenant_id, rid)
                meta = row0.meta or {}
                entry_id = self.record.start_entry(
                    "run",
                    run_id=rid,
                    input_id=meta.get("input_id"),
                    label=str(meta.get("input_name") or meta.get("idea") or rid),
                )
                self.record.set_meta(
                    entry_id,
                    {"size_class": meta.get("size_class"), "load_class": row0.load_class},
                )
                eid = entry_id
                rec = self.record
                ctx.budget.on_cost = lambda step, micros: rec.add_cost(eid, step, micros)
            guard = getattr(getattr(run_gateway, "gateway", None), "guard", None)
            if self.mode == "live" and guard is not None:
                ctx.budget.on_search_cost = GuardSpendBook(guard, rid, self.ids, period_scope)
            director = Director(ctx)
            live.director = director
            load = live.inp.load
            klass = load.load_class if load else "standard"
            await ctx.events.emit(
                "run.started",
                phase="intake",
                params={
                    "depth_word": ctx.events.labels.depth_word(klass),
                    "minutes": max(1, round(ctx.budget.soft.seconds / 60)),
                },
                detail={
                    "load_class": klass,
                    "load_score": load.score if load else 0,
                    "minutes": max(1, round(ctx.budget.soft.seconds / 60)),
                    "plan_source": live.inp.quality.plan_source,
                    "degraded": live.inp.quality.degraded,
                    "depth_word": ctx.events.labels.depth_word(klass),
                },
            )
            no_search = self.search is None
            if no_search or (row_cap is not None and row_cap <= 0):
                await ctx.warn("no_keys" if no_search else "budget_stop")
                director.skip()
            if live.pending_skip:
                director.skip()
            for tid in live.pending_cancels:
                await director.cancel_target(tid)
            result = await director.execute()
            await asyncio.shield(self._commit(live, ctx, result, started))
            status_for_record = result.status
        except (BudgetExceeded, CassetteMissing, LiveCallForbidden) as exc:
            await self._fail(live, f"{type(exc).__name__}", str(exc)[:160])
        except asyncio.CancelledError:
            await asyncio.shield(self._fail(live, "interrupted", "the run was cancelled"))
            raise
        except Exception as exc:  # a bug must not leave a run stuck: record it plainly and finish
            log.exception("research_run_failed", run_id=rid)
            await self._fail(live, "internal_error", f"{type(exc).__name__}")
        finally:
            self._finish_record(entry_id, status_for_record, rid)
            self._check_credits_later()
            self.live.pop(rid, None)
            self._running.discard(rid)
            self._pump_later()

    # --- a book run ------------------------------------------------------------------------------------
    async def _execute_book(self, live: LiveBook) -> None:
        rid = live.run_id
        set_current_run(rid)
        started = self.clock.now()
        entry_id: str | None = None
        status = "failed"
        ports: BookPorts | None = None
        try:
            await self.store.update_run(live.tenant_id, rid, status="running", started_at=started)
            assert self.book_ports is not None
            ports = self.book_ports()
            folder = (
                self.data_dir / "runs" / rid
                if self.data_dir is not None
                else Path(tempfile.mkdtemp(prefix="mde-research-book-"))
            )
            run_gateway = self.gateway
            if (
                self.gateway_factory is not None
                and self.control is not None
                and self.data_dir is not None
                and self.mode == "live"
            ):
                run_gateway = self.gateway_factory(
                    self.control, cassette_dir=folder / "cassettes" / "llm", for_book=True
                )
            ctx: BookContext | None = None

            def counters() -> Counters:
                if ctx is None:
                    return Counters()
                return Counters(
                    searches_used=ctx.pool.searches_used,
                    searches_ceiling=ctx.limits.searches,
                    pages_read=ctx.pool.pages_read,
                    facts_verified=ctx.finds_kept,
                    targets_done=ctx.steps_done,
                    targets_total=ctx.steps_total,
                    elapsed_s=int((self.clock.now() - started).total_seconds()),
                )

            writer = EventWriter(
                rid,
                self.store,
                self.catalog,
                clock=self.clock,
                ids=self.ids,
                counters=counters,
                language=self.language,
            )
            live.events = writer
            period = self.control.period_scope if self.control is not None else None
            ctx = open_book_run(
                live.given,
                run_id=rid,
                folder=folder,
                ports=ports,
                gateway=run_gateway,
                as_of=self.as_of,
                clock=self.clock,
                ids=self.ids,
                events=cast("Events", writer),
                cancel=live.cancel,
                extra_scopes=(period,) if period else (),
            )
            if self.record is not None and self.mode == "live":
                meta = (await self.get_row(live.tenant_id, rid)).meta or {}
                entry_id = self.record.start_entry(
                    "run",
                    run_id=rid,
                    input_id=meta.get("input_id"),
                    label=str(meta.get("input_name") or meta.get("idea") or rid),
                )
                self.record.set_meta(entry_id, {"size_class": meta.get("size_class")})
            size = live.given.pack.size
            expected = estimate(ctx, self.core) if self.core is not None else None
            await writer.emit(
                "run.started",
                phase="intake",
                params={"depth_word": writer.labels.depth_word("standard")},
                detail={
                    "load_class": size,
                    "depth_word": writer.labels.depth_word("standard"),
                    "expected": expected.model_dump() if expected is not None else None,
                },
            )
            try:
                outcome = await run_book(ctx)
            finally:
                self.service_notes = list(ports.notes)
                self._book_costs(rid, entry_id, ctx, ports, run_gateway)
                ledger = self.core.llm_budget_ledger if self.core is not None else None
                write_cost(folder, expected, ledger=ledger, run_id=rid)
            status = await asyncio.shield(self._commit_book(live, ctx, outcome, folder))
        except CallCancelled:
            status = "skipped"
            await asyncio.shield(self._end_skipped(live))
        except (BudgetExceeded, CassetteMissing, LiveCallForbidden, Waiting) as exc:
            await self._fail(live, f"{type(exc).__name__}", str(exc)[:160])
        except asyncio.CancelledError:
            await asyncio.shield(self._fail(live, "interrupted", "the run was cancelled"))
            raise
        except Exception as exc:  # a bug must not leave a run stuck
            log.exception("research_book_run_failed", run_id=rid)
            await self._fail(live, "internal_error", f"{type(exc).__name__}")
        finally:
            if ports is not None:
                with contextlib.suppress(Exception):
                    await ports.aclose()
            self._finish_record(entry_id, status, rid)
            self._check_credits_later()
            self.live.pop(rid, None)
            self._running.discard(rid)
            self._pump_later()

    def _book_costs(
        self,
        run_id: str,
        entry_id: str | None,
        ctx: BookContext,
        ports: BookPorts,
        gateway: Any,
    ) -> None:
        """What the run paid: model calls into the spend record; paid searches and pages into the record and ledger."""
        if self.mode != "live":
            return
        try:
            search = sum(x.cost_micros for x in read_trace(ctx.folder) if x.kind == "search")
            paid = getattr(ports, "paid_fetch_micros", None)
            search += paid() if paid is not None else 0
            if self.record is not None and entry_id is not None:
                for name, result in ctx.runner.calls if ctx.runner else []:
                    if result.cost_micros:
                        self.record.add_cost(entry_id, name, result.cost_micros)
                if search:
                    self.record.add_cost(entry_id, "search", search)
            guard = getattr(getattr(gateway, "gateway", None), "guard", None)
            if guard is not None and search:
                period = self.control.period_scope if self.control is not None else None
                GuardSpendBook(guard, run_id, self.ids, period)(search, "search")
        except Exception:  # the record must never break a run
            log.exception("research_book_costs_failed", run_id=run_id)

    async def _commit_book(
        self, live: LiveBook, ctx: BookContext, outcome: BookOutcome, folder: Path
    ) -> str:
        """Store the book and end the run with the book's own status."""
        rid = live.run_id
        writer = live.events
        assert writer is not None
        book = outcome.book
        if book is None:
            if live.cancel.cancelled:
                await self._end_skipped(live)
                return "skipped"
            reason = outcome.reason or (
                f"{outcome.waiting} calls have no answer" if outcome.waiting else "no book"
            )
            await self._fail(live, "no_book", reason[:160])
            return "failed"
        await self.store.update_run(live.tenant_id, rid, status="committing")
        dumped = book.to_json_dict()
        _write_print(folder, book)
        run_credits = self._run_credits(rid)
        events = await self.store.events_after(rid, 0, limit=100_000)
        evidence: dict[str, Any] = {
            "book": True,
            "events": [e.model_dump(mode="json") for e in events],
        }
        if run_credits:
            evidence["credits"] = run_credits
        digest = hash_json(dumped)
        await self.store.save_result(rid, dumped, evidence, digest)
        _write_json(folder, dumped)
        row = await self.get_row(live.tenant_id, rid)
        meta = {**(row.meta or {}), "cost": read_cost(folder)}
        if run_credits:
            meta["credits"] = run_credits
        await self.store.update_run(
            live.tenant_id,
            rid,
            meta=meta,
            status=book.status,
            finished_at=self.clock.now(),
            result_status=book.status,
            content_hash=digest,
            reason=outcome.reason
            or (("; ".join(book.gaps)[:300] or None) if book.status == "partial" else None),
        )
        counts = {
            "status": book.status,
            "facts": len(book.finds),
            "pages": ctx.pool.pages_read,
            "searches": ctx.pool.searches_used,
        }
        await writer.emit(
            "run.finished", phase="commit", params=counts, detail={**counts, "usd": ""}
        )
        return book.status

    async def _end_skipped(self, live: LiveBook) -> None:
        """Stopped before there was a book. What the run saved stays in its folder."""
        row = await self.get_row(live.tenant_id, live.run_id)
        if live.events is not None:
            await live.events.emit(
                "run.skipped",
                phase="commit",
                params={"facts": 0},
                detail={"status": "skipped"},
            )
        await self.store.update_run(
            row.tenant_id,
            row.run_id,
            status="skipped",
            finished_at=self.clock.now(),
            reason="stopped",
            result_status="skipped",
        )

    def _finish_record(self, entry_id: str | None, status: str, run_id: str) -> None:
        if entry_id is None or self.record is None:
            return
        try:
            credits = self._run_credits(run_id)
            if credits:
                self.record.update_meta(entry_id, {"credits": credits})
        except Exception:  # the record must never break a run
            log.exception("research_spend_credits_failed", run_id=run_id)
        try:
            has_ledger = self.control is not None and self.control.ledger_path.is_file()
            ledger = (
                ledger_run_spend(self.control.ledger_path, run_id)
                if has_ledger and self.control
                else None
            )
            self.record.finish_entry(entry_id, status, ledger_micros=ledger)
        except Exception:  # the record must never break a run
            log.exception("research_spend_finish_failed", run_id=run_id)

    async def _commit(
        self, live: LiveRun, ctx: RunContext, result: DirectorResult, started: datetime
    ) -> None:
        rid = live.run_id
        await self.store.update_run(live.tenant_id, rid, status="committing")
        finished = self.clock.now()
        use_model = result.status != "skipped" and not ctx.run_cancel.cancelled
        output, evidence = await assemble_output(
            ctx, result, use_model=use_model, started_at=started, finished_at=finished
        )
        dumped = output.to_json_dict()
        events = await self.store.events_after(rid, 0, limit=100_000)
        cs = self.catalog.ceilings.for_class(
            live.inp.load.load_class if live.inp.load else "standard"
        )
        vctx = ValidationContext(
            output=dumped,
            evidence=evidence,
            inp=live.inp,
            catalog=self.catalog,
            plan=ctx.plan,
            events=events,
            ceilings_hard=cs.hard.model_dump(),
            store_tokens=cs.store_tokens,
            chunk_items=cs.chunk_items,
            digest_tokens=cs.digest_tokens,
        )
        violations = run_all(vctx)
        refused = must_refuse(violations)
        if refused:
            raise RuntimeError(
                "commit refused: " + "; ".join(f"{v.rule} {v.message}" for v in refused)
            )
        enforced = [v for v in violations if v.rule in ENFORCED and v.severity == "error"]
        if enforced and dumped.get("status") == "complete":
            dumped["status"] = (
                "partial"  # a bug in the assembler: still committed, never claimed as complete
            )
            dumped["run"]["notes"] = [
                *dumped["run"].get("notes", []),
                f"validation: {enforced[0].rule} {enforced[0].message}"[:200],
            ]
            await ctx.warn("validation_failed")
        by_rule: dict[str, int] = {}
        for v_ in violations:
            by_rule[v_.rule] = by_rule.get(v_.rule, 0) + 1
        dumped["validation"] = {
            "errors": sum(1 for v_ in violations if v_.severity == "error"),
            "warnings": sum(1 for v_ in violations if v_.severity != "error"),
            "by_rule": dict(sorted(by_rule.items())),
        }
        evidence["validation"] = [
            {"rule": v.rule, "message": v.message, "item_id": v.item_id, "severity": v.severity}
            for v in violations
        ]
        evidence["events"] = [e.model_dump(mode="json") for e in events]
        # Credits the providers billed this run (advisory): beside the result (evidence), never inside research.json.
        run_credits = self._run_credits(rid)
        if run_credits:
            evidence["credits"] = run_credits
        digest = content_hash(dumped)
        await self.store.save_result(rid, dumped, evidence, digest)
        status = str(dumped["status"])
        extra: dict[str, Any] = {}
        if run_credits:
            row_now = await self.get_row(live.tenant_id, rid)
            extra["meta"] = {**(row_now.meta or {}), "credits": run_credits}
        await self.store.update_run(
            live.tenant_id,
            rid,
            status=status,
            finished_at=finished,
            result_status=status,
            content_hash=digest,
            reason=result.reason,
            **extra,
        )
        counts = {
            "status": status,
            "facts": ctx.verified_count(),
            "pages": ctx.budget.pages_read,
            "searches": ctx.budget.searches_used,
            "usd": output.budget.usd,
            "elapsed_s": int(ctx.budget.elapsed()),
            "stages": {k: round(v) for k, v in sorted(ctx.timings.items())},
            "cost_by_step": {
                k: format(Decimal(micros_to_usd(v)).quantize(Decimal("0.0001")), "f")
                for k, v in sorted(ctx.budget.by_step.items())
            },
            "fallbacks": output.run.fallbacks,
        }
        terminal = {
            "complete": "run.finished",
            "partial": "run.finished",
            "skipped": "run.skipped",
            "failed": "run.failed",
        }[status]
        detail = (
            counts
            if terminal != "run.failed"
            else {
                "status": status,
                "reason": result.reason or "failed",
                "code": result.reason or "failed",
            }
        )
        await ctx.events.emit(
            terminal,
            phase="commit",
            params={
                **counts,
                "reason": ctx.events.labels.warning(result.reason or "model_failed")
                if terminal == "run.failed"
                else "",
            },
            detail=detail,
        )

    async def _fail(self, live: LiveRun | LiveBook, code: str, message: str) -> None:
        """A run that could not finish: say so plainly (event + status); never raise."""
        rid = live.run_id
        try:
            writer = (
                live.events
                if isinstance(live, LiveBook)
                else (live.ctx.events if live.ctx is not None else None)
            )
            if writer is not None:
                await writer.emit(
                    "run.failed",
                    phase="commit",
                    params={"reason": message or code},
                    detail={"status": "failed", "reason": message or code, "code": code},
                )
            await self.store.update_run(
                live.tenant_id,
                rid,
                status="failed" if code != "interrupted" else "interrupted",
                finished_at=self.clock.now(),
                reason=message or code,
                result_status="failed",
            )
        except Exception:  # pragma: no cover - last resort
            log.exception("research_fail_record_failed", run_id=rid)

    # --- commands -------------------------------------------------------------------------------------------
    async def get_row(self, tenant_id: str, run_id: str) -> RunRow:
        row = await self.store.get_run(tenant_id, run_id)
        if row is None:
            raise NotFound(f"run {run_id}")
        return row

    async def skip(self, tenant_id: str, run_id: str) -> RunRow:
        row = await self.get_row(tenant_id, run_id)
        if row.status not in ACTIVE_STATUSES:
            return row
        live = self.live.get(run_id)
        if isinstance(live, LiveBook):
            live.cancel.cancel("skipped")
        elif live is not None:
            if live.director is not None:
                live.director.skip()
            else:
                live.pending_skip = True
        await self.store.update_run(tenant_id, run_id, skip_requested=True)
        return await self.get_row(tenant_id, run_id)

    async def cancel_target(self, tenant_id: str, run_id: str, target_id: str) -> bool:
        await self.get_row(tenant_id, run_id)
        live = self.live.get(run_id)
        if live is None or isinstance(live, LiveBook):  # a book has no single targets to cancel
            return False
        if live.director is None:
            live.pending_cancels.append(target_id)
            return True
        return await live.director.cancel_target(target_id)

    async def reject_item(
        self, tenant_id: str, run_id: str, item_id: str, reason: str = ""
    ) -> None:
        await self.get_row(tenant_id, run_id)
        result = await self.store.get_result(run_id)
        if result is None or not any(i["id"] == item_id for i in result.get("items", [])):
            raise NotFound(f"item {item_id}")
        await self.store.add_decision(
            Decision(
                run_id=run_id,
                item_id=item_id,
                kind="reject",
                reason=reason[:300],
                at=self.clock.now(),
            )
        )

    # --- reading -------------------------------------------------------------------------------------------
    async def snapshot(self, tenant_id: str, run_id: str) -> RunSnapshot:
        row = await self.get_row(tenant_id, run_id)
        events = await self.store.events_after(run_id, 0, limit=100_000)
        view = fold(events)
        started = view["started"]
        return RunSnapshot(
            run_id=row.run_id,
            program_id=row.program_id,
            status=row.status,  # type: ignore[arg-type]
            phase=view["phase"],
            round=view["round"],
            started_at=row.started_at,
            finished_at=row.finished_at,
            load_class=row.load_class,
            load_score=row.load_score,
            depth_word=started.get("depth_word"),
            plan_source=row.plan_source,
            input_quality=(row.input_json or {}).get("quality", {}),
            counters=view["counters"],
            targets=view["targets"],
            declined=view["declined"],
            entities=view["entities"],
            feed=view["feed"],
            facts=view["facts"],
            slots_required=view["slots_required"],
            last_seq=view["last_seq"],
            result_status=row.result_status,
            content_hash=row.content_hash,
            reason=row.reason,
        )

    async def result(self, tenant_id: str, run_id: str) -> dict[str, Any]:
        await self.get_row(tenant_id, run_id)
        res = await self.store.get_result(run_id)
        if res is None:
            raise NotFound("result not committed yet")
        return res

    # --- reading a committed run (results, review, sources, report, metrics, spot-check) ----------------------------
    async def _committed(self, tenant_id: str, run_id: str) -> tuple[RunRow, dict[str, Any]]:
        row = await self.get_row(tenant_id, run_id)
        res = await self.store.get_result(run_id)
        if res is None:
            raise NotFound("result not committed yet")
        if res.get("schema") == BOOK_SCHEMA:
            raise NotFound("this run wrote a research book, which has no item views")
        return row, res

    async def _rejected(self, run_id: str) -> set[str]:
        return {d.item_id for d in await self.store.list_decisions(run_id) if d.kind == "reject"}

    async def _index(
        self, tenant_id: str, run_id: str
    ) -> tuple[ReviewIndex, dict[str, Any], dict[str, Any]]:
        """The review index of a committed run (built once: a committed run never changes)."""
        _row, res = await self._committed(tenant_id, run_id)
        cached = self._review_cache.get(run_id)
        evidence = await self.store.get_evidence(run_id) or {}
        if cached is None:
            cached = build_index(res, evidence, self.catalog.lanes.kinds)
            self._review_cache[run_id] = cached
            while len(self._review_cache) > 6:
                self._review_cache.pop(next(iter(self._review_cache)))
        return cached, res, evidence

    async def overview(self, tenant_id: str, run_id: str) -> dict[str, Any]:
        row, res = await self._committed(tenant_id, run_id)
        out = overview(res, await self.store.get_evidence(run_id), await self._rejected(run_id))
        out.update(
            input_name=(row.meta or {}).get("input_name"),
            size_class=(row.meta or {}).get("size_class"),
            created_at=row.created_at.isoformat(),
            finished_at=row.finished_at.isoformat() if row.finished_at else None,
            content_hash=row.content_hash,
            spend_micros=self._spend_by_run().get(run_id, 0),
            metrics=run_metrics(res, await self.store.get_evidence(run_id) or {}),
        )
        return out

    async def review_items(self, tenant_id: str, run_id: str, **params: Any) -> dict[str, Any]:
        index, _res, _ev = await self._index(tenant_id, run_id)
        return review_page(index, await self._rejected(run_id), **params)

    async def sources(self, tenant_id: str, run_id: str, **params: Any) -> dict[str, Any]:
        index, _res, _ev = await self._index(tenant_id, run_id)
        return sources_page(index, **params)

    async def report(self, tenant_id: str, run_id: str) -> str:
        _row, res = await self._committed(tenant_id, run_id)
        evidence = await self.store.get_evidence(run_id) or {}
        return render_report(res, evidence, await self._rejected(run_id), self.catalog.lanes.kinds)

    async def metrics(self, tenant_id: str, run_id: str) -> dict[str, Any]:
        _row, res = await self._committed(tenant_id, run_id)
        return run_metrics(res, await self.store.get_evidence(run_id) or {})

    async def compact(self, tenant_id: str, program_id: str) -> dict[str, Any]:
        res = await self.latest(tenant_id, program_id)
        return compact_view(res, asm_call.default_notes())

    async def decisions(self, tenant_id: str, program_id: str) -> list[dict[str, Any]]:
        row = await self.store.latest_committed(tenant_id, program_id)
        if row is None:
            raise NotFound(f"research for program {program_id}")
        return [
            {
                "run_id": d.run_id,
                "item_id": d.item_id,
                "kind": d.kind,
                "reason": d.reason,
                "at": d.at.isoformat(),
            }
            for d in await self.store.list_decisions(row.run_id)
        ]

    async def latest_with_decisions(self, tenant_id: str, program_id: str) -> dict[str, Any]:
        """The newest committed result with the owner's rejections applied: rejected items are flagged ``withdrawn``
        and listed in ``rejected_ids``. The committed (hashed) file itself is never changed."""
        row = await self.store.latest_committed(tenant_id, program_id)
        res = await self.latest(tenant_id, program_id)
        rejected = await self._rejected(row.run_id) if row else set()
        for it in res.get("items", []):
            if it["id"] in rejected and "withdrawn" not in it.get("flags", []):
                it["flags"] = sorted([*it.get("flags", []), "withdrawn"])
        res["rejected_ids"] = sorted(rejected)
        return res

    # --- spot-check -----------------------------------------------------------------------------------------------
    @property
    def spot_checks(self) -> SpotCheckStore:
        root = (self.data_dir or Path(".runtime")) / "spot-checks"
        return SpotCheckStore(root)

    async def new_spot_check(
        self, tenant_id: str, run_ids: list[str], seed: int | None = None, per_run: int = 20
    ) -> dict[str, Any]:
        if not run_ids:
            raise Conflict("Pick at least one run.")
        chosen = (
            seed
            if seed is not None
            else int(hashlib.sha256("|".join(sorted(run_ids)).encode()).hexdigest()[:8], 16)
        )
        cards: list[dict[str, Any]] = []
        for rid in run_ids:
            index, _res, _ev = await self._index(tenant_id, rid)
            rejected = await self._rejected(rid)
            items = [{**i, "rejected": i["id"] in rejected} for i in index.items]
            cards += draw(items, rid, chosen, per_run)
        check = {
            "id": self.ids.new("chk"),
            "seed": chosen,
            "run_ids": list(run_ids),
            "per_run": per_run,
            "created_at": self.clock.now().isoformat(),
            "cards": cards,
            "verdicts": {},
        }
        self.spot_checks.save(check)
        return check

    async def set_verdict(self, check_id: str, card_key: str, verdict: str) -> dict[str, Any]:
        if verdict not in VERDICTS:
            raise Conflict("Unknown verdict.")
        check = self.spot_checks.get(check_id)
        if check is None:
            raise NotFound(f"spot-check {check_id}")
        if not any(c["key"] == card_key for c in check["cards"]):
            raise NotFound(f"card {card_key}")
        check["verdicts"][card_key] = verdict
        self.spot_checks.save(check)
        return summarize(check)

    async def latest(self, tenant_id: str, program_id: str) -> dict[str, Any]:
        row = await self.store.latest_committed(tenant_id, program_id)
        res = await self.store.get_result(row.run_id) if row else None
        if res is None:
            raise NotFound(f"research for program {program_id}")
        return res

    async def review(self, tenant_id: str, program_id: str) -> dict[str, Any]:
        row = await self.store.latest_committed(tenant_id, program_id)
        res = await self.store.get_result(row.run_id) if row else None
        if row is None or res is None:
            raise NotFound(f"research for program {program_id}")
        rejected = {
            d.item_id for d in await self.store.list_decisions(row.run_id) if d.kind == "reject"
        }
        lanes = self.catalog.lanes.kinds
        items = []
        for it in res.get("items", []):
            flags = sorted({*it.get("flags", []), *(["withdrawn"] if it["id"] in rejected else [])})
            items.append(
                {
                    **it,
                    "flags": flags,
                    "lane": (lanes[it["kind"]].lanes[0] if it["kind"] in lanes else "blueprint"),
                    "rejected": it["id"] in rejected,
                }
            )
        body = {
            k: res.get(k)
            for k in (
                "profile",
                "coverage",
                "budget",
                "input_quality",
                "norms",
                "suggestions",
                "confirm",
                "gaps",
                "conflicts",
                "slices",
            )
        }
        return {
            "run_id": row.run_id,
            "status": res.get("status"),
            "content_hash": row.content_hash,
            **body,
            "items": items,
        }

    # --- lifecycle ----------------------------------------------------------------------------------------------
    async def _terminal(
        self, row: RunRow, type_: str, code: str, message: str, *, status: str
    ) -> None:
        """Give a run that ended outside its own task a terminal event, then set its status. Never raises."""
        try:
            writer = EventWriter(
                row.run_id,
                self.store,
                self.catalog,
                clock=self.clock,
                ids=self.ids,
                counters=lambda: Counters(),
                language=self.language,
            )
            writer.seq = await self.store.last_seq(row.run_id)
            await writer.emit(
                type_,
                phase="commit",
                params={"reason": message},
                detail={"status": "failed", "reason": message, "code": code},
            )
        except Exception:
            log.exception("research_terminal_event_failed", run_id=row.run_id)
        try:
            await self.store.update_run(
                row.tenant_id,
                row.run_id,
                status=status,
                finished_at=self.clock.now(),
                reason=message,
                result_status="failed",
            )
        except Exception:
            log.exception("research_terminal_status_failed", run_id=row.run_id)

    async def _last_activity(self, row: RunRow) -> datetime:
        seq = await self.store.last_seq(row.run_id)
        if seq:
            ev = await self.store.events_after(row.run_id, seq - 1, limit=1)
            if ev:
                return ev[-1].ts
        return row.started_at or row.created_at

    async def recover(self) -> int:
        """At startup: runs that were active when the process stopped become ``interrupted`` WITH a terminal event.

        A single-process store (the file store) owns every run in it, so all active runs are orphans. A shared store
        (PostgreSQL) may hold a live run of another process: only runs with no event for ``stale_after_s`` count.
        """
        n = 0
        now = self.clock.now()
        for row in await self.store.active_runs():
            if row.run_id in self.live:
                continue
            if not self.own_store and (now - await self._last_activity(row)) < timedelta(
                seconds=self.stale_after_s
            ):
                continue
            await self._terminal(
                row,
                "run.failed",
                "interrupted",
                "The server restarted while this run was in progress. What it spent is recorded.",
                status="interrupted",
            )
            n += 1
        return n

    async def sweep_stale(self) -> int:
        """A run (not owned by this process) with no event for ``stale_after_s`` becomes ``failed: stalled``."""
        n = 0
        now = self.clock.now()
        for row in await self.store.active_runs():
            if row.run_id in self.live:
                continue
            if (now - await self._last_activity(row)) >= timedelta(seconds=self.stale_after_s):
                await self._terminal(
                    row,
                    "run.failed",
                    "stalled",
                    "This run stopped reporting and was marked as failed so its input is free again.",
                    status="failed",
                )
                n += 1
        return n

    # --- listing and budget ----------------------------------------------------------------------------------
    async def list_runs(self, tenant_id: str, limit: int = 200) -> list[dict[str, Any]]:
        rows = await self.store.list_runs(tenant_id, limit)
        spent = self._spend_by_run()
        out = []
        for r in rows:
            out.append(
                {
                    "run_id": r.run_id,
                    "program_id": r.program_id,
                    "status": r.status,
                    "result_status": r.result_status,
                    "load_class": r.load_class,
                    "load_score": r.load_score,
                    "input_id": (r.meta or {}).get("input_id"),
                    "input_name": (r.meta or {}).get("input_name"),
                    "size_class": (r.meta or {}).get("size_class"),
                    "idea": (r.meta or {}).get("idea"),
                    "created_at": r.created_at.isoformat(),
                    "started_at": r.started_at.isoformat() if r.started_at else None,
                    "finished_at": r.finished_at.isoformat() if r.finished_at else None,
                    "reason": r.reason,
                    "content_hash": r.content_hash,
                    "queue_position": self.queue_position(r.run_id),
                    "spend_micros": spent.get(r.run_id, 0),
                }
            )
        return out

    def _spend_by_run(self) -> dict[str, int]:
        if self.record is None:
            return {}
        out: dict[str, int] = {}
        for e in self.record.data["entries"]:
            if e.get("run_id"):
                out[e["run_id"]] = out.get(e["run_id"], 0) + int(e["total_micros"])
        return out

    async def ping(self) -> dict[str, Any]:
        """Preflight ping (about USD 0.01): one search and one tiny model call, booked in the spend record."""
        from mde_research_agent.calls import check as check_call
        from mde_research_agent.calls.base import CallRunner
        from mde_research_agent.ports.search import SearchRequest

        self._require_ready()
        assert self.search is not None
        entry = self.record.start_entry("ping", label="preflight ping") if self.record else None
        period = self.control.period_scope if self.control else None
        out: dict[str, Any] = {"search": {"ok": False}, "model": {"ok": False}}
        try:
            try:
                res = await self.search.search(
                    SearchRequest(query="mobile app onboarding", max_results=3)
                )
                out["search"] = {"ok": True, "provider": res.provider, "results": len(res.hits)}
                if entry and self.record:
                    self.record.add_cost(entry, f"search.{res.provider}", res.cost_micros)
                if res.cost_micros and self.mode == "live":
                    guard = getattr(getattr(self.gateway, "gateway", None), "guard", None)
                    if guard is not None:
                        GuardSpendBook(guard, "ping", self.ids, period)(
                            res.cost_micros, res.provider
                        )
            except Exception as exc:
                out["search"] = {"ok": False, "error": type(exc).__name__}
            try:
                runner = CallRunner(
                    self.gateway,
                    run_id="ping",
                    ids=self.ids,
                    extra_scopes=(period,) if period else (),
                )
                item = check_call.CheckItem(
                    id="P1", claim="Water boils at 100 C.", quote="Water boils at 100 C."
                )
                r = await runner.run(check_call.SPEC, check_call.CheckIn(items=[item]))
                out["model"] = {"ok": not r.failed, "cost_micros": r.cost_micros}
                if entry and self.record:
                    self.record.add_cost(entry, "probe", r.cost_micros)
            except Exception as exc:
                out["model"] = {"ok": False, "error": type(exc).__name__}
        finally:
            if entry and self.record:
                self.record.finish_entry(entry, "done")
        return out

    # --- provider credits (advisory: they warn, they never block) -------------------------------------------------------
    def _run_credits(self, run_id: str) -> dict[str, int]:
        """What the providers billed one run, per provider (empty without a ledger or without searches)."""
        if self.credits is None:
            return {}
        try:
            return self.credits.run_credits(run_id)
        except Exception:  # advisory: never break a run
            log.exception("research_credits_read_failed", run_id=run_id)
            return {}

    def _credit_hint(self) -> dict[str, Any]:
        """Expected credits per size class (``data/estimates.yaml``; measured medians once runs exist)."""
        if self.estimates is None:
            return {}
        entries = self.record.data["entries"] if self.record else []
        return {
            cls: self.estimates.for_class(cls, entries).get("credits", {})
            for cls in self.estimates.data["classes"]
        }

    def credits_status(self) -> dict[str, Any]:
        """The ``GET /api/credits`` body. Reads the ledger file only: no network, no cost."""
        if self.credits is None:
            return {"enabled": False, "providers": [], "per_run": [], "estimate_hint": {}}
        snap = self.credits.snapshot()
        hint = self._credit_hint()
        small = hint.get("small", {})
        need = {p: int(small[p]["high"]) for p in credit_ledger_module.PROVIDERS if p in small}
        wait = max(0.0, self._credits_next_ok - self._mono())
        return {
            "enabled": True,
            "providers": describe(snap, need_high=need, keys=keys_present(self.settings)),
            "per_run": per_run(snap),
            "estimate_hint": hint,
            "primary": self.search.name if self.search is not None else None,
            "write_failed": bool(snap.get("write_failed")),
            "check": {**self._credits_check, "wait_s": math.ceil(wait)},
        }

    def _key_fingerprint(self, provider: str) -> str | None:
        secret = getattr(self.settings, f"{provider}_api_key", None)
        value = secret.get_secret_value() if secret is not None else ""
        return key_fingerprint(value) if value else None

    async def refresh_credits(self) -> dict[str, Any]:
        """Ask Tavily for its own credit count (``GET /usage``) and store the reading. Never raises.

        Throttled to one call a minute (and longer after a 429's ``Retry-After``). Without a key, a ledger or an HTTP
        client it does nothing. Serper has no balance endpoint: it is counted from each answer's ``credits``.
        """
        try:
            return await self._refresh_credits()
        except Exception:  # advisory: a problem here is never a problem for a run
            log.exception("research_credits_refresh_failed")
            return {"done": False, "throttled": False, "error": "internal"}

    async def _refresh_credits(self) -> dict[str, Any]:
        from mde_research_agent.adapters.search.usage import fetch_tavily_usage

        secret = self.settings.tavily_api_key
        key = secret.get_secret_value() if secret is not None else ""
        if self.credits is None or self.credits_http is None or not key:
            return {"done": False, "throttled": False, "error": "not_available"}
        async with self._credits_lock:
            now = self._mono()
            if now < self._credits_next_ok:
                return {
                    "done": False,
                    "throttled": True,
                    "wait_s": math.ceil(self._credits_next_ok - now),
                    "error": self._credits_check.get("error"),
                }
            self._credits_next_ok = (
                now + CREDITS_THROTTLE_S
            )  # a failed call waits too: never hammer the endpoint
            result = await fetch_tavily_usage(key, self.credits_http, now=self.clock.now())
            self._credits_check = {
                "checked_at": self.clock.now().isoformat(),
                "error": result.error,
            }
            if result.reading is not None:
                await asyncio.to_thread(
                    self.credits.record_reading,
                    "tavily",
                    result.reading,
                    fingerprint=key_fingerprint(key),
                )
            elif result.retry_after:
                self._credits_next_ok = now + min(
                    max(CREDITS_THROTTLE_S, result.retry_after), CREDITS_BACKOFF_MAX_S
                )
            return {"done": result.reading is not None, "throttled": False, "error": result.error}

    def _check_credits_later(self) -> None:
        """After a run: read Tavily's count in the background (never delays the run's own end)."""
        if self.credits is None or self.credits_http is None:
            return
        with contextlib.suppress(RuntimeError):
            task = asyncio.get_running_loop().create_task(self.refresh_credits())
            self._background.add(task)
            task.add_done_callback(self._background.discard)

    async def set_credit_baseline(
        self, provider: str, kind: str, amount: int, limit: int | None = None
    ) -> dict[str, Any]:
        """The owner's reading of a balance. ``ValueError`` (a plain sentence) on an impossible figure."""
        if self.credits is None:
            raise NotFound("credits")
        await asyncio.to_thread(
            self.credits.set_baseline,
            provider,
            kind,
            amount,
            limit,
            fingerprint=self._key_fingerprint(provider),
        )
        return self.credits_status()

    def budget_status(self) -> dict[str, Any]:
        if self.control is None:
            return {"enabled": False}
        s = self.control.state().as_dict()
        s["enabled"] = True
        s["write_failed"] = bool(self.record and self.record.write_failed)
        s["active_runs"] = len(self.live)
        return s

    async def restart_budget(self) -> dict[str, Any]:
        """Close the budget period and start the next at 0 (history kept). Refused while any run is active."""
        if self.control is None:
            raise NotFound("budget")
        if self.live or self.queue:
            raise Conflict(
                "A run is in progress: wait for it to finish before restarting the budget."
            )
        self.control.restart()
        if self.gateway_factory is not None:
            self.gateway = self.gateway_factory(self.control)
        return self.budget_status()

    async def wait(self, run_id: str, timeout_s: float = 30.0) -> None:
        live = self.live.get(run_id)
        if live is not None and live.task is not None:
            await asyncio.wait_for(asyncio.shield(live.task), timeout=timeout_s)

    async def aclose(self) -> None:
        for live in list(self.live.values()):
            if live.task is not None and not live.task.done():
                live.task.cancel()
        for live in list(self.live.values()):
            if live.task is not None:
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await live.task
        for task in list(self._background):
            task.cancel()
        for task in list(self._background):
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await task
        for closer in self._closers:
            try:
                res = closer()
                if asyncio.iscoroutine(res):
                    await res
            except Exception:  # noqa: S110
                pass
        await self.store.aclose()


class _NoSearch:
    """Stands in when no search provider is configured: the run is skipped before it is ever called."""

    name = "none"

    class capabilities:
        page_content = False

    async def search(self, request: Any) -> Any:  # pragma: no cover - never called
        raise RuntimeError("no search provider configured")
