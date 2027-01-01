"""Each agent can have its own models (``SPEC_MODEL_ROUTES``), of any vendor the gateway has (rule 14)."""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import SecretStr

from mde_core.errors import ConfigError
from mde_core.settings import AGENTS, Agent, Settings
from mde_llm_gateway.doctor import agent_models
from mde_llm_gateway.factory import _VENDORS, create_gateway, route_problems
from mde_llm_gateway.gating import VENDOR_KEYS
from mde_llm_gateway.pricing import Pricing
from mde_llm_gateway.providers.routing import RoutingProvider
from mde_llm_gateway.testing_specs import fake_api_key, make_test_registry

# one model of each vendor, and the provider that must serve it
MODELS = {
    "openai": ("gpt-6-luna", "openai-responses"),
    "anthropic": ("claude-sonnet-5-6", "anthropic-messages"),
    "gemini": ("gemini-3.8-flash", "gemini-interactions"),
    "meta": ("muse-spark-1.3", "meta-responses"),
    "openrouter": ("meta-llama/llama-4-maverick", "openrouter-responses"),
}


def from_env(monkeypatch: pytest.MonkeyPatch, **env: str) -> Settings:
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    return Settings(llm_mode="live", forbid_live=False)


def test_every_vendor_of_the_gateway_is_tried_here() -> None:
    assert set(MODELS) == set(_VENDORS) == set(VENDOR_KEYS)
    assert {v: Pricing.load().vendor_for(m) for v, (m, _) in MODELS.items()} == {v: v for v in MODELS}  # fmt: skip


@pytest.mark.parametrize("vendor", sorted(MODELS))
@pytest.mark.parametrize("agent", AGENTS)
def test_any_agent_can_use_a_model_of_any_vendor(
    agent: Agent, vendor: str, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    model, provider = MODELS[vendor]
    other = MODELS["openai" if vendor != "openai" else "meta"][0]
    env = {f"{agent.upper()}_MODEL_ROUTES": model, "MODEL_ROUTES": other}
    settings = from_env(monkeypatch, **env, LLM_BUDGET_LEDGER=str(tmp_path / "ledger.jsonl"))
    mine = settings.for_agent(agent)

    key = VENDOR_KEYS[vendor][1]
    why = f"route fast uses {model}, from {agent.upper()}_MODEL_ROUTES"
    assert route_problems(mine) == [f"{key} ({why})"]  # said at the start, not at the first call
    with pytest.raises(ConfigError, match=key):
        create_gateway(mine, make_test_registry())

    mine = mine.model_copy(update={VENDOR_KEYS[vendor][0]: SecretStr(fake_api_key())})
    assert route_problems(mine) == []  # the key of the other agents' vendor is not asked for
    assert create_gateway(mine, make_test_registry()).provider.name == provider
    for name in AGENTS:
        assert name == agent or settings.for_agent(name).model_for_route("deep") == other


def test_a_route_left_out_follows_the_setting_for_all(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = from_env(
        monkeypatch,
        MODEL_ROUTES="fast=gpt-6-luna,standard=muse-spark-1.3,deep=muse-spark-1.3",
        SPEC_MODEL_ROUTES="deep=claude-sonnet-5-6",
        VERIFY_MODEL_ROUTES=" ",
    )
    spec = settings.for_agent("spec")
    models = [spec.model_for_route(r) for r in ("fast", "standard", "deep")]
    assert models == ["gpt-6-luna", "muse-spark-1.3", "claude-sonnet-5-6"]
    assert (
        settings.model_for_route("deep") == "muse-spark-1.3"
    )  # an agent's models count after for_agent
    # one agent's settings give another agent's models, and a changed copy keeps them
    assert spec.for_agent("verify").model_for_route("deep") == "muse-spark-1.3"
    assert spec.model_copy(update={"llm_mode": "mock"}).model_for_route("deep") == models[2]
    clients = {f"{v}_client": object() for v in ("openai", "anthropic", "meta")}
    provider = create_gateway(spec, make_test_registry(), **clients).provider  # type: ignore[arg-type]
    assert isinstance(provider, RoutingProvider) and len(provider.vendors) == 3


@pytest.mark.parametrize(
    ("value", "words"),
    [
        ("fast=", "SPEC_MODEL_ROUTES entries look like route=model"),
        ("quick=gpt-6-luna", "SPEC_MODEL_ROUTES: no route quick"),
        ('{"fast": ', "SPEC_MODEL_ROUTES is not valid JSON"),
    ],
)
def test_a_mistake_names_the_setting(
    value: str, words: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    with pytest.raises(ValueError, match=words):
        from_env(monkeypatch, SPEC_MODEL_ROUTES=value)


def test_the_doctor_shows_every_agent_and_never_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    key = fake_api_key()
    settings = from_env(
        monkeypatch,
        OPENAI_API_KEY=key,
        META_API_KEY="",  # a line of .env.example that nobody filled in
        RESEARCH_MODEL_ROUTES="muse-spark-1.3",
        SPEC_MODEL_ROUTES="fast=maker/model-9",
    )
    lines = agent_models(settings)
    assert lines[0] == (
        "compass: fast, standard, deep -> gpt-6-luna (openai, OPENAI_API_KEY present, from MODEL_ROUTES)"
    )
    assert "(meta, META_API_KEY ABSENT, from RESEARCH_MODEL_ROUTES)" in lines[1]
    assert lines[2].startswith("spec: fast -> maker/model-9 (from SPEC_MODEL_ROUTES): NO PRICE")
    assert lines[3].startswith("spec: standard, deep -> gpt-6-luna")
    assert lines[4].startswith("verify:") and len(lines) == 5
    assert key not in "".join(lines)
