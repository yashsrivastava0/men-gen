"""Composition root: build the real ``Service`` (store, gateway, call runner, ports, budget, hand-off).

Mock mode is the default (``LLM_MODE=mock``): the real gateway pipeline runs with every call's mock handler, no
network, no key. Live mode needs ``LLM_MODE=live`` in the process
environment plus ``OPENAI_API_KEY``; the Compass cap (``COMPASS_LIVE_BUDGET_USD``, at most 3.00, aim under 2.00) is enforced by
``CompassBudget`` before every call.
"""

from __future__ import annotations

import os
from dataclasses import replace

from mde_compass import AGENT_NAME
from mde_compass.budget import CompassBudget
from mde_compass.calls.base import CallRunner
from mde_compass.calls.registry import all_specs, build_ports
from mde_compass.catalog import load_catalog
from mde_compass.config import (
    DEFAULT_CONFIG,
    LIVE_CONCURRENCY,
    LIVE_RETRY_WINDOW_S,
    LIVE_ROUTE_TIMEOUT_S,
    PRODUCT_INTERVIEW_POLICY,
    CompassConfig,
    load_budget_policy,
)
from mde_compass.engine.handoff import LoggingHandoff
from mde_compass.engine.service import Service
from mde_compass.ledger_spend import compass_spent_micros
from mde_contracts.gateway import GatewayClient
from mde_core.clock import Clock, SystemClock
from mde_core.settings import Settings, load_settings
from mde_llm_gateway import (
    GatewayConfig,
    InProcessGatewayClient,
    RetryPolicy,
    StaticRegistry,
    create_gateway,
)


def resolve_config(config: CompassConfig | None = None) -> CompassConfig:
    """The given config, or the default; ``COMPASS_INTERVIEW_ENGINE`` (``legacy`` or ``planner``) overrides which
    question engine runs, so the AI-planned interview can be tried before it becomes the default."""
    cfg = config or DEFAULT_CONFIG
    engine = os.environ.get("COMPASS_INTERVIEW_ENGINE", "").strip().lower()
    if engine in ("legacy", "planner"):
        cfg = replace(cfg, interview=replace(cfg.interview, engine=engine))  # type: ignore[arg-type]
    structure = os.environ.get("COMPASS_STRUCTURE", "").strip().lower()
    if structure in (
        "on",
        "off",
    ):  # ADR 0017: the structure draft, for mock runs and the owner's browser
        cfg = replace(cfg, interview=replace(cfg.interview, structure_enabled=structure == "on"))
    package = os.environ.get("COMPASS_PACKAGE", "").strip().lower()
    if package in ("on", "off"):  # D-285: the complete package, and the talk that goes with it
        cfg = replace(cfg, interview=replace(cfg.interview, package_enabled=package == "on"))
    return cfg


def product_config() -> CompassConfig:
    """What every started app runs, in mock mode as well as live, so that both show the same talk."""
    return CompassConfig(interview=PRODUCT_INTERVIEW_POLICY)


def build_service(
    *,
    memory: bool = False,
    database_url: str | None = None,
    settings: Settings | None = None,
    clock: Clock | None = None,
    migrate: bool = True,
    compass_config: CompassConfig | None = None,
    gateway: GatewayClient | None = None,
) -> Service:
    """``memory=True`` uses the in-memory store (no database); otherwise PostgreSQL (migrated on start).

    ``gateway`` replaces the real gateway client (tests inject a scripted one with hand-written model outputs);
    ``compass_config`` replaces the default configuration (``COMPASS_INTERVIEW_ENGINE`` still overrides the engine)."""
    the_clock = clock or SystemClock()
    the_settings = settings or load_settings()
    catalog = load_catalog()
    mode = "live" if the_settings.llm_mode == "live" else "mock"
    budget = CompassBudget(load_budget_policy(), mode=mode)  # type: ignore[arg-type]
    if (
        mode == "live"
    ):  # the counter is per process; the ledger remembers what earlier batches spent
        budget.reconcile(compass_spent_micros(the_settings.llm_budget_ledger))

    if mode == "live" and compass_config is None:
        compass_config = product_config()

    if memory:
        from mde_compass.store import InMemoryStore

        store = InMemoryStore(clock=the_clock)
    else:
        from mde_compass.store import PostgresStore, create_store_engine
        from mde_compass.store import migrate as store_migrate

        url = database_url or the_settings.database_url
        if migrate:
            store_migrate.upgrade(url)
        store = PostgresStore(create_store_engine(url), clock=the_clock)

    # Offline the provider is free and instant: lift the per-route rate limits (they protect live calls only).
    # A live call may think for minutes: its route and the retry window give it the time its profile allows.
    config = (
        GatewayConfig(rpm={"fast": 60_000, "standard": 60_000, "deep": 60_000})
        if mode == "mock"
        else GatewayConfig(
            timeout_s=LIVE_ROUTE_TIMEOUT_S,
            concurrency=LIVE_CONCURRENCY,
            retry=RetryPolicy(max_total_seconds=LIVE_RETRY_WINDOW_S),
        )
    )
    gateway = gateway or InProcessGatewayClient(
        create_gateway(
            the_settings,
            StaticRegistry([cs.spec for cs in all_specs()]),
            clock=the_clock,
            config=config,
        )
    )
    service = Service(
        store=store,
        catalog=catalog,
        budget=budget,
        handoff=LoggingHandoff(),
        clock=the_clock,
        config=resolve_config(compass_config),
        mode_label=mode,
    )
    runner = CallRunner(gateway, clock=the_clock, guard=budget, sink=service.log_call)
    service.bind_ports(build_ports(runner, catalog))
    return service


__all__ = ["AGENT_NAME", "build_service", "product_config"]
