"""``create_gateway``: assemble a :class:`Gateway` from settings (brief 7.4, 7.9).

The provider follows ``settings.llm_mode``:

* ``mock``   -> :class:`MockProvider` (default; no key, no network)
* ``replay`` -> :class:`ReplayProvider` over ``settings.cassette_dir`` (env ``CASSETTE_DIR``,
  default ``tests/cassettes`` in the MAIN repository, anchored like the ledger)
* ``live``   -> the provider of the vendor(s) the routes need, ONLY if ``LLM_MODE=live``
  and not ``MDE_FORBID_LIVE=1`` (else :class:`LiveCallForbidden`), optionally wrapped in a
  :class:`RecordingProvider` (``settings.record_cassettes``, env ``MDE_RECORD_CASSETTES=1``).

  Which vendor serves a route is configuration, not code (rule 14): ``MODEL_ROUTES`` names a model
  per route, ``pricing.yaml`` says which vendor serves each model, and ``_VENDORS`` below holds one
  builder per vendor. One vendor in use -> that provider alone; several -> a :class:`RoutingProvider`
  that picks per call by the request's model. A vendor whose key is missing is refused only when a
  route actually uses it, and the error names the route.

The two cassette switches are ``mde_core.Settings`` fields (D-034); the ``cassette_dir`` and
``record_cassettes`` arguments of :func:`create_gateway` override them for one gateway.

The ledger follows billing: live (and recorded-live) calls use the shared file ledger
(``LLM_BUDGET_LEDGER``, a relative path is anchored to the MAIN repository root, never the working
directory); mock, replay and scripted providers use an in-memory ledger, so tests never pollute
``data/.budget``.

A billing gateway refuses to start when the ledger contradicts its guard file (deleted, truncated:
see ``ledger.py``) unless the operator resets on purpose with ``MDE_BUDGET_LEDGER_RESET=1`` (or
``python -m mde_llm_gateway.budget_cli init --force``).
"""

from __future__ import annotations

import os
from collections.abc import Callable
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from typing import cast

from mde_contracts.gateway import LlmCallSink
from mde_core.clock import Clock, SystemClock
from mde_core.errors import ConfigError, UnknownModelPrice
from mde_core.paths import anchor_to_main_repo
from mde_core.settings import ROUTES, Settings
from mde_llm_gateway.budget import BudgetConfig, BudgetGuard
from mde_llm_gateway.gateway import Gateway, GatewayConfig
from mde_llm_gateway.gating import VENDOR_KEYS, require_api_key, require_live
from mde_llm_gateway.ledger import FileLedger, Ledger, MemoryLedger
from mde_llm_gateway.pricing import Pricing, how_to_add
from mde_llm_gateway.providers.base import Provider
from mde_llm_gateway.providers.mock import MockProvider
from mde_llm_gateway.providers.replay import ReplayProvider
from mde_llm_gateway.providers.routing import RoutingProvider
from mde_llm_gateway.registry import SpecRegistry

ENV_CASSETTE_DIR = "CASSETTE_DIR"  # read by ``Settings.cassette_dir``
ENV_RECORD = "MDE_RECORD_CASSETTES"  # read by ``Settings.record_cassettes``
ENV_LEDGER_RESET = "MDE_BUDGET_LEDGER_RESET"
CLIENT_TIMEOUT_S = 600.0  # the per-call timeout is set on every request instead


def _openai_provider(
    settings: Settings, client: object | None, needed_by: str, pricing: Pricing
) -> Provider:
    from mde_llm_gateway.providers.openai_responses import (  # a vendor SDK is only imported when live
        OpenAIClientLike,
        OpenAIResponsesProvider,
    )

    if client is None:
        import openai

        client = openai.AsyncOpenAI(
            api_key=require_api_key(settings, "openai", needed_by=needed_by),
            max_retries=0,  # the gateway owns retries: every attempt must be metered
            timeout=CLIENT_TIMEOUT_S,
        )
    return OpenAIResponsesProvider(cast("OpenAIClientLike", client), settings=settings)


def _meta_provider(
    settings: Settings, client: object | None, needed_by: str, pricing: Pricing
) -> Provider:
    from mde_llm_gateway.providers.meta_responses import META_BASE_URL, MetaResponsesProvider
    from mde_llm_gateway.providers.openai_responses import OpenAIClientLike

    if client is None:
        import openai  # Meta's API speaks the same protocol, so the same SDK reaches it

        client = openai.AsyncOpenAI(
            api_key=require_api_key(settings, "meta", needed_by=needed_by),
            base_url=META_BASE_URL,
            max_retries=0,  # the gateway owns retries: every attempt must be metered
            timeout=CLIENT_TIMEOUT_S,
        )
    return MetaResponsesProvider(cast("OpenAIClientLike", client), settings=settings)


def _anthropic_provider(
    settings: Settings, client: object | None, needed_by: str, pricing: Pricing
) -> Provider:
    from mde_llm_gateway.providers.anthropic_messages import (
        AnthropicClientLike,
        AnthropicMessagesProvider,
    )

    if client is None:
        import anthropic

        client = anthropic.AsyncAnthropic(
            api_key=require_api_key(settings, "anthropic", needed_by=needed_by),
            max_retries=0,  # the gateway owns retries: every attempt must be metered
            timeout=CLIENT_TIMEOUT_S,
        )
    return AnthropicMessagesProvider(
        cast("AnthropicClientLike", client),
        settings=settings,
        effort_floor=lambda model: pricing.price_for(model).effort_floor,
    )


def _gemini_provider(
    settings: Settings, client: object | None, needed_by: str, pricing: Pricing
) -> Provider:
    from mde_llm_gateway.providers.gemini_interactions import (
        GeminiInteractionsProvider,
        HttpClientLike,
    )

    key = require_api_key(settings, "gemini", needed_by=needed_by)
    if client is None:
        import httpx

        client = httpx.AsyncClient(timeout=CLIENT_TIMEOUT_S)
    return GeminiInteractionsProvider(
        cast("HttpClientLike", client), api_key=key, settings=settings
    )


def _openrouter_provider(
    settings: Settings, client: object | None, needed_by: str, pricing: Pricing
) -> Provider:
    from mde_llm_gateway.providers.openai_responses import OpenAIClientLike
    from mde_llm_gateway.providers.openrouter_responses import (
        OPENROUTER_BASE_URL,
        OpenRouterResponsesProvider,
    )

    if client is None:
        import openai  # OpenRouter speaks the same protocol, so the same SDK reaches it

        client = openai.AsyncOpenAI(
            api_key=require_api_key(settings, "openrouter", needed_by=needed_by),
            base_url=OPENROUTER_BASE_URL,
            max_retries=0,  # the gateway owns retries: every attempt must be metered
            timeout=CLIENT_TIMEOUT_S,
        )

    def price_of(model: str) -> tuple[Decimal, Decimal]:
        price = pricing.price_for(model)
        return price.input_per_m, price.output_per_m

    return OpenRouterResponsesProvider(
        cast("OpenAIClientLike", client), settings=settings, price_of=price_of
    )


# One builder per vendor: (settings, injected client or None, why this vendor is needed, price list) -> provider.
# Adding a vendor = a provider module, a builder here, its key in ``gating.VENDOR_KEYS`` and a
# ``vendor:`` on its rows in ``pricing.yaml``. Nothing else changes.
_VENDORS: dict[str, Callable[[Settings, object | None, str, Pricing], Provider]] = {
    "openai": _openai_provider,
    "anthropic": _anthropic_provider,
    "gemini": _gemini_provider,
    "meta": _meta_provider,
    "openrouter": _openrouter_provider,
}


def _why(settings: Settings, route: str) -> str:
    """``route fast uses claude-haiku-5-5``, and the setting that says so when it is an agent's own."""
    name = settings.routes_setting(route)
    own = "" if name == "MODEL_ROUTES" else f", from {name}"
    return f"route {route} uses {settings.model_for_route(route)}{own}"


def vendors_in_use(settings: Settings, pricing: Pricing) -> dict[str, str]:
    """Vendor -> a short reason (``"route fast uses claude-haiku-5-5"``) for every route's model.

    A model with no price row is refused here, with the route that names it, instead of failing
    (or silently falling back) call by call later.
    """
    out: dict[str, str] = {}
    for route in ROUTES:
        model = settings.model_for_route(route)
        vendor = pricing.vendor_for(model)
        out.setdefault(vendor, _why(settings, route))
    return out


def route_problems(settings: Settings, pricing: Pricing | None = None) -> list[str]:
    """Short phrases naming what must still be set for the routes to run live; empty means ready.

    Names only, never a value (a key is checked for presence). Each phrase names the route that needs it
    (``"ANTHROPIC_API_KEY (route fast uses claude-haiku-5-5)"``), so an agent's readiness check can say what
    to fix before a run starts instead of failing call by call.
    """
    the_pricing = pricing or Pricing.for_settings(settings)
    problems: list[str] = []
    needed: dict[str, str] = {}
    for route in ROUTES:
        model = settings.model_for_route(route)
        try:
            vendor = the_pricing.vendor_for(model)
        except UnknownModelPrice:
            problems.append(
                f"a price for {model} in the gateway's pricing.yaml (route {route}). {how_to_add(model)}"
            )
            continue
        if vendor not in _VENDORS:
            problems.append(f"a provider for vendor {vendor} ({_why(settings, route)})")
            continue
        needed.setdefault(vendor, _why(settings, route))
    for vendor, why in needed.items():
        field, env_name = VENDOR_KEYS[vendor]
        if not settings.has_key(field):
            problems.append(f"{env_name} ({why})")
    return problems


@dataclass(frozen=True)
class RoutePrice:
    """What one route costs, without saying which model or vendor serves it (rule 14)."""

    input_usd_per_million: str
    output_usd_per_million: str
    long_prompt_threshold_tokens: int
    long_prompt_multiplier: str  # the higher of the two, so that a reservation is never too low


def route_prices(settings: Settings, pricing: Pricing | None = None) -> dict[str, RoutePrice]:
    """``{route: price}`` for the routes whose model has a price row; an engine uses it for estimates and reservations."""
    the_pricing = pricing or Pricing.for_settings(settings)
    out: dict[str, RoutePrice] = {}
    for route in ROUTES:
        try:
            p = the_pricing.price_for(settings.model_for_route(route))
        except UnknownModelPrice:
            continue  # such a route cannot run live (route_problems says so)
        out[route] = RoutePrice(
            str(p.input_per_m),
            str(p.output_per_m),
            p.long_context_threshold,
            str(max(p.long_input_multiplier, p.long_output_multiplier)),
        )
    return out


def route_fingerprint(settings: Settings, pricing: Pricing | None = None) -> str:
    """An OPAQUE hash of what the three routes resolve to (rule 14: engines never see model or vendor names).

    Built from each route's model id, its vendor and effort floor; it changes when any route is remapped, so result
    caches and checkpoints keyed on it are never served across a route change (doc 18 4.2, FN-34). The engine records
    it as ``produced_with``; it cannot be reversed to a name by the engine.
    """
    import hashlib
    import json

    the_pricing = pricing or Pricing.for_settings(settings)
    parts: dict[str, dict[str, str]] = {}
    for route in ROUTES:
        model = settings.model_for_route(route)
        try:
            vendor = the_pricing.vendor_for(model)
        except UnknownModelPrice:
            vendor = "unpriced"
        floor = ""
        try:
            floor = the_pricing.price_for(model).effort_floor
        except UnknownModelPrice:
            floor = ""
        parts[route] = {"model": model, "vendor": vendor, "floor": floor}
    raw = json.dumps(parts, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]


def routes_share_vendor(
    settings: Settings,
    first: str,
    second: str,
    pricing: Pricing | None = None,
    *,
    other: Settings | None = None,
) -> bool:
    """True when two routes are served by the same vendor (the same model counts, even if unpriced).

    ``other``: the settings of another agent, when ``second`` is a route of that one. An agent that labels its
    output with this (for example "the checker is the same vendor as the writer") learns it here instead of
    looking at model names (rule 14).
    """
    a, b = settings.model_for_route(first), (other or settings).model_for_route(second)
    if a == b:
        return True
    the_pricing = pricing or Pricing.for_settings(settings)
    try:
        return the_pricing.vendor_for(a) == the_pricing.vendor_for(b)
    except UnknownModelPrice:
        return False


def _build_live_provider(
    settings: Settings, pricing: Pricing, clients: dict[str, object | None]
) -> Provider:
    providers: dict[str, Provider] = {}
    for vendor, needed_by in vendors_in_use(settings, pricing).items():
        builder = _VENDORS.get(vendor)
        if builder is None:
            raise ConfigError(
                f"pricing.yaml names vendor {vendor!r} but the gateway has no provider for it "
                f"({needed_by}); known: {', '.join(sorted(_VENDORS))}"
            )
        providers[vendor] = builder(settings, clients.get(vendor), needed_by, pricing)
    if len(providers) == 1:
        return next(iter(providers.values()))
    return RoutingProvider(providers, pricing.vendor_for)


def _build_provider(
    settings: Settings,
    pricing: Pricing,
    *,
    cassette_dir: str | Path | None,
    record_cassettes: bool | None,
    clients: dict[str, object | None],
) -> Provider:
    mode = settings.llm_mode
    directory = Path(cassette_dir) if cassette_dir is not None else settings.cassette_dir
    if mode == "mock":
        return MockProvider()
    if mode == "replay":
        return ReplayProvider(directory)
    if mode != "live":  # pragma: no cover - Settings validates the literal
        raise ConfigError(f"unknown LLM_MODE {mode!r}")
    require_live(settings)  # raises LiveCallForbidden before anything else happens
    from mde_llm_gateway.providers.recording import RecordingProvider

    live = _build_live_provider(settings, pricing, clients)
    record = record_cassettes if record_cassettes is not None else settings.record_cassettes
    if record:
        return RecordingProvider(live, settings=settings, cassette_dir=directory)
    return live


def create_gateway(
    settings: Settings,
    registry: SpecRegistry,
    *,
    provider: Provider | None = None,
    ledger: Ledger | None = None,
    sink: LlmCallSink | None = None,
    clock: Clock | None = None,
    config: GatewayConfig | None = None,
    pricing: Pricing | None = None,
    budget_config: BudgetConfig | None = None,
    cassette_dir: str | Path | None = None,
    record_cassettes: bool | None = None,
    openai_client: object | None = None,
    anthropic_client: object | None = None,
    meta_client: object | None = None,
    openrouter_client: object | None = None,
) -> Gateway:
    """Build the gateway for ``settings``. Pass ``provider`` to override the mode's default.

    ``openai_client`` / ``anthropic_client`` / ``meta_client`` / ``openrouter_client`` inject a vendor's SDK client
    (tests); each is used only when a route needs that vendor.
    """
    the_clock: Clock = clock or SystemClock()
    the_pricing = pricing or Pricing.for_settings(settings)
    the_provider = provider or _build_provider(
        settings,
        the_pricing,
        cassette_dir=cassette_dir,
        record_cassettes=record_cassettes,
        clients={
            "openai": openai_client,
            "anthropic": anthropic_client,
            "meta": meta_client,
            "openrouter": openrouter_client,
        },
    )
    the_ledger = ledger
    if the_ledger is None:
        the_ledger = (
            FileLedger(anchor_to_main_repo(settings.llm_budget_ledger), clock=the_clock)
            if the_provider.billable
            else MemoryLedger(clock=the_clock)
        )
    if the_provider.billable and isinstance(the_ledger, FileLedger):
        # Refuses to start on a deleted or truncated ledger unless the operator resets on purpose.
        the_ledger.verify_integrity(reset=os.environ.get(ENV_LEDGER_RESET, "") in {"1", "true"})
    guard = BudgetGuard(
        budget_config or BudgetConfig.load(cap_usd=settings.llm_budget_usd),
        the_pricing,
        the_ledger,
        bills=the_provider.billable,
        clock=the_clock,
    )
    return Gateway(
        registry=registry,
        provider=the_provider,
        guard=guard,
        settings=settings,
        sink=sink,
        clock=the_clock,
        config=config,
    )
