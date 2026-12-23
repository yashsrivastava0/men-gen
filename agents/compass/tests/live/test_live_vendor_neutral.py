"""Compass's live entry points follow the configured routes, whichever vendor serves them (CLAUDE.md rule 14).

Before: the batch plan priced every call at one hard-coded OpenAI model, and the live batch and the structure replay
checked only ``OPENAI_API_KEY``, so a run with Claude on every route (``MODEL_ROUTES``) and only the Anthropic key would
have been refused. Now the price is the dearest model the routes resolve to and the key check is the gateway's own
``route_problems`` (names only, never a value). No live call is made here."""

from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path

from pydantic import SecretStr

from mde_compass import live_batches as lb
from mde_compass.live_smoke import routes_label
from mde_core.settings import Settings
from mde_llm_gateway.factory import route_problems
from mde_llm_gateway.pricing import Pricing

SRC = Path(__file__).resolve().parents[2] / "src" / "mde_compass"
LIVE_ENV = {"LLM_MODE": "live"}
CAP = 3_000_000
ALLOWANCE = 500_000
CLAUDE_EVERYWHERE: dict[str, str] = {
    "fast": "claude-haiku-5-5",
    "standard": "claude-haiku-5-5",
    "deep": "claude-haiku-5-5",
}


def _settings(routes: Mapping[str, str], **keys: str) -> Settings:
    secrets = {name: SecretStr(value) for name, value in keys.items()}
    return Settings(model_routes=dict(routes), **secrets)  # type: ignore[arg-type]


def _ledger(tmp_path: Path) -> Path:
    path = tmp_path / "ledger.jsonl"
    path.write_text("", encoding="utf-8")
    return path


def test_the_plan_prices_with_the_dearest_route_model() -> None:
    pricing = Pricing.load()
    haiku, sonnet = pricing.price_for("claude-haiku-5-5"), pricing.price_for("claude-sonnet-5-5")
    dearer = max((haiku, sonnet), key=lambda p: (p.output_per_m, p.input_per_m))
    mixed = _settings(
        {"fast": "claude-haiku-5-5", "standard": "claude-sonnet-5-5", "deep": "claude-haiku-5-5"}
    )
    assert lb.estimate_price(mixed, pricing) == dearer
    one = _settings(CLAUDE_EVERYWHERE)
    assert lb.estimate_price(one, pricing).model == "claude-haiku-5-5"


def test_the_default_routes_price_as_before() -> None:
    default = Settings()
    assert lb.estimate_price(default).model == default.model_for_route("standard")


def test_claude_on_every_route_needs_only_the_anthropic_key(tmp_path: Path) -> None:
    routes = CLAUDE_EVERYWHERE
    missing = route_problems(_settings(routes, openai_api_key="x"))
    assert missing and all("ANTHROPIC_API_KEY" in m for m in missing)
    reasons = lb.preflight(LIVE_ENV, _ledger(tmp_path), ALLOWANCE, CAP, missing_for_routes=missing)
    assert len(reasons) == 1 and "ANTHROPIC_API_KEY" in reasons[0]
    assert "OPENAI_API_KEY" not in reasons[0] and "never its value" in reasons[0]
    ready = route_problems(_settings(routes, anthropic_api_key="x"))
    assert ready == []
    assert lb.preflight(LIVE_ENV, _ledger(tmp_path), ALLOWANCE, CAP, missing_for_routes=ready) == []


def test_a_dry_run_or_an_offline_run_never_asks_for_a_key(tmp_path: Path) -> None:
    missing = ["ANTHROPIC_API_KEY (route fast uses claude-haiku-5-5)"]
    assert (
        lb.preflight(
            {}, _ledger(tmp_path), ALLOWANCE, CAP, dry_run=True, missing_for_routes=missing
        )
        == []
    )


def test_the_smoke_report_names_what_each_route_resolves_to() -> None:
    label = routes_label(_settings({"fast": "a-model", "standard": "b-model", "deep": "c-model"}))
    assert label == "fast=a-model, standard=b-model, deep=c-model"


def test_compass_source_names_no_priced_model() -> None:
    models = sorted(Pricing.load()._models)  # every model the gateway can price
    hits = [
        f"{path.relative_to(SRC)}: {model}"
        for path in SRC.rglob("*")
        if path.suffix in {".py", ".yaml", ".jinja", ".json"} and path.is_file()
        for model in models
        if model in path.read_text(encoding="utf-8")
    ]
    assert hits == [], "rule 14: engines name a route, never a model"


def test_every_compass_output_schema_fits_claudes_structured_output_limits() -> None:
    """The gateway's Anthropic provider sends a converted schema; the API refuses one with more than 16 nullable or 24
    optional parameters (Research has the same guard). A Compass schema that grows past them fails here, offline."""
    from mde_compass.calls.registry import all_specs
    from mde_llm_gateway.providers.anthropic_messages import (
        MAX_OPTIONAL_PARAMS,
        MAX_UNION_PARAMS,
        _count_optionals,
        _count_unions,
        to_anthropic_schema,
    )
    from mde_llm_gateway.strict_schema import to_strict_schema

    checked = 0
    for spec in all_specs():
        model = spec.spec.output_model
        if model is None:
            continue
        sent = to_anthropic_schema(to_strict_schema(model))
        assert _count_unions(sent) <= MAX_UNION_PARAMS, spec.spec.id
        assert _count_optionals(sent) <= MAX_OPTIONAL_PARAMS, spec.spec.id
        checked += 1
    assert checked >= 20  # every Compass call has a structured answer
