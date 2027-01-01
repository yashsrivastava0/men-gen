"""The composition root of the Research APP: live models and the live web only.

There is no way to select a test double from here: no in-memory store, no fake search or fetch, no mock model
mode. ``compose_app`` always runs the gateway in live mode; when a search key is missing it still builds a service so
the front end can explain, and that service refuses every start-run action with a plain message (names of variables
only, never values). Tests and the developer scripts build their own services from ``assemble_service`` with doubles that
live in ``tests/support/``.
"""

from __future__ import annotations

import contextlib
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_UP, Decimal
from pathlib import Path
from typing import Any

import httpx

from mde_core.clock import Clock, SystemClock
from mde_core.money import usd_to_micros
from mde_core.settings import Settings, load_settings
from mde_llm_gateway import InProcessGatewayClient, StaticRegistry, create_gateway
from mde_llm_gateway.factory import route_problems, routes_share_vendor
from mde_research_agent.adapters.proxy import open_client, proxy_set
from mde_research_agent.adapters.services import (
    book_services,
    default_service,
    engine_services,
    missing_book_key,
    missing_engine_key,
    services,
)
from mde_research_agent.calls.registry import all_specs
from mde_research_agent.catalog import load_catalog
from mde_research_agent.config import (
    ResearchSettings,
    choose_provider,
    data_dir,
    engine_key_present,
    gateway_config,
    load_research_settings,
    research_budget_config,
)
from mde_research_agent.ids import Ids, UlidIds
from mde_research_agent.ports.bundle import BookPorts
from mde_research_agent.ports.fetch import FetchPort
from mde_research_agent.ports.search import SearchError, SearchPort, SearchRequest
from mde_research_agent.service import ResearchService
from mde_research_agent.spend.credits import FILE_NAME as CREDITS_FILE
from mde_research_agent.spend.credits import CreditLedger, current_run_id
from mde_research_agent.store.ports import Store

DEFAULT_PROVIDER = default_service()


def guard_cap_usd(core: Settings, total_usd: Decimal) -> Decimal:
    """The gateway cap this app needs so ``total_usd`` is the real ceiling.

    The guard's must-run tripwire sits at 80% of its cap and refuses ordinary calls above it, so a cap of
    ``total / 0.8`` (plus a 4% margin for reservations in flight) keeps the whole total usable. The repo clamp is
    8.00. The environment's ``LLM_BUDGET_USD`` is used when it is already higher.
    """
    need = (total_usd / Decimal("0.8") * Decimal("1.04")).quantize(
        Decimal("0.01"), rounding=ROUND_UP
    )
    return max(core.llm_budget_usd, need)


def credit_ledger(settings: ResearchSettings, *, clock: Clock | None = None) -> CreditLedger:
    """The global credit ledger of the app: ``<data_dir>/provider-credits.json`` (``RESEARCH_DATA_DIR`` moves it).

    One file for the whole app, outside the budget periods. Tests point ``RESEARCH_DATA_DIR`` (or pass their own
    ``CreditLedger``) at a temporary folder; they never touch the owner's file.
    """
    return CreditLedger(data_dir(settings) / CREDITS_FILE, clock=clock)


def build_ports(
    provider: str,
    settings: ResearchSettings,
    *,
    client: httpx.AsyncClient | None = None,
    credits: CreditLedger | None = None,
) -> tuple[SearchPort | None, FetchPort, list[Any]]:
    """``(search, fetch, closers)`` for ``tavily``, ``serper`` or ``none`` (no key: no search, the app explains).

    Each real adapter is wrapped in ``MeteredSearch`` (below failover and cache) so the credits every provider billed
    are booked in the global ledger: ``credits`` if given, else the app's own ledger under the settings' data folder.
    """
    from mde_research_agent.adapters.fetch.http import HttpFetcher
    from mde_research_agent.adapters.search.metered import MeteredSearch

    closers: list[Any] = []
    proxy = proxy_set()
    http = client or open_client(timeout=15.0, through_proxy=proxy)
    if client is None:
        closers.append(http.aclose)
    fetch = HttpFetcher(
        client=http, user_agent=settings.research_user_agent, resolve_names=not proxy
    )
    adapter = _engine_adapter(provider, settings, http)
    if adapter is None:
        return None, fetch, closers
    ledger = credits if credits is not None else credit_ledger(settings)
    return MeteredSearch(adapter, ledger, provider), fetch, closers


def _engine_adapter(
    name: str, settings: ResearchSettings, client: httpx.AsyncClient
) -> SearchPort | None:
    """The adapter of one keyed service, or None (unknown, or no key)."""
    from mde_research_agent.adapters.search.serper import SerperAdapter
    from mde_research_agent.adapters.search.tavily import TavilyAdapter

    builders: dict[str, Any] = {"tavily": TavilyAdapter, "serper": SerperAdapter}
    service = next((s for s in services() if s.name == name), None)
    if service is None or name not in builders:
        return None
    key = settings.key_of(service.key_field)
    return builders[name](key, client=client) if key else None


@dataclass
class LivePorts(BookPorts):
    """The real ports, plus the money the page reader paid from the service's prepaid balance."""

    paid_fetch_micros: Callable[[], int] = lambda: 0


def build_book_ports(
    settings: ResearchSettings,
    *,
    clock: Clock | None = None,
    client: httpx.AsyncClient | None = None,
    credits: CreditLedger | None = None,
) -> BookPorts:
    """The outside world of a book run: the services of ``data/providers.yaml`` that have a key, in their order, each the
    reserve of the one before; the store search; the page reader and the picture reader. No service is asked without a
    key: with none at all it raises ``LiveNotReady``."""
    from mde_research_agent.adapters.fetch.chain import ChainFetch
    from mde_research_agent.adapters.fetch.http import HttpFetcher
    from mde_research_agent.adapters.fetch.keenable import KeenableReader
    from mde_research_agent.adapters.fetch.pictures import PictureFetcher
    from mde_research_agent.adapters.search.app_store import (
        AppStoreReviews,
        AppStoreSearch,
        AppStoreService,
    )
    from mde_research_agent.adapters.search.caching import CachingSearch
    from mde_research_agent.adapters.search.failover import FailoverSearch
    from mde_research_agent.adapters.search.keenable import (
        NOTE_NO_KEY,
        KeenableClient,
        KeenableSearch,
    )
    from mde_research_agent.adapters.search.metered import MeteredSearch
    from mde_research_agent.book.limits import limits_for

    proxy = proxy_set()
    notes: list[str] = []
    closers: list[Any] = []
    if client is None:
        fixed = open_client(timeout=30.0, through_proxy=True)  # the fixed service hosts
        free = open_client(timeout=15.0, through_proxy=proxy)  # any public address
        closers += [fixed.aclose, free.aclose]
    else:
        fixed = free = client
    ledger = credits if credits is not None else credit_ledger(settings, clock=clock)
    fetch_own = HttpFetcher(client=free, user_agent=settings.book_agent, resolve_names=not proxy)
    chain: list[SearchPort] = []
    reader: KeenableReader | None = None
    for service in book_services():
        if service.reads_pages:  # Keenable: searches and reads pages
            if not (key := settings.key_of(service.key_field)):
                notes.append(NOTE_NO_KEY)
                continue
            keenable = KeenableClient(
                key, client=fixed, base_url=service.base_url, on_note=notes.append
            )
            chain.append(MeteredSearch(KeenableSearch(keenable), ledger, service.name))
            reader = KeenableReader(
                keenable, on_credits=_book_pages(ledger, service.name, keenable.fingerprint)
            )
        elif (adapter := _engine_adapter(service.name, settings, fixed)) is not None:
            chain.append(MeteredSearch(adapter, ledger, service.name))
    if not chain:
        raise LiveNotReady([missing_book_key()])
    search = chain[-1]
    for first in reversed(chain[:-1]):
        # a reserve, not a second opinion: asked only when the one before fails
        search = FailoverSearch(first, search, thin_below=0)
    search = CachingSearch(search)  # no search is paid for twice in a run
    store = AppStoreService(fixed)
    fetch: FetchPort = fetch_own
    if reader is not None:
        fetch = ChainFetch(reader, fetch_own, AppStoreReviews(store))

    async def check() -> str:
        """One small search before any model call: a run that could not search must not start."""
        try:
            await search.search(SearchRequest(query="help center", max_results=1))
        except SearchError as exc:
            return (
                f"No search key works ({exc.kind.replace('_', ' ')}). Set a working {missing_book_key()}. "
                "Nothing was researched."
            )
        return ""

    return LivePorts(
        check=check,
        search=search,
        fetch=fetch,
        store=AppStoreSearch(store),
        site=fetch_own,
        pictures=PictureFetcher(
            free,
            resolve_names=not proxy,
            max_bytes=limits_for("small").picture_bytes,
            user_agent=settings.book_agent,
        ),
        notes=notes,
        closers=closers,
        paid_fetch_micros=(lambda: reader.paid_micros) if reader is not None else (lambda: 0),
    )


def _book_pages(
    ledger: CreditLedger, provider: str, fingerprint: str | None
) -> Callable[[int], None]:
    def book(credits: int) -> None:
        with contextlib.suppress(Exception):  # advisory: a ledger problem never breaks a read
            ledger.add_credits(provider, credits, current_run_id(), fingerprint=fingerprint)

    return book


def build_gateway(
    core: Settings,
    cfg: ResearchSettings,
    clock: Clock,
    *,
    offline: bool = False,
    cassette_dir: Path | None = None,
    for_book: bool = False,
) -> InProcessGatewayClient:
    """The in-process gateway with Research's own budget scope (one scope for a run, capped at the total budget).
    ``for_book``: a research book waits out limits of requests per minute."""
    return InProcessGatewayClient(
        create_gateway(
            core,
            StaticRegistry([cs.spec for cs in all_specs()]),
            clock=clock,
            config=gateway_config(offline=offline, for_book=for_book),
            budget_config=research_budget_config(core.llm_budget_usd, cfg.research_live_budget_usd),
            **({"record_cassettes": True, "cassette_dir": cassette_dir} if cassette_dir else {}),
        )
    )


def assemble_service(
    *,
    store: Store,
    search: SearchPort | None,
    fetch: FetchPort,
    gateway: Any,
    core: Settings,
    cfg: ResearchSettings,
    mode: str,
    clock: Clock | None = None,
    ids: Ids | None = None,
    as_of: date | None = None,
    sleep: Any = None,
    closers: list[Any] | None = None,
    wrap_search: Any = None,
    wrap_fetch: Any = None,
    ledger_path: Path | str | None = None,
    live_budget_micros: int | None = None,
    cache_search: bool = True,
    **extra: Any,
) -> ResearchService:
    """Wire a service from explicit parts. The only place that decides nothing about doubles: callers pass them."""
    the_clock = clock or SystemClock()
    catalog = load_catalog()
    if wrap_search is not None and search is not None:
        search = wrap_search(search)
    if wrap_fetch is not None:
        fetch = wrap_fetch(fetch)
    if search is not None and cache_search:
        from mde_research_agent.adapters.search.caching import CachingSearch

        search = CachingSearch(search, fee_words=catalog.prevalence.fee_words)
    # "same" when the checker route is served by the same vendor as the writer route (the gateway knows; rule 14).
    same = routes_share_vendor(core, "standard", "fast")
    return ResearchService(
        store=store,
        catalog=catalog,
        settings=cfg,
        gateway=gateway,
        search=search,
        fetch=fetch,
        clock=the_clock,
        ids=ids or UlidIds(),
        as_of=as_of,
        mode=mode,
        checker_vendor="same" if same else "different",
        ledger_path=ledger_path if ledger_path is not None else core.llm_budget_ledger,
        live_budget_micros=(
            live_budget_micros
            if live_budget_micros is not None
            else usd_to_micros(cfg.research_live_budget_usd)
        ),
        sleep=sleep,
        closers=closers,
        core=core,
        **extra,
    )


def build_live_service(
    *,
    store: Store,
    core: Settings | None = None,
    cfg: ResearchSettings | None = None,
    clock: Clock | None = None,
    ids: Ids | None = None,
    as_of: date | None = None,
    provider: str | None = None,
    client: httpx.AsyncClient | None = None,
    wrap_search: Any = None,
    wrap_fetch: Any = None,
    ledger_path: Path | str | None = None,
    live_budget_micros: int | None = None,
) -> ResearchService:
    """A service over the REAL gateway, search and fetch. Refuses (``LiveNotReady``) unless ``LLM_MODE=live``."""
    core = (core or load_settings()).for_agent("research")
    cfg = cfg or load_research_settings()
    if core.llm_mode != "live":
        raise LiveNotReady(["LLM_MODE=live"])
    the_clock = clock or SystemClock()
    chosen = provider or (
        cfg.research_search_provider
        if cfg.research_search_provider != "auto"
        else choose_provider(cfg, DEFAULT_PROVIDER)
    )
    credits = credit_ledger(cfg, clock=the_clock)
    search, fetch, closers = build_ports(chosen, cfg, client=client, credits=credits)
    return assemble_service(
        store=store,
        search=search,
        fetch=fetch,
        gateway=build_gateway(core, cfg, the_clock),
        core=core,
        cfg=cfg,
        mode="live",
        clock=the_clock,
        ids=ids,
        as_of=as_of,
        closers=closers,
        wrap_search=wrap_search,
        wrap_fetch=wrap_fetch,
        ledger_path=ledger_path,
        live_budget_micros=live_budget_micros,
        credits=credits,
        book_ports=lambda: build_book_ports(cfg, clock=the_clock, client=client, credits=credits),
    )


class LiveNotReady(RuntimeError):
    """Live mode is not set. Carries the NAMES that are missing, never values."""

    def __init__(self, missing: list[str]) -> None:
        super().__init__("not ready for live use: set " + ", ".join(missing))
        self.missing = missing


def readiness(cfg: ResearchSettings, core: Settings | None = None) -> list[str]:
    """Plain names of what must still be set before a run can start (empty means ready). Booleans, never values.

    With ``core`` it also names what the model routes need (the key of each vendor a route uses, a missing price):
    the gateway knows which vendor that is, the app does not (rule 14).
    """
    missing: list[str] = []
    if not engine_key_present(cfg):
        missing.append(missing_engine_key())
    if core is not None:
        missing.extend(route_problems(core))
    return missing


def compose_app(
    cfg: ResearchSettings | None = None,
    core: Settings | None = None,
    *,
    clock: Clock | None = None,
) -> ResearchService:
    """The app's service: file store (or PostgreSQL), period ledger, spend record, inputs folder, live ports.

    Always returns a service. When every search key is missing the service has no search and ``start_run`` refuses
    with a plain message naming what to set. Nothing here can build a double.
    """
    from mde_research_agent.config import inputs_dir, repo_root
    from mde_research_agent.inputs import InputsStore
    from mde_research_agent.inputs.estimates import Estimates
    from mde_research_agent.spend import BudgetControl, SpendRecord

    core = (core or load_settings()).for_agent("research").model_copy(update={"llm_mode": "live"})
    cfg = cfg or load_research_settings()
    the_clock = clock or SystemClock()
    root = repo_root()
    data = data_dir(cfg)
    data.mkdir(parents=True, exist_ok=True)
    catalog = load_catalog()
    if cfg.research_store == "postgres":
        from mde_research_agent.store import migrate as store_migrate
        from mde_research_agent.store.postgres import PostgresStore, create_store_engine

        store_migrate.upgrade(core.database_url)
        store: Store = PostgresStore(create_store_engine(core.database_url))
        own_store = False
    else:
        from mde_research_agent.store.files import FileStore

        store = FileStore(data)
        own_store = True
    record = SpendRecord(
        data / "spend-record.json",
        ledger_for=lambda pid: BudgetControl.ledger_rel(root, pid),
        clock=the_clock,
    )
    control = BudgetControl(
        record,
        total_micros=usd_to_micros(cfg.research_live_budget_usd),
        tripwire_micros=usd_to_micros(cfg.research_tripwire_usd),
        repo_root=root,
    )
    control.ledger_path.parent.mkdir(parents=True, exist_ok=True)
    cap = guard_cap_usd(core, cfg.research_live_budget_usd)

    def make_gateway(
        ctl: BudgetControl, cassette_dir: Path | None = None, for_book: bool = False
    ) -> InProcessGatewayClient:
        # Research's own ledger file for the period; the shared ledger is never touched. A run passes its folder
        # so its model calls are recorded as cassettes next to its search results and pages (always on).
        scoped = core.model_copy(
            update={"llm_budget_ledger": ctl.ledger_path, "llm_budget_usd": cap}
        )
        return build_gateway(scoped, cfg, the_clock, cassette_dir=cassette_dir, for_book=for_book)

    missing = readiness(cfg, core)
    if cfg.book_enabled:  # a book run has services of its own, which it checks when it starts
        missing = [m for m in missing if m != missing_engine_key()]
    primary_pref = _saved_provider(data) or cfg.research_search_provider
    chosen = primary_pref if primary_pref != "auto" else choose_provider(cfg, DEFAULT_PROVIDER)
    http = open_client(timeout=15.0, through_proxy=proxy_set())
    credits = credit_ledger(cfg, clock=the_clock)  # global: one file, outside the budget periods
    search, fetch, _own = build_ports(chosen, cfg, client=http, credits=credits)
    closers: list[Any] = [http.aclose]
    other = next((s.name for s in engine_services() if s.name != chosen), "none")
    second, _f, _c = build_ports(other, cfg, client=http, credits=credits)
    if (
        search is not None and second is not None
    ):  # both keys present: a failover and a limited second opinion
        from mde_research_agent.adapters.search.failover import FailoverSearch

        search = FailoverSearch(search, second)
    else:
        second = None
    uploads = data / "uploads"
    estimates = Estimates()
    inputs = InputsStore(inputs_dir(cfg), catalog, estimates, uploads=uploads)
    svc = assemble_service(
        store=store,
        search=search,
        fetch=fetch,
        gateway=None if core.forbid_live or route_problems(core) else make_gateway(control),
        core=core,
        cfg=cfg,
        mode="live",
        clock=the_clock,
        closers=closers,
        ledger_path=control.ledger_path,
        live_budget_micros=usd_to_micros(cfg.research_live_budget_usd),
        missing=missing,
        control=control,
        record=record,
        data_dir=data,
        inputs=inputs,
        estimates=estimates,
        max_concurrent=cfg.research_max_concurrent_runs,
        gateway_factory=make_gateway,
        stale_after_s=cfg.research_stale_after_s,
        own_store=own_store,
        credits=credits,
        credits_http=http,
        second_search=second,  # the other provider: one extra query on `engines: both` topics
        book_ports=lambda: build_book_ports(cfg, clock=the_clock, credits=credits),
    )

    def providers(client: httpx.AsyncClient) -> list[SearchPort]:
        ports = [
            build_ports(s.name, cfg, client=client, credits=credits)[0] for s in engine_services()
        ]
        return [p for p in ports if p is not None]

    from mde_research_agent.tools import BakeoffTool

    svc.bakeoff = BakeoffTool(svc, providers)
    return svc


def _saved_provider(data: Path) -> str | None:
    """The primary provider the owner chose in the app (``settings.json``), when it is a known one."""
    import json

    try:
        value = json.loads((data / "settings.json").read_text(encoding="utf-8")).get(
            "primary_provider"
        )
    except (OSError, ValueError):
        return None
    return value if value in ("auto", *(s.name for s in engine_services())) else None
