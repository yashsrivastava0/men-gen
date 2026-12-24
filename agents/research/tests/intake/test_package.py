"""What Research takes from the complete package: look-ups with their numbers, refused names, marks, size."""

from __future__ import annotations

import json
from pathlib import Path

from mde_research_agent.catalog import load_catalog
from mde_research_agent.core.refused import names_refused
from mde_research_agent.inputs.preview import compass_info
from mde_research_agent.intake import read_export

ROOT = Path(__file__).resolve().parents[4]
EXPORT = ROOT / "packages" / "compass-intake" / "tests" / "fixtures" / "package"


def export() -> dict:
    return json.loads((EXPORT / "toolshelf-export.json").read_text(encoding="utf-8"))


def read(data: dict):
    return read_export(data, load_catalog())


def test_each_look_up_request_knows_the_package_numbers_it_helps() -> None:
    inp = read(export())
    assert {r.id: r.helps for r in inp.requests} == {
        "RR-001": ("F03", "F05", "F06"),
        "RR-002": ("F01",),
    }
    assert not any(r.thin for r in inp.requests)
    assert inp.package_numbers["FTR-003"] == "F03"


def test_a_look_up_that_no_request_carries_is_still_looked_up() -> None:
    data = export()
    data["brief"]["research_requests"] = []
    inp = read(data)
    assert [(r.id, r.helps[0]) for r in inp.requests] == [("RR-001", "F03"), ("RR-002", "F01")]


def test_refused_things_are_declined_also_under_their_other_names() -> None:
    inp = read(export())
    assert {"rent", "fee", "deposit", "floor plan"} <= set(inp.declined)
    assert names_refused("Deposits held by the app", inp.refused)
    assert names_refused("Interactive floor plans", inp.refused)
    assert not names_refused("Current flat", inp.refused)


def test_marks_reach_research_and_the_size_wins() -> None:
    data = export()
    data["brief"]["package"]["features"][0]["mark"] = "guess"
    data["brief"]["scope"][0]["tier"] = "Locked"
    first = read(data).features[0]
    assert (first.mark, first.tier) == ("guess", "default")
    data["brief"]["meta"]["plan"]["interview_budget"] = "thorough"
    assert compass_info(data)["tier"] == "quick"


def test_an_older_export_is_untouched() -> None:
    data = export()
    del data["brief"]["package"]
    inp = read(data)
    assert inp.refused == () and inp.package_numbers == {} and inp.package_size == ""
    assert all(not r.helps for r in inp.requests)
