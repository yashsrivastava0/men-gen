"""The list of services as data: key names, which service is chosen, what is said when none has a key."""

from __future__ import annotations

from pathlib import Path

import pytest

from mde_research_agent.adapters import services
from mde_research_agent.adapters.keenable import PROCESS_STATE
from mde_research_agent.compose import build_ports, readiness
from mde_research_agent.config import ResearchSettings, choose_provider, key_of, keys_present
from mde_research_agent.preflight import _key_checks
from mde_research_agent.spend.credits import CreditLedger, describe, key_fingerprint


def settings(**keys: str) -> ResearchSettings:
    return ResearchSettings(_env_file=None, **keys)  # type: ignore[call-arg, arg-type]


@pytest.mark.parametrize("name", ["KEENABLE_API_KEY", "keenable"])
def test_both_key_names_work_and_quotes_go(monkeypatch: pytest.MonkeyPatch, name: str) -> None:
    monkeypatch.setenv(name, " 'made-up-1' ")
    found = settings()
    assert key_of(found, "keenable") == "made-up-1" and keys_present(found)["keenable"]
    assert "made-up-1" in found.secret_values() and "made-up-1" not in repr(found)


def test_the_long_name_wins_and_an_empty_one_does_not(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("keenable", "made-up-short")
    monkeypatch.setenv("KEENABLE_API_KEY", "made-up-long")
    assert key_of(settings(), "keenable") == "made-up-long"
    monkeypatch.setenv("KEENABLE_API_KEY", "")
    assert key_of(settings(), "keenable") == "made-up-short"


def test_choosing_and_readiness() -> None:
    none = settings()
    assert choose_provider(none) == "none"
    assert readiness(none) == ["TAVILY_API_KEY, SERPER_API_KEY or KEENABLE_API_KEY"]
    assert choose_provider(settings(keenable_api_key="made-up")) == "keenable"
    assert choose_provider(settings(keenable_api_key="k", serper_api_key="s")) == "serper"
    chosen = settings(research_search_provider="keenable")
    assert choose_provider(chosen) == "keenable" and readiness(chosen) == []


def test_every_service_builds_and_only_a_keyless_one_without_a_key(tmp_path: Path) -> None:
    ledger = CreditLedger(tmp_path / "credits.json")
    for entry in services.services():
        search, _, _ = build_ports(entry.name, settings(), credits=ledger)
        assert (search is not None) == entry.keyless
        search, _, _ = build_ports(
            entry.name, settings(**{entry.key_field: "made-up"}), credits=ledger
        )
        assert search is not None and search.name == entry.name


def test_credits_show_a_keyless_service_only_once_there_is_something_to_say(tmp_path: Path) -> None:
    ledger = CreditLedger(tmp_path / "credits.json")
    shown = [r["provider"] for r in describe(ledger.snapshot(), keys={})]
    assert shown == ["tavily", "serper"]
    ledger.add_credits("keenable", 3)
    rows = describe(ledger.snapshot(), keys={})
    assert [r["provider"] for r in rows] == ["tavily", "serper", "keenable"]
    assert rows[-1]["used"] == 3 and rows[-1]["can_check"] is False


def test_preflight_says_when_the_key_was_rejected() -> None:
    cfg = settings(keenable_api_key="made-up-rejected")
    mark = key_fingerprint("made-up-rejected")
    PROCESS_STATE.rejected.add(mark)
    try:
        lines = {c["id"]: c for c in _key_checks(cfg, keys_present(cfg))}
    finally:
        PROCESS_STATE.rejected.discard(mark)
    assert not lines["key:keenable"]["ok"] and "401" in lines["key:keenable"]["detail"]
    assert "made-up-rejected" not in str(lines)
    keyless = {c["id"]: c for c in _key_checks(settings(), keys_present(settings()))}
    assert keyless["key:keenable"]["ok"] and "keyless" in keyless["key:keenable"]["detail"]
    assert not keyless["key:tavily"]["ok"]
