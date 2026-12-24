"""SPC-17 / DSG-01: what Compass saved about the look and the use reaches ``SpecInput``, graded like every setting.

The brand sentence (colour words, logo), who the users are, where the app is used, how success is measured and the apps
the person likes (what to borrow or avoid). Exports that do not hold them read exactly as before, with empty values.
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import SpecInput, read_export

NINE = Path(__file__).resolve().parents[3] / "docs" / "compass" / "research-inputs"
FORMATS = Path(__file__).resolve().parent / "fixtures" / "formats"


@cache
def load(name: str) -> SpecInput:
    path = NINE / f"{name}.json"
    if not path.exists():
        pytest.skip(f"export {name} is not in the repository")
    return read_export(json.loads(path.read_text(encoding="utf-8")))


def test_the_freight_brand_sentence_keeps_its_colour_words_and_logo_with_a_trust_mark() -> None:
    si = load("thorough-freight-fleet-india")
    assert any("deep blue and orange" in v and "logo" in v for v in si.brand_assets.values)
    t = si.brand_assets.trust
    # the person's own words, found in the record, but Compass was only 0.6 sure it was a brand answer: not Locked
    assert t.verified_quote and t.quote_ids == ("FCT-133",) and t.grade == "default"
    assert si.brand.values == ("TruckSetu",)  # the brand name setting is unchanged
    assert set(si.traits.values) == {"tech_new", "tech_comfortable", "multilingual"}
    assert si.traits.trust.grade == "locked" and si.success_measures.values == ("time_saved",)


def test_where_it_is_used_and_the_liked_apps_keep_what_to_borrow_and_avoid() -> None:
    yoga = load("quick-yoga-studio-bengaluru")
    assert (
        yoga.usage_context.values == ("on_the_go",) and yoga.usage_context.trust.grade == "locked"
    )
    site = load("synthetic-big-site-safety-central-america")
    assert site.usage_context.values == ("on_site", "in_office")
    assert site.usage_context.trust.assumed  # a guess of Compass, said so
    procore = next(a for a in site.liked_apps if a.label == "Procore")
    assert procore.borrow == ("document library", "daily logs") and procore.avoid == (
        "per-seat pricing",
    )
    assert procore.trust.grade == "default" and procore.trust.assumed
    assert site.references == tuple(
        a.label for a in site.liked_apps
    )  # the labels list is as before


@pytest.mark.parametrize("path", sorted(FORMATS.glob("*.json")), ids=lambda p: p.stem)
def test_an_export_without_them_reads_them_as_empty(path: Path) -> None:
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    si = read_export(data)
    for name in ("brand_assets", "traits", "usage_context", "success_measures"):
        setting = getattr(si, name)
        assert isinstance(setting.values, tuple)
    brief = data.get("brief", {})
    if not isinstance(brief.get("experience"), dict) or "brand.assets" not in brief["experience"]:
        assert si.brand_assets.values == ()


# (a plain string is read as one value, like every other setting)
@pytest.mark.parametrize(
    "wrong", [None, 5, [], {"value": 7, "tier": "Locked"}, [{"x": 1}]], ids=repr
)
def test_a_wrong_shape_never_breaks_the_reader(wrong: Any) -> None:
    data = json.loads((NINE / "thorough-freight-fleet-india.json").read_text(encoding="utf-8"))
    data["brief"]["experience"]["brand.assets"] = wrong
    data["brief"]["audience"]["traits"] = wrong
    data["brief"]["references"] = wrong
    si = read_export(data)
    assert si.brand_assets.values == () and si.traits.values == () and si.liked_apps == ()
