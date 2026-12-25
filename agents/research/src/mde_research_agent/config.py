"""Research settings, key presence, and the gateway/budget configuration for a run.

Provider keys live in the environment (never in code); ``keys_present()`` returns booleans only. The
budget has two layers: the gateway guard (a ledger file per budget period, see ``spend/``) and Research's own
total (``RESEARCH_LIVE_BUDGET_USD``, default USD 5.00, with a tripwire at ``RESEARCH_TRIPWIRE_USD``, default 4.50).
There is NO per-run cap and no call-count cap: the only limit is money (owner direction, prompt 06).
"""

from __future__ import annotations

import os
from dataclasses import replace
from decimal import Decimal
from pathlib import Path
from typing import Literal

from pydantic import AliasChoices, Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from mde_core.money import usd_to_micros
from mde_llm_gateway import BudgetConfig, GatewayConfig, RetryPolicy
from mde_research_agent.adapters import services as catalogue

SearchProviderName = Literal["auto", "tavily", "serper", "keenable"]
StoreName = Literal["file", "postgres"]
RUN_SCOPE_KIND = "research_run"
PERIOD_SCOPE_KIND = "research_period"
USER_AGENT = "MobigenResearchBot/1.0 (product research)"
UNTRUSTED_CHARS = 120_000


class ResearchSettings(BaseSettings):
    """Names match the environment variables (case-insensitive). Secrets are ``SecretStr``: never print them."""

    model_config = SettingsConfigDict(
        extra="ignore",
        case_sensitive=False,
        env_file=None,
        env_ignore_empty=True,  # an empty "KEY=" line must not hide the same key under its other name
        populate_by_name=True,
    )

    tavily_api_key: SecretStr | None = None
    serper_api_key: SecretStr | None = None
    keenable_api_key: SecretStr | None = Field(
        default=None, validation_alias=AliasChoices("KEENABLE_API_KEY", "keenable")
    )
    research_search_provider: SearchProviderName = "auto"
    # An export that carries a package gets the research book; "off" brings the older engine back for it.
    research_book: Literal["on", "off"] = "on"
    # The total live budget for the app (every cent is recorded; never exceeded) and the tripwire: at or above it
    # the run in progress finishes and no new run starts.
    research_live_budget_usd: Decimal = Decimal("5.00")
    research_tripwire_usd: Decimal = Decimal("4.50")
    research_data_dir: Path | None = None
    research_inputs_dir: Path | None = None
    research_ui_dir: Path | None = None
    research_store: StoreName = "file"
    research_max_concurrent_runs: int = Field(default=1, ge=1, le=8)
    research_stale_after_s: int = Field(default=600, ge=60)
    research_dev_token: SecretStr = SecretStr("dev-token")
    research_cors_origins: str = (
        "http://127.0.0.1:8110,http://localhost:8110,http://127.0.0.1:8120,http://localhost:8120"
    )
    research_user_agent: str = USER_AGENT

    @field_validator("keenable_api_key", mode="before")
    @classmethod
    def _bare_key(cls, value: object) -> object:
        """A key copied with spaces or quotes around it still works."""
        if not isinstance(value, str):
            return value
        return value.strip().strip("\"'").strip() or None

    def secret_values(self) -> list[str]:
        """Secret values for log scrubbing. Never log the return value."""
        out = []
        keys = [key_secret(self, name) for name in catalogue.names()]
        for s in (*keys, self.research_dev_token):
            if s is not None and s.get_secret_value():
                out.append(s.get_secret_value())
        return out

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.research_cors_origins.split(",") if o.strip()]


def load_research_settings(**overrides: object) -> ResearchSettings:
    """From the process environment and the dotenv file (``MDE_ENV_FILE`` selects it; empty disables it)."""
    env_file = os.environ.get("MDE_ENV_FILE", ".env")
    return ResearchSettings(_env_file=env_file or None, **overrides)  # type: ignore[arg-type]


def key_secret(settings: ResearchSettings, name: str) -> SecretStr | None:
    """The stored key of a service (``data/services.yaml``); None for a service this app has no field for."""
    return getattr(settings, f"{name}_api_key", None)


def key_of(settings: ResearchSettings, name: str) -> str | None:
    """The key itself, to hand to an adapter; None when it is not set. Never log it."""
    secret = key_secret(settings, name)
    return (secret.get_secret_value() or None) if secret is not None else None


def keys_present(settings: ResearchSettings | None = None) -> dict[str, bool]:
    """Which search keys are set. Booleans only, never values."""
    s = settings or load_research_settings()
    return {name: key_of(s, name) is not None for name in catalogue.names()}


def model_route_problems() -> list[str]:
    """What the process's model routes still need to run live (a vendor key, a price), as ``"set <what>"`` lines.

    Asked of the gateway, which knows the vendor of each routed model; the agent never looks at a model name (rule 14).
    """
    from mde_core.settings import load_settings
    from mde_llm_gateway.factory import route_problems

    return [f"set {item}" for item in route_problems(load_settings(llm_mode="live"))]


def choose_provider(settings: ResearchSettings, default: str = "tavily") -> str:
    """The search provider for a run: an explicit choice, else the measured default if its key is set, else the first
    other service with a key, else "none"."""
    want = settings.research_search_provider
    if want != "auto":
        return want
    keys = keys_present(settings)
    return next((n for n in (default, *catalogue.names()) if keys.get(n)), "none")


def research_budget_config(core_cap_usd: Decimal | str, total_usd: Decimal | str) -> BudgetConfig:
    """The shared budget config plus a ``research_run`` scope kind. A run's scope is capped at the whole budget,
    so no per-run cap ever binds (the total is the only limit)."""
    base = BudgetConfig.load(cap_usd=core_cap_usd)
    total = usd_to_micros(total_usd)
    # ``research_run:<id>`` per run and ``research_period:<id>`` for the whole budget period: the second is the
    # hard stop. The guard refuses (atomically) any reservation that would take the period past the total.
    caps = {**base.scope_caps_micros, RUN_SCOPE_KIND: total, PERIOD_SCOPE_KIND: total}
    return replace(
        base,
        scope_caps_micros=caps,
        scope_kinds=base.scope_kinds | {RUN_SCOPE_KIND, PERIOD_SCOPE_KIND},
    )


BOOK_TIMEOUTS = {"fast": 90.0, "standard": 150.0, "deep": 300.0}
"""Seconds one answer of the research book may take: a sheet of a main screen is a long text. The older engine keeps the
gateway's own, shorter times."""
BOOK_RETRY = RetryPolicy(
    max_attempts=5, max_delay=40.0, max_total_seconds=330.0, wait_out_limits=True
)
"""A long answer that hangs is asked for once more, and a limit per minute is waited out: a book has time, and a call that
is given up leaves a hole in it."""


def gateway_config(
    *, offline: bool, lanes_extract: int = 16, for_book: bool = False
) -> GatewayConfig:
    """Concurrency for the extraction lanes; offline (mock) the rate limits are lifted. ``for_book``: long answers get their
    time, and as many deep calls run at once as the book asks side by side."""
    concurrency = {"fast": max(8, lanes_extract), "standard": 8, "deep": 8 if for_book else 4}
    # The gateway cuts every untrusted field at 20,000 characters by default; a checker batch (15 items with their passages
    # and data) is longer, and a silent cut would drop the LAST items of the batch. 120,000 keeps a whole batch.
    config = GatewayConfig(
        concurrency=concurrency,
        rpm={"fast": 60_000, "standard": 60_000, "deep": 60_000}
        if offline
        else {"fast": 600, "standard": 240, "deep": 120},
        max_untrusted_chars=UNTRUSTED_CHARS,
    )
    return replace(config, timeout_s=BOOK_TIMEOUTS, retry=BOOK_RETRY) if for_book else config


def repo_root() -> Path:
    """The main checkout (worktrees share it); falls back to the source tree location."""
    from mde_core.paths import main_repo_root

    return main_repo_root() or Path(__file__).resolve().parents[4]


def data_dir(settings: ResearchSettings) -> Path:
    """``RESEARCH_DATA_DIR`` (default ``agents/research/.runtime``, git-ignored)."""
    return (
        Path(settings.research_data_dir)
        if settings.research_data_dir
        else (repo_root() / "agents" / "research" / ".runtime")
    )


def inputs_dir(settings: ResearchSettings) -> Path:
    """``RESEARCH_INPUTS_DIR`` (default ``docs/compass/research-inputs``; read-only for the app)."""
    return (
        Path(settings.research_inputs_dir)
        if settings.research_inputs_dir
        else (repo_root() / "docs" / "compass" / "research-inputs")
    )


def ui_dir(settings: ResearchSettings) -> Path:
    """The static front end (``apps/research-console`` unless ``RESEARCH_UI_DIR`` says otherwise)."""
    return (
        Path(settings.research_ui_dir)
        if settings.research_ui_dir
        else (repo_root() / "apps" / "research-console")
    )
