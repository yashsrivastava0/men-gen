"""The consumer views carry the package in one new key, absent for a Brief without one (D-282)."""

from __future__ import annotations

import json
from pathlib import Path

from mde_compass.domain.brief import Brief
from mde_compass.domain.package import AppPackage
from mde_compass.views.consumers import build_handoff
from mde_compass.views.testing import rich_brief

EXAMPLE = Path(__file__).resolve().parents[1] / "fixtures" / "package_example.json"


def brief_with_package() -> Brief:
    package = AppPackage.model_validate_json(EXAMPLE.read_text(encoding="utf-8"))
    return rich_brief().model_copy(update={"package": package})


def test_no_package_no_new_key() -> None:
    assert all("package" not in view for view in build_handoff(rich_brief()).values())


def test_each_consumer_gets_its_parts_with_their_marks() -> None:
    views = build_handoff(brief_with_package())
    text = json.dumps(views)  # JSON-able
    research = views["research"]["package"]
    assert set(research) == {"niche", "look", "look_ups", "not_included"}  # type: ignore[arg-type]
    blueprint = views["blueprint"]["package"]
    assert blueprint["rules"][0]["mark"] == "said" and blueprint["screens"]  # type: ignore[index]
    assert blueprint["features"][0]["lines"][0]["mark"]  # type: ignore[index]
    assert views["design"]["package"]["look"]["palette"]["main"] == "#1F6B3A"  # type: ignore[index]
    verify = views["verify"]["package"]
    assert verify["not_included"][0]["also_called"] == ["fee", "deposit", "price"]  # type: ignore[index]
    assert verify["rules"] and verify["user_words"]  # type: ignore[index]
    assert set(verify["features"][0]) == {"id", "name", "done_when"}  # type: ignore[index]
    assert text.count('"done_when"') >= 8
