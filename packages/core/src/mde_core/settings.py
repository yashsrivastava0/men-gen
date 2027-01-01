"""Settings (brief 6.1). Names match the environment variables exactly (case-insensitive).

Never print a Settings object's secret fields: they are ``SecretStr``. Use :func:`describe_presence`
for a safe "is it set?" report (used by ``scripts/doctor.py``).
"""

from __future__ import annotations

import json
import os
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AliasChoices, Field, PrivateAttr, SecretStr, ValidationInfo, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

from mde_core.paths import anchor_to_main_repo

LlmMode = Literal["mock", "replay", "live"]
Route = Literal["fast", "standard", "deep"]
ROUTES: tuple[Route, ...] = ("fast", "standard", "deep")
Agent = Literal["compass", "research", "spec", "verify"]
AGENTS: tuple[Agent, ...] = ("compass", "research", "spec", "verify")

DEFAULT_MODEL = "gpt-6-luna"


KEY_FIELDS = (
    "openai_api_key",
    "anthropic_api_key",
    "gemini_api_key",
    "meta_api_key",
    "openrouter_api_key",
)


def _default_routes() -> dict[str, str]:
    return {"fast": DEFAULT_MODEL, "standard": DEFAULT_MODEL, "deep": DEFAULT_MODEL}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore", case_sensitive=False, env_file=None)

    # One key per model vendor the gateway has a provider for; a vendor's key is only needed when a
    # route uses one of its models (rule 14). The gateway, not an engine, decides which is which.
    openai_api_key: SecretStr | None = None
    anthropic_api_key: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    meta_api_key: SecretStr | None = None
    openrouter_api_key: SecretStr | None = None
    openai_model: str = DEFAULT_MODEL
    llm_mode: LlmMode = "mock"
    llm_budget_usd: Decimal = Decimal("6.00")
    # Where the gateway also writes one line for each model call, for ``just trace``. None: nowhere.
    llm_trace_file: Path | None = None
    # Relative paths are anchored to the MAIN repository root (see ``_anchor_shared_path``).
    llm_budget_ledger: Path = Field(
        default=Path("data/.budget/ledger.jsonl"), validate_default=True
    )
    # route (fast | standard | deep) -> model id. Env ``MODEL_ROUTES`` takes JSON
    # (``{"fast": "claude-haiku-5-5", ...}``), ``fast=a,standard=b,deep=c`` or one model id for all three.
    model_routes: Annotated[dict[str, str], NoDecode] = Field(default_factory=_default_routes)
    # The same for one agent alone (``SPEC_MODEL_ROUTES``); a route it leaves out follows ``MODEL_ROUTES``.
    # They count only after ``for_agent``.
    compass_model_routes: Annotated[dict[str, str], NoDecode] = Field(default_factory=dict)
    research_model_routes: Annotated[dict[str, str], NoDecode] = Field(default_factory=dict)
    spec_model_routes: Annotated[dict[str, str], NoDecode] = Field(default_factory=dict)
    verify_model_routes: Annotated[dict[str, str], NoDecode] = Field(default_factory=dict)
    _agent: Agent | None = PrivateAttr(default=None)
    # ``OPENROUTER_PRICES=maker/model=1.25/3.75,...``: USD per million tokens in and out, for an OpenRouter
    # model without a row in pricing.yaml. The gateway sends it along as the highest price it will pay.
    openrouter_prices: Annotated[dict[str, tuple[Decimal, Decimal]], NoDecode] = Field(
        default_factory=dict
    )

    # The URL carries the database password: keep it out of repr() and model_dump().
    database_url: str = Field(
        default="postgresql+psycopg://mde:mde@127.0.0.1:54329/mde", repr=False, exclude=True
    )

    # LLM cassettes (D-034): ``CASSETTE_DIR`` (anchored like the ledger) and
    # ``MDE_RECORD_CASSETTES=1`` (record a cassette after every successful live call).
    cassette_dir: Path = Field(default=Path("tests/cassettes"), validate_default=True)
    record_cassettes: bool = Field(
        default=False, validation_alias=AliasChoices("MDE_RECORD_CASSETTES", "record_cassettes")
    )

    log_level: str = "INFO"
    log_prompts: bool = False

    # Set to 1 by the pytest autouse fixture: any live provider construction must raise.
    forbid_live: bool = Field(
        default=False, validation_alias=AliasChoices("MDE_FORBID_LIVE", "forbid_live")
    )

    @field_validator("llm_budget_ledger", "cassette_dir")
    @classmethod
    def _anchor_shared_path(cls, value: Path) -> Path:
        """A relative shared-data path means "in the main repository", never "in the cwd": a second
        worktree or another working directory must not see an empty ledger and a fresh budget (nor
        its own private cassettes). Absolute values are untouched."""
        return anchor_to_main_repo(value)

    @field_validator("llm_trace_file", mode="before")
    @classmethod
    def _anchor_trace_file(cls, value: object) -> object:
        text = str(value or "").strip()
        return anchor_to_main_repo(Path(text)) if text else None

    @field_validator("model_routes", *(f"{a}_model_routes" for a in AGENTS), mode="before")
    @classmethod
    def _parse_model_routes(cls, value: object, info: ValidationInfo) -> object:
        """Accept the three spellings of ``MODEL_ROUTES`` (see the field); a dict passes through."""
        if not isinstance(value, str):
            return value
        name = str(info.field_name).upper()
        text = value.strip()
        if not text:
            return _default_routes() if info.field_name == "model_routes" else {}
        if text.startswith("{"):
            try:
                routes = json.loads(text)
            except json.JSONDecodeError as exc:
                raise ValueError(f"{name} is not valid JSON: {exc.msg}") from None
        elif "=" not in text:
            return dict.fromkeys(ROUTES, text)
        else:
            routes = _pairs(text, name, "route=model")
        if unknown := sorted(set(routes) - set(ROUTES)):
            raise ValueError(
                f"{name}: no route {', '.join(unknown)} (there are {', '.join(ROUTES)})"
            )
        return routes

    @field_validator("openrouter_prices", mode="before")
    @classmethod
    def _parse_openrouter_prices(cls, value: object) -> object:
        if not isinstance(value, str):
            return value
        form = "maker/model=1.25/3.75 (USD per million tokens in and out)"
        prices: dict[str, tuple[Decimal, Decimal]] = {}
        for model, text in (
            _pairs(value, "OPENROUTER_PRICES", form) if value.strip() else {}
        ).items():
            try:
                read, written = (Decimal(x.strip()) for x in text.split("/"))
            except (ValueError, InvalidOperation):
                raise ValueError(f"OPENROUTER_PRICES entries look like {form}") from None
            if "/" not in model or not (read.is_finite() and written.is_finite()):
                raise ValueError(f"OPENROUTER_PRICES entries look like {form}")
            if min(read, written) < 0:
                raise ValueError(f"OPENROUTER_PRICES: a price of {model} is below zero")
            if model.endswith(":online"):  # the gateway's calls read untrusted text: no tools
                raise ValueError(f"OPENROUTER_PRICES: {model} searches the web in every call")
            prices[model] = (read, written)
        return prices

    @field_validator("record_cassettes", mode="before")
    @classmethod
    def _blank_record_flag_is_off(cls, value: object) -> object:
        """``MDE_RECORD_CASSETTES=`` (set but empty) means off, as it always did."""
        if isinstance(value, str) and not value.strip():
            return False
        return value

    @property
    def live_enabled(self) -> bool:
        """Live calls need LLM_MODE=live and not forbidden (brief 7.9)."""
        return self.llm_mode == "live" and not self.forbid_live

    def for_agent(self, agent: Agent) -> Settings:
        """These settings as ``agent`` uses them: its own models come before ``MODEL_ROUTES``."""
        out = self.model_copy()
        out._agent = agent
        return out

    def routes_setting(self, route: str) -> str:
        """The name of the variable that decides the model of ``route``."""
        name = f"{self._agent}_model_routes"
        return name.upper() if self._agent and route in getattr(self, name) else "MODEL_ROUTES"

    def model_for_route(self, route: str) -> str:
        routes: dict[str, str] = getattr(self, self.routes_setting(route).lower())
        return routes.get(route, self.openai_model)

    def has_key(self, field: str) -> bool:
        """Is this key set to something? (``OPENAI_API_KEY=`` with nothing behind it is not.)"""
        key: SecretStr | None = getattr(self, field)
        return key is not None and bool(key.get_secret_value())

    def secret_values(self) -> list[str]:
        """Secret values for log scrubbing. Never log the return value."""
        out: list[str] = [
            getattr(self, name).get_secret_value() for name in KEY_FIELDS if self.has_key(name)
        ]
        password = _url_password(self.database_url)
        if password:
            out.append(password)
        return out


def _pairs(text: str, name: str, form: str) -> dict[str, str]:
    """``a=x,b=y`` as a dict; ``name`` and ``form`` are for the error."""
    out: dict[str, str] = {}
    for part in text.split(","):
        key, sep, value = part.partition("=")
        if not sep or not key.strip() or not value.strip():
            raise ValueError(f"{name} entries look like {form}, separated by commas")
        out[key.strip()] = value.strip()
    return out


def _url_password(url: str) -> str | None:
    try:
        return urlsplit(url).password
    except ValueError:
        return None


def load_settings(**overrides: object) -> Settings:
    """Load settings from the process environment and (if present) the dotenv file.

    ``MDE_ENV_FILE`` selects the file; an empty value disables file loading (tests do this).
    """
    env_file = os.environ.get("MDE_ENV_FILE", ".env")
    return Settings(_env_file=env_file or None, **overrides)  # type: ignore[arg-type]


def describe_presence(settings: Settings) -> dict[str, str]:
    """Safe report: whether each setting is present/overridden. Never includes values."""
    report: dict[str, str] = {}
    for name in KEY_FIELDS:
        report[name.upper()] = "present" if settings.has_key(name) else "absent"
    report["OPENAI_MODEL"] = "default" if settings.openai_model == DEFAULT_MODEL else "custom"
    report["MODEL_ROUTES"] = ", ".join(f"{r}={settings.model_for_route(r)}" for r in ROUTES)
    report["LLM_MODE"] = settings.llm_mode
    report["LLM_BUDGET_USD"] = str(settings.llm_budget_usd)
    report["DATABASE_URL"] = "set"
    return report
