"""Verify's calls run inside Spec with Verify's own models: who serves them, what they are booked at, what is missing."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake.book_package import package_of_export
from mde_core.clock import SystemClock
from mde_core.settings import Settings, load_settings
from mde_spec_agent.compose import build_gateway, route_prices_of
from mde_spec_agent.config import load_spec_settings
from mde_spec_agent.service import SpecService
from mde_spec_agent.spend import price_key
from mde_spec_agent.views.book_estimate import book_preview

CHEAP, DEAR = "gpt-6-luna", "claude-opus-5-5"


def core(spec: str, verify: str = "", **kw: Any) -> Settings:
    return load_settings(spec_model_routes=spec, verify_model_routes=verify, **kw).for_agent("spec")


def service(tmp_path: Path, settings: Settings) -> SpecService:
    return SpecService(load_spec_settings(spec_data_dir=tmp_path), settings)


def test_what_is_missing_says_which_agent_needs_it(tmp_path: Path) -> None:
    both = service(tmp_path, core(CHEAP, DEAR)).readiness_problems()
    assert f"OPENAI_API_KEY (route fast uses {CHEAP}, from SPEC_MODEL_ROUTES)" in both
    assert (
        f"for Verify: ANTHROPIC_API_KEY (route fast uses {DEAR}, from VERIFY_MODEL_ROUTES)" in both
    )
    assert not [p for p in service(tmp_path, core("")).readiness_problems() if "Verify" in p]


def test_the_critic_is_another_vendor_only_when_it_is(tmp_path: Path) -> None:
    assert service(tmp_path, core("")).critic_vendor() == "same"
    assert service(tmp_path, core(CHEAP, CHEAP)).critic_vendor() == "same"
    assert service(tmp_path, core(CHEAP, DEAR)).critic_vendor() == "different"
    mixed = core(f"fast={DEAR},standard={CHEAP},deep={CHEAP}", DEAR)
    assert service(tmp_path, mixed).critic_vendor() == "same"


def test_each_call_is_priced_at_the_model_of_its_agent(tmp_path: Path, small: Any) -> None:
    prices = route_prices_of(core(CHEAP, DEAR))
    assert prices[price_key("spec.book.words", "standard")].output_usd_per_million == "0.50"
    assert prices[price_key("ver.book.clash", "standard")].output_usd_per_million == "20.00"

    package = package_of_export(small)
    assert package is not None
    writer = service(tmp_path, core("")).profiles.get("weak-default")
    shown = [
        book_preview(package, writer, None, by_route=route_prices_of(c))["estimate"]["high_micros"]
        for c in (core(CHEAP, CHEAP), core(CHEAP, DEAR), core(DEAR, DEAR))
    ]
    assert shown == sorted(
        set(shown)
    )  # a dearer Verify is seen in the estimate, a dearer Spec more


@pytest.mark.parametrize("same", [True, False])
def test_a_live_run_has_a_provider_for_both(tmp_path: Path, same: bool) -> None:
    settings = core(
        CHEAP,
        CHEAP if same else DEAR,
        llm_mode="live",
        forbid_live=False,
        openai_api_key="not-a-key",
        anthropic_api_key="not-a-key",
    )
    spec = service(tmp_path, settings)
    ledger = tmp_path / "ledger.jsonl"
    client: Any = build_gateway(
        settings, spec.settings, SystemClock(), offline=False, ledger_path=ledger
    )
    if same:
        assert client.gateway.provider.name == "openai-responses"
        return
    assert client.own.gateway.provider.name == "openai-responses"
    assert client.verify.gateway.provider.name == "anthropic-messages"
    # both hold their money in the one ledger of the period
    assert {c.gateway.guard.ledger.path for c in (client.own, client.verify)} == {ledger}
