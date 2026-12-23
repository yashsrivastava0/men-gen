"""RES-08: which research providers an integration may cite, judged per fact; the Brief's own and local ones first."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import read_export, read_research
from mde_compass_intake.models import Idea
from mde_compass_intake.spec_input import Geography, Integration, SpecInput
from mde_spec_agent.derive import derive_graph
from mde_spec_agent.derive.providers import choose

ROOT = Path(__file__).resolve().parents[4]
OUTPUTS = ROOT / "docs" / "research-agent" / "outputs" / "claude-2026-11-13"
EXPORTS = ROOT / "docs" / "compass" / "research-inputs"


def _item(iid: str, evidence: str, region: str = "unknown") -> dict[str, Any]:
    return {"id": iid, "kind": "provider_fact", "evidence": evidence, "about_region": region}


def _dossier(
    did: str, provider: str, capability: str, items: list[str], **kw: Any
) -> dict[str, Any]:
    return {"id": did, "provider": provider, "capability": capability, "item_ids": items, **kw}


def _view(items: list[dict[str, Any]], dossiers: list[dict[str, Any]]):
    return read_research({"status": "complete", "items": items, "dossiers": dossiers})


def _si(**over: Any) -> SpecInput:
    return SpecInput(idea=Idea(summary="An app that takes payments"), **over)


def test_one_official_fact_makes_a_provider_citable_and_only_that_fact_is_cited() -> None:
    view = _view(
        [_item("RI-1", "official"), _item("RI-2", "single_source"), _item("RI-3", "unverified")],
        [_dossier("DS-1", "PayOne", "payments", ["RI-1", "RI-2", "RI-3"])],
    )
    got = choose(list(view.dossiers), view, _si(), need="payments")
    assert [d.provider for d in got.dossiers] == ["PayOne"] and got.cited == ("RI-1",)


def test_a_provider_with_only_single_source_facts_is_never_cited() -> None:
    view = _view(
        [_item("RI-1", "single_source", "in")],
        [_dossier("DS-1", "LocalPay", "payments", ["RI-1"])],
    )
    got = choose(
        list(view.dossiers), view, _si(geography=Geography(country_code="in")), need="payments"
    )
    assert got.dossiers == () and got.cited == ()  # R21: Default only on official or corroborated


def test_the_providers_the_brief_names_come_first() -> None:
    view = _view(
        [_item("RI-1", "official"), _item("RI-2", "official")],
        [
            _dossier("DS-1", "PayOne", "payments", ["RI-1"]),
            _dossier("DS-2", "Pay Two", "payments", ["RI-2"]),
        ],
    )
    si = _si(
        integrations=(Integration(name="payments", notes="we already use pay two for invoices"),)
    )
    got = choose(list(view.dossiers), view, si, need="payments")
    assert [d.provider for d in got.dossiers] == ["Pay Two"] and got.cited == ("RI-2",)


def test_providers_with_facts_about_the_briefs_country_come_first() -> None:
    view = _view(
        [_item("RI-1", "official", "global"), _item("RI-2", "corroborated", "pt")],
        [
            _dossier("DS-1", "WorldPay", "payments", ["RI-1"]),
            _dossier("DS-2", "Casa", "payments", ["RI-2"]),
        ],
    )
    si = _si(geography=Geography(country="Portugal", country_code="pt"))
    assert [
        d.provider for d in choose(list(view.dossiers), view, si, need="payments").dossiers
    ] == ["Casa"]
    nowhere = _si(geography=Geography(country="Chile", country_code="cl"))
    assert [
        d.provider for d in choose(list(view.dossiers), view, nowhere, need="payments").dossiers
    ] == [
        "WorldPay",
        "Casa",
    ]  # none is local: every citable provider stays


def test_a_vendor_that_only_lists_the_need_gives_way_to_providers_of_that_capability() -> None:
    view = _view(
        [_item("RI-1", "official"), _item("RI-2", "official")],
        [
            _dossier(
                "DS-1", "Engage", "messaging", ["RI-1"], integrations=["messaging", "payments"]
            ),
            _dossier("DS-2", "PayOne", "payments", ["RI-2"]),
        ],
    )
    got = choose(list(view.dossiers), view, _si(), need="payments")
    assert [d.provider for d in got.dossiers] == ["PayOne"]
    alone = choose([view.dossiers[0]], view, _si(), need="payments")
    assert [d.provider for d in alone.dossiers] == ["Engage"]  # nothing better: it stays


@pytest.mark.parametrize(
    ("export", "run"),
    [
        ("standard-produce-marketplace-nashik", "medium-produce-marketplace-nashik"),
        ("thorough-freight-fleet-india", "big-freight-fleet-india"),
    ],
)
def test_the_india_apps_cite_only_citable_facts_of_local_providers(export: str, run: str) -> None:
    epath, rpath = EXPORTS / f"{export}.json", OUTPUTS / run / "research.json"
    if not (epath.exists() and rpath.exists()):
        pytest.skip("a saved export or research run is not in this checkout")
    si = read_export(json.loads(epath.read_text(encoding="utf-8")))
    view = read_research(json.loads(rpath.read_text(encoding="utf-8")))
    label = {i.id: i for i in view.items}
    by_name = {d.provider: d for d in view.dossiers}
    g = derive_graph(si, view).graph
    with_providers = [i for i in g.integrations.values() if i.provider_ids]
    assert with_providers
    for integ in with_providers:
        cited = set(integ.claims_used)
        assert cited and all(label[x].evidence in ("official", "corroborated") for x in cited)
        for name in (
            integ.provider_ids
        ):  # each named provider rests on a cited fact about the Brief's country
            own = set(by_name[name].item_ids) & cited
            assert any(label[x].about_region == si.geography.country_code for x in own), name
