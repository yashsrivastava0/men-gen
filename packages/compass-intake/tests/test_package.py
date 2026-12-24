"""The complete package of a newer export: read tolerantly, marks kept, refused names, rules by screen."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

from mde_compass_intake import read_export, read_package
from mde_compass_intake.package import HUNTED_KINDS

HERE = Path(__file__).parent
EXPORT = HERE / "fixtures" / "package" / "toolshelf-export.json"
OLD = HERE / "fixtures" / "formats" / "format2_full.json"


def export() -> dict[str, Any]:
    return json.loads(EXPORT.read_text(encoding="utf-8"))


def test_an_older_export_has_no_package_and_reads_as_before() -> None:
    si = read_export(json.loads(OLD.read_text(encoding="utf-8")))
    assert si.package is None
    assert all(r.what for r in si.refusals()) and len(si.refusals()) == len(si.declined)


def test_rules_and_sheets_are_found_by_the_older_screen_id() -> None:
    package = read_export(export()).package
    assert package is not None
    sheet = package.sheet_of("SCR-006")
    assert sheet is not None and sheet.id == "S06" and sheet.name == "Tool"
    assert {r.id for r in package.rules_of_screen("SCR-006")} == {"R03", "R04"}
    assert package.rules_of_screen("SCR-999") == ()


def test_refused_names_carry_the_other_names_and_later_is_not_refused() -> None:
    si = read_export(export())
    names = si.refused_names()
    assert {"Payment and deposit", "rent", "floor plan"} <= set(names)
    assert not [n for n in names if n.startswith("Ask all neighbours")]
    assert [r.kind for r in si.refusals() if not r.never] == ["later"]


def test_an_option_nobody_picked_is_not_hunted_for() -> None:
    kinds = {r.what: r.kind for r in read_export(export()).refusals()}
    assert kinds["Stars for neighbours"] == "not_picked"
    assert not {"not_picked", "later"} & HUNTED_KINDS
    assert {"refused", "not_possible"} <= HUNTED_KINDS


def test_a_guess_never_becomes_a_fact_on_the_way() -> None:
    data = export()
    package = data["brief"]["package"]
    package["features"][0]["mark"] = "guess"  # though the older record says Locked and quoted
    record = data["brief"]["scope"][0]
    record.update(
        tier="Locked", confidence=1.0, provenance=[{"type": "user_text", "quote": "x", "ref": "F"}]
    )
    feature = next(f for f in read_export(data).features if f.id == record["id"])
    assert feature.trust.grade == "default" and feature.trust.assumed and not feature.user_evidenced
    view = read_export(data).package
    assert view is not None and view.rules[0].mark == "guess"
    assert view.open_points[0].stand_in and view.open_points[0].mark == "open"


def test_a_future_field_is_ignored_and_a_broken_record_is_a_drift_flag() -> None:
    data = export()
    package = data["brief"]["package"]
    package["tomorrow"] = {"x": 1}
    package["rules"][0]["colour_of_the_day"] = "blue"
    package["rules"][1]["mark"] = "certainly"  # unknown: the careful mark stands
    package["rules"].append("not a record")
    package["screens"].append({"name": "no id"})
    si = read_export(data)
    assert si.package is not None and len(si.package.rules) == 8
    assert si.package.rules[1].mark == "guess"
    assert {"package_broken:rules:1", "package_broken:screens:1"} <= set(si.drift_flags)
    assert read_package("nonsense") == (None, ["package_broken:not_a_mapping"])


def test_the_size_of_the_package_beats_the_interview_budget() -> None:
    data = export()
    data["brief"]["meta"]["plan"]["interview_budget"] = "thorough"
    si = read_export(data)
    assert (si.size_band, si.tier, si.size_band_source) == ("small", "quick", "package")
    without = copy.deepcopy(data)
    del without["brief"]["package"]
    assert read_export(without).tier == "thorough"
