"""The package as the build book reads it: every field, in both shapes agent 1 writes (D-411)."""

from __future__ import annotations

import copy
import json
import re
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake.book_package import Package, package_of_export, read_book_package
from mde_compass_intake.book_package_short import as_long, is_short, long_number

# the example of the other agent 1, copied unchanged to the path it has on ``main``
SHORT_EXAMPLE = Path(__file__).parent / "fixtures" / "package" / "toolshelf-export.json"
OUTPUTS = Path(__file__).resolve().parents[3] / "docs" / "compass" / "outputs"


def _brief(name: str) -> dict[str, Any]:
    return json.loads((OUTPUTS / f"{name}.json").read_text(encoding="utf-8"))["brief"]


def _bakery() -> dict[str, Any]:
    return _brief("stand-in-package-medium-bakery")


def read(brief: dict[str, Any]) -> Package:
    package = read_book_package(brief)
    assert package is not None
    return package


# ------------------------------------------------------------------------------------------------- the long numbers


def test_nothing_of_the_package_is_dropped_on_the_way() -> None:

    brief = _bakery()
    raw, package = brief["package"], read_book_package(brief)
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

    brief = copy.deepcopy(_bakery())
    p = brief["package"]
    p["groups"], p["services"], p["language"] = 3, [{"used_for": "x"}], None
    p["screens"][0]["main_place"] = "first"
    p["open_points"][0]["options"] = ["x", {"text": "ok"}]
    p["look"]["palette"] = None
    package = read_book_package(brief)
    assert package is not None
    assert (package.groups, package.service_sheets, package.language) == ((), (), "")
    assert package.screens[0].main_place == 0 and package.look.palette_name == ""
    assert [o.text for o in package.open_points[0].options] == ["ok"]


# ------------------------------------------------------------------------------------------------ the short numbers
def line(text: str, mark: str = "usual", *words: str) -> dict[str, Any]:
    return {"text": text, "mark": mark, "words": list(words), "reason": ""}


def short() -> dict[str, Any]:
    """The smallest package in the short shape with one of everything that is worked out."""
    return {
        "format_version": 1,
        "language": "en",
        "size": "small",
        "app": {"name": line("Tool shelf", "guess"), "apps": line("One app.")},
        "niche": {
            "who": line("Neighbours", "said", "U01"),
            "gap": line("Shops, not neighbours."),
            "consequences": [{**line("No prices anywhere."), "points": ["F01", "S02"]}],
        },
        "groups": [{"id": "G01", "name": "Lending", "area": "special"}],
        "areas": [
            {"area": "special", "state": "in", "reason": ""},
            {"area": "money", "state": "asked", "reason": "nobody said"},
        ],
        "people": [
            {"id": "W01", "name": "Neighbour", "first_screen": "S01", "may_see": line("All tools")}
        ],
        "features": [
            {
                "id": "F01",
                "ref": "FTR-007",
                "name": "Lend a tool",
                "group": "G01",
                "people": ["W01"],
                "does": line("One taps “Lend” on S02."),
                "what_if": [line("Somebody was faster: “Gone already.” stands there.")],
                "screens": ["S02"],
                "remembers": ["T01"],
                "not_applicable": ["other_side"],
            }
        ],
        "not_included": [
            {"id": "N01", "ref": "FTR-002", "what": "Prices", "kind": "refused"}
            | {"mark": "said", "words": ["U01"], "why": "no money please"},
            {"id": "N02", "what": "Maps", "kind": "not_picked", "mark": "guess"},
        ],
        "paths": [
            {
                "id": "P01",
                "name": "Lend",
                "people": ["W01"],
                "screens": ["S01", "S02"],
                "steps": [{"text": "They tap “Lend”.", "screen": "S02"}],
                "done_when": line("The tool stands as lent."),
            }
        ],
        "rules": [
            {"id": "R01", "text": "2 tools at a time.", "applies_to": ["W01"], "features": ["F01"]}
            | {"screens": ["S02"], "figures": [{"value": "2", "unit": "tools", "of": "one person"}]}
        ],
        "messages": [
            {
                "id": "M01",
                "when": "The day before it is due (R01).",
                "to": "W01",
                "text": "Tomorrow",
            }
            | {"opens": "S02", "switch": "Remind me"}
        ],
        "things": [
            {
                "id": "T01",
                "name": "Tool",
                "how_many": line("up to 50", "guess"),
                "states": [{"name": "lent", "how": "Somebody taps “Lend”.", "message": "M01"}],
            }
        ],
        "services": [{"id": "V01", "name": "Shared store", "in_preview": "on the phone"}],
        "offline": [line("The list can be read, but V01 is not reached.")],
        "look": {
            "style": {"label": "Workbench", "own_words": "like my shed", "mark": "said"},
            "style_look": {"round": 0, "density": "full", "dark": False},
            "main_layout": "grid",
            "first_sight": line("The tools"),
            "avoid": [line("No shop.")],
            "sketch": {"title": "Shelf", "items": [{"title": "Saw", "badge": "free"}]},
        },
        "screens": [
            {
                "id": "S01",
                "name": "Shelf",
                "group": "G01",
                "main_place": 1,
                "comes_from": [],
                "does": [{"text": "Touch a tool", "follows": "It opens.", "to": "S02"}],
            },
            {
                "id": "S02",
                "name": "One tool",
                "comes_from": ["M01", "S01"],
                "does": [{"text": "Touch “Lend”", "follows": "It is yours.", "to": "S01"}],
                "special": [line("Lent already: “Back on Friday.”"), line("It is 7:30: closed.")],
            },
        ],
        "please_check": [
            {
                "id": "C01",
                "question": "How long?",
                "why": "decides the messages",
                "about": ["R01"],
                "answers": [{"id": "a1", "text": "3 days"}, {"id": "a2", "text": "A week"}],
                "proposal": "a2",
                "answer": "a1",
            }
        ],
        "open_points": [
            {"id": "O01", "question": "Which town?", "stand_in": "[town]", "about": ["S01"]}
        ],
        "look_ups": [{"id": "L01", "question": "How do others show it?", "helps": ["S02"]}],
        "words": [
            {"id": "U01", "asked": "", "text": "Tools of S02 street, no money", "source": "evt"}
        ],
    }


def test_the_numbers_become_long_also_inside_a_sentence_but_never_in_the_words_of_the_person() -> (
    None
):
    p = read({"package": short()})
    assert [x.id for x in p.screens] == ["SCR-001", "SCR-002"]
    assert p.features[0].lines[0].text == "One taps “Lend” on SCR-002."
    assert p.messages[0].when == "The day before it is due (RUL-001)."
    assert "“Shared store” is not reached" in p.offline[0].text  # a service has no number there
    assert (p.user_words[0].id, p.user_words[0].answer) == (
        "WRD-001",
        "Tools of S02 street, no money",
    )
    # the numbers of the older sections stay out: F14 and a refused thing may carry the same one there
    assert p.features[0].id == "FTR-001"
    assert (long_number("O02"), long_number("C02")) == ("CHK-102", "CHK-002")
    assert (long_number("SCR-003"), long_number("A12"), long_number("")) == ("SCR-003", "A12", "")


def test_only_a_number_of_this_package_is_rewritten() -> None:
    raw = short()
    raw["rules"][0]["text"] = "Bolts of size M12 and paper of size A04 stay as they are; S02 not."
    assert read({"package": raw}).rules[0].text == (
        "Bolts of size M12 and paper of size A04 stay as they are; SCR-002 not."
    )


def test_what_the_short_shape_does_not_say_is_worked_out() -> None:
    p = read({"package": short()})
    first, second = p.screens
    assert [(x.case, x.text, x.to) for x in (*first.lines, *second.lines)] == [
        ("Touch a tool", "It opens.", "SCR-002"),
        ("Lend", "Touch “Lend” → It is yours.", "SCR-001"),
        ("Lent already", "“Back on Friday.”", ""),
        ("It is 7:30", "closed.", ""),
    ]
    assert (first.start, second.start, first.group) == ("first opening", "", "niche")
    assert (p.things[0].features, p.paths[0].features) == (("FTR-001",), ("FTR-001",))
    assert (p.messages[0].features, p.messages[0].to) == (("FTR-001",), ("ROL-001",))
    assert p.messages[0].to_whom == "Neighbour"
    case = next(x for x in p.features[0].lines if x.kind == "what_if")
    assert (case.case, case.text) == ("Somebody was faster", "“Gone already.” stands there.")
    assert not next(x for x in p.features[0].lines if x.kind == "other_side").applies


def test_the_noes_the_points_and_the_look_arrive() -> None:
    p = read({"package": short()})
    assert [(x.id, x.kind, x.quote) for x in p.not_included] == [
        ("NIN-001", "refused", "no money please"),
        ("NIN-002", "offered", ""),
    ]
    check, town = p.open_points
    assert (check.expensive, check.safe, check.answer) == (True, "A week", "3 days")
    assert (check.targets, [o.text for o in check.options]) == (("RUL-001",), ["3 days", "A week"])
    assert (town.id, town.safe, town.expensive) == ("CHK-101", "[town]", False)
    assert [(g.group, g.answer) for g in p.groups] == [("niche", "in"), ("money", "open")]
    assert (p.look.style.name, p.look.style.description) == ("Workbench", "like my shed")
    assert (p.look.layout, p.look.density) == ("grid", "full")
    assert [x.kind for x in p.look.lines] == ["thought", "must_not_look_like", "sketch"]
    assert "Saw, free" in p.look.lines[-1].text
    assert p.follows[0].features == ("FTR-001", "SCR-002")


@pytest.mark.parametrize("part", sorted(short()))
def test_a_broken_part_of_the_short_shape_is_empty_never_an_error(part: str) -> None:
    for wrong in (None, 3, "x", [3, "x", {}], {"x": []}):
        raw = short()
        raw[part] = wrong
        if is_short(raw):
            assert read({"package": raw}).screens or part == "screens"


def test_no_sentence_of_a_real_package_is_lost() -> None:
    """Every text of every part stands somewhere in the package the lane reads. ``assumed`` repeats lines that are there."""
    export = json.loads(SHORT_EXAMPLE.read_text(encoding="utf-8"))
    raw = export["brief"]["package"]
    assert is_short(raw) and not is_short(_bakery()["package"])
    package = package_of_export(export)
    assert package is not None
    counts = {k: len(raw[k]) for k in ("people", "features", "screens", "paths", "rules", "things")}
    assert {k: len(getattr(package, k)) for k in counts} == counts
    kept = json.dumps(as_long(raw), ensure_ascii=False)

    def texts(value: Any) -> list[str]:
        if isinstance(value, dict):
            return [t for k, v in value.items() if k not in ("id", "ref") for t in texts(v)]
        if isinstance(value, list):
            return [t for v in value for t in texts(v)]
        return [value] if isinstance(value, str) and " " in value else []

    parts = {k: v for k, v in raw.items() if k not in ("assumed", "reading", "last", "groups")}
    lost = [
        bit
        for text in texts(parts)
        for bit in text.split(": ")  # a moment and what happens then are two fields now
        if json.dumps(_long(bit).strip(), ensure_ascii=False)[1:-1] not in kept
    ]
    assert [t for t in lost if not re.search(r"\bV\d{2}\b", t)] == []


def _long(text: str) -> str:
    return re.sub(r"\b[A-Z]\d{2}\b", lambda m: long_number(m[0]), text)
