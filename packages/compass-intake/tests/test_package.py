"""The complete package through the reader (D-282), and the proof that older exports are unaffected."""

from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.domain.hashing import brief_hash
from mde_compass_intake import intake, read_export
from mde_research_agent.catalog.loader import load_catalog
from mde_research_agent.intake import read_export as research_read_export

ROOT = Path(__file__).resolve().parents[3]
COMPASS_DOCS = ROOT / "docs" / "compass"
EXAMPLE = ROOT / "agents" / "compass" / "tests" / "fixtures" / "package_example.json"

# The hash of every export's Brief as the code computed it BEFORE the package existed (commit fbb37b4a). The hospital
# export's stored ``_hash`` was already different then (it was made by an older version of Compass).
HASHES_BEFORE = {
    "delhi-restaurant-delivery": "e08741d7c34577f9855b8bcdbc393661a9169904ea8cd18e87860d8d8f3ea743",
    "hospital-chain-enterprise": "15909deace3a972cf0e4d8dfeadccbe2faaaa8b16f443d7d90f9f7bcd10ce1be",
    "pune-clinic-appointments": "8c4f7ec160d5b147e22e63d2cae66ac9dee5aec3469668b00434346e3b31f224",
    "stand-in-enterprise-freight-india": "de6d57ac6dd41c75f3abf0845d47223c76df1163c5f2bb8f2be4d8219c8531a5",
    "stand-in-medium-home-services-pune": "b43cc631ce36b66a58b54a9cabe89818eead8a9e057f8211f65efb5729052504",
    "quick-yoga-studio-bengaluru": "a621e7b393ac6974e316347c39d70e384f68d5d87fc931735c0053a8963265f6",
    "standard-produce-marketplace-nashik": "aaf318ac34c2e25f026d53ce1a8c344d1f2dda3769f0d68c8a562d967fcb6c7b",
    "synthetic-big-site-safety-central-america": "f4489816d2e0bd4b99d6e801cd7ce592db99f786b3adbfeaebb6548cacd0992c",
    "synthetic-medium-school-parents-dakar": "08d54fa56437017db8cfb6b38fe4d472dde758b1e644190700a3d9a8c3c35d5e",
    "synthetic-small-bike-repair-porto": "b1444280e8ab7e8afea1532aa655f4815930a506267e40150a86acf4e6f25b49",
    "thorough-freight-fleet-india": "0e29e718c91b770866370f32bde66b5066723f4045a58c0866375eeb52f9bc36",
}


def exports() -> list[Path]:
    return sorted(
        p
        for folder in ("outputs", "research-inputs")
        for p in (COMPASS_DOCS / folder).glob("*.json")
    )


@pytest.mark.parametrize("path", exports(), ids=lambda p: f"{p.parent.name}/{p.stem}")
def test_every_old_export_loads_for_research_and_spec_with_the_same_hash(path: Path) -> None:
    export = json.loads(path.read_text(encoding="utf-8"))
    brief = {k: v for k, v in export["brief"].items() if not k.startswith("_")}
    assert brief_hash(Brief.model_validate(brief)) == HASHES_BEFORE[path.stem]

    spec = read_export(export)
    research = research_read_export(export, load_catalog())
    assert spec.brief_hash == research.brief_hash == export["brief"]["_hash"]
    assert spec.package is None and research.niche == () and research.size_band == ""
    assert spec.size_band_source != "package"
    assert [x.what for x in spec.refused] == list(spec.declined)
    assert not any(f.id.startswith("FCT-RUL") for f in spec.domain_facts)


def with_package(stem: str = "synthetic-small-bike-repair-porto") -> dict:
    export = json.loads((COMPASS_DOCS / "research-inputs" / f"{stem}.json").read_text("utf-8"))
    export["brief"]["package"] = json.loads(EXAMPLE.read_text(encoding="utf-8"))
    return export


def test_the_package_reaches_spec_with_its_marks() -> None:
    result = intake(with_package())
    spec = result.spec_input
    assert spec is not None
    package = spec.package
    assert package is not None and not spec.drift_flags
    assert len(package.features) == 8 and len(package.screens) == 9 and len(package.rules) == 6
    assert package.look.palette and package.look.colours.strength == "rule"
    assert package.user_words[0].answer.startswith("I want an app")
    refused = {x.what: x for x in spec.refused}
    assert refused["Payments"].also_called == ("fee", "deposit", "price")
    assert refused["Several streets"].kind == "later"
    assert "Payments" in spec.declined and "Several streets" not in spec.declined
    rule = next(f for f in spec.rules_and_numbers if f.id == "FCT-RUL-001")
    assert rule.refs == ("FTR-001", "SCR-001") and rule.trust.grade == "locked"
    assert "#1F6B3A" in spec.brand_assets.values[0] and spec.brand_assets.trust.grade == "locked"


@pytest.mark.parametrize(
    ("band", "tier"), [("small", "quick"), ("medium", "standard"), ("large", "thorough")]
)
def test_the_counted_size_wins_over_the_interview_budget(band: str, tier: str) -> None:
    export = with_package()
    export["brief"]["package"]["size"]["band"] = band
    export["brief"].setdefault("meta", {})["plan"] = {"interview_budget": "standard"}
    spec = read_export(export)
    assert (spec.size_band, spec.size_band_source, spec.tier) == (band, "package", tier)


def test_a_broken_package_is_read_as_empty_parts_never_an_error() -> None:
    export = with_package()
    export["brief"]["package"] = {"rules": "none", "screens": [7, {"name": "x"}], "size": []}
    spec = read_export(export)
    assert spec.package is not None
    assert spec.package.rules == () and spec.package.screens == () and spec.size_band != ""
    odd = copy.deepcopy(with_package())
    odd["brief"]["package"]["rules"][0]["mark"] = "certain"
    read = read_export(odd).package
    assert read is not None and read.rules[0].mark == "guess"  # never read as the person's word


def test_research_gets_niche_refusals_and_the_chosen_look() -> None:
    export = with_package()
    export["brief"]["research_requests"] = []
    research = research_read_export(export, load_catalog())
    assert research.size_band == "small"
    assert any(x.startswith("[said] who: The households") for x in research.niche)
    assert "deposit" in research.declined and "Several streets" not in research.declined
    assert "colours (rule): Street green" in research.look_chosen
    assert [r.id for r in research.requests] == ["RR-001"]  # the package's look-up
