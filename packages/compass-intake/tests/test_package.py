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

# exports of the package talk (prompt 14): number of features and screens, and the hash the person approved
PACKAGES = {
    "stand-in-package-small-moving": (
        "small",
        26,
        20,
        "feb3d60b7279d8ef46f0e16cfe22dcc48deabe2de03f6bd8bc3f51a7b626439e",
    ),
    "stand-in-package-medium-bakery": (
        "medium",
        33,
        30,
        "6ed3d8015d670c06ef1f273a39e381823de73f8b6e225054f7b387b4a82e8faa",
    ),
}


def exports() -> list[Path]:
    return sorted(
        p
        for folder in ("outputs", "research-inputs")
        for p in (COMPASS_DOCS / folder).glob("*.json")
        if p.stem not in PACKAGES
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


@pytest.mark.parametrize("name", sorted(PACKAGES))
def test_a_saved_package_loads_for_research_and_spec_with_its_hash(name: str) -> None:
    size, features, screens, seal = PACKAGES[name]
    export = json.loads((COMPASS_DOCS / "outputs" / f"{name}.json").read_text("utf-8"))
    brief = {k: v for k, v in export["brief"].items() if not k.startswith("_")}
    assert brief_hash(Brief.model_validate(brief)) == seal

    result = intake(export)
    spec, research = result.spec_input, research_read_export(export, load_catalog())
    assert spec is not None and spec.package is not None and not spec.drift_flags
    assert spec.brief_hash == research.brief_hash == seal
    assert (len(spec.package.features), len(spec.package.screens)) == (features, screens)
    assert spec.size_band_source == "package" and research.size_band == size
    assert research.niche and spec.refused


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


def answered(answer: str, *, asked: str = "In which country is it?", mark: str = "said") -> dict:
    """The saved bakery package after its point about the country was answered on the approval page."""
    path = COMPASS_DOCS / "outputs" / "stand-in-package-medium-bakery.json"
    export = json.loads(path.read_text("utf-8"))
    package = export["brief"]["package"]
    package["user_words"].append({"id": "WRD-900", "asked": asked, "answer": answer, "ref": "t"})
    place = next(x for x in package["app"]["lines"] if x["kind"] == "place")
    place.update(mark=mark, words=["WRD-900"], text=answer)
    return export


@pytest.mark.parametrize(
    ("answer", "country", "code"),
    [
        ("Portugal", "Portugal", "pt"),
        ("In Germany, prices in euros", "Germany", "de"),
        ("It is in the United Arab Emirates", "United Arab Emirates", "ae"),
        ("No idea yet, it is not decided", "", None),  # "no", "it" and "is" are words, not codes
        ("One country, one language", "", None),
    ],
)
def test_a_country_said_on_the_approval_page_reaches_research_and_spec(
    answer: str, country: str, code: str | None
) -> None:
    export = answered(answer)
    spec = intake(export).spec_input
    research = research_read_export(export, load_catalog())
    assert spec is not None
    for place in (spec.geography, research.geography):
        assert (place.country or "", place.country_code) == (country, code)
        assert place.uncertain is (code is None)


def test_only_an_answer_of_the_person_about_the_place_names_the_country() -> None:
    for export in (answered("Portugal", mark="guess"), answered("Portugal", asked="")):
        spec = intake(export).spec_input
        assert spec is not None and not spec.geography.country


# ---------------------------------------------------------------- what the build book needs (prompt 16, section 5.1)


def _bakery() -> dict:
    path = COMPASS_DOCS / "outputs" / "stand-in-package-medium-bakery.json"
    return json.loads(path.read_text(encoding="utf-8"))["brief"]


def test_nothing_of_the_package_is_dropped_on_the_way() -> None:
    from mde_compass_intake.package import read_package

    brief = _bakery()
    raw, package = brief["package"], read_package(brief)
    assert package is not None
    assert (package.name, package.language, len(package.groups)) == ("Morning Bread", "en", 10)
    for ours, theirs in zip(package.things, raw["things"], strict=True):
        assert [x.then for x in ours.states] == [x["then"] for x in theirs["states"]]
    for ours, theirs in zip(package.screens, raw["screens"], strict=True):
        assert (ours.group, ours.main_place, list(ours.main_for)) == (
            theirs["group"],
            theirs["main_place"],
            theirs["main_for"],
        )
        assert [x.reason for x in ours.lines] == [x["reason"] for x in theirs["lines"]]
    assert [x.first_screen for x in package.people] == [x["first_screen"] for x in raw["people"]]
    assert [list(x.to) for x in package.messages] == [x["to"] for x in raw["messages"]]
    assert [list(x.remembers) for x in package.features] == [
        x["remembers"] for x in raw["features"]
    ]
    assert [list(x.people) for x in package.paths] == [x["people"] for x in raw["paths"]]
    assert [(x.name, x.used_for, x.preview) for x in package.service_sheets] == [
        (x["name"], x["used_for"], x["preview"]) for x in raw["services"]
    ]
    assert [[o.text for o in x.options] for x in package.open_points] == [
        [o["text"] for o in x["options"]] for x in raw["open_points"]
    ]
    look = raw["look"]
    assert (package.look.layout, package.look.round, package.look.palette_name) == (
        look["layout"],
        look["round"],
        look["palette"]["name"],
    )
    assert list(package.look.style.not_chosen) == look["style"]["not_chosen"]


def test_a_broken_new_field_is_empty_never_an_error() -> None:
    from mde_compass_intake.package import read_package

    brief = copy.deepcopy(_bakery())
    p = brief["package"]
    p["groups"], p["services"], p["language"] = 3, [{"used_for": "x"}], None
    p["screens"][0]["main_place"] = "first"
    p["open_points"][0]["options"] = ["x", {"text": "ok"}]
    p["look"]["palette"] = None
    package = read_package(brief)
    assert package is not None
    assert (package.groups, package.service_sheets, package.language) == ((), (), "")
    assert package.screens[0].main_place == 0 and package.look.palette_name == ""
    assert [o.text for o in package.open_points[0].options] == ["ok"]
