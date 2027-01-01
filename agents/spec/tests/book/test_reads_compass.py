"""Each thing agent 1 writes about an app changes the build book: one package, once without it and once with it."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from evals.spec_book import mock_inputs

PALETTE = {
    "name": "Shed",
    "ground": "#FFFFFF",
    "card": "#F4F4F4",
    "text": "#111111",
    "main": "#1D4ED8",
}
STATUS = {"success": "#146C2E", "warning": "#8A5A00", "error": "#A8001C", "notice": "#1F5FBF"}


def _line(text: str, mark: str = "usual") -> dict[str, Any]:
    return {"text": text, "mark": mark, "words": [], "reason": ""}


def _package() -> dict[str, Any]:
    """The shape agent 1 writes today (short numbers), as small as the book allows."""
    return {
        "format_version": 1,
        "language": "en",
        "size": "small",
        "app": {"name": _line("Tool shelf", "guess"), "apps": _line("One app.")},
        "niche": {"who": _line("Neighbours")},
        "groups": [{"id": "G01", "name": "Lending", "area": "special"}],
        "areas": [{"area": "special", "state": "in", "reason": ""}],
        "people": [{"id": "W01", "name": "Neighbour", "first_screen": "S01"}],
        "features": [
            {"id": "F01", "name": "Lend a tool", "group": "G01", "people": ["W01"]}
            | {"does": _line("One taps “Lend” on S02."), "screens": ["S02"], "remembers": ["T01"]}
        ],
        "messages": [
            {
                "id": "M01",
                "when": "The day before it is due.",
                "to": "W01",
                "text": "Tomorrow",
                "opens": "S02",
            }
        ],
        "things": [
            {
                "id": "T01",
                "name": "Tool",
                "states": [{"name": "lent", "how": "Somebody taps “Lend”."}],
            }
        ],
        "look": {"style": {"label": "Workbench", "mark": "said"}, "palette": dict(PALETTE)},
        "screens": [
            {"id": "S01", "name": "Shelf", "group": "G01", "main_place": 1}
            | {"does": [{"text": "Touch a tool", "follows": "It opens.", "to": "S02"}]},
            {"id": "S02", "name": "One tool", "comes_from": ["S01"]}
            | {"does": [{"text": "Touch “Lend”", "follows": "It is yours.", "to": "S01"}]},
        ],
    }


def _everything() -> dict[str, Any]:
    p = _package()
    p["app"].update(platform="iphone", payment="in_app")
    p["features"][0]["added"] = True
    p["look"]["palette"].update(STATUS)
    p["look"].update(effects=["soft shadow"], motion=["gentle"])
    p["screens"][0].update(
        loading="Grey rows.", empty="No tools yet.", error="Could not load.", retry="Try again"
    )
    p["screens"][0]["picture"] = {
        "subject": "a pegboard with tools",
        "mood": "calm",
        "shape": "wide",
    }
    p["messages"][0].update(channel="sms", if_refused="A dot stands on the tool.")
    return p


def _book(whole_run: Any, package: dict[str, Any], name: str) -> dict[str, Any]:
    folder: Path = whole_run(mock_inputs.export_with(package), name=name)
    return json.loads((folder / "book" / "records.json").read_text(encoding="utf-8"))


def _texts(book: dict[str, Any], record: str) -> str:
    return " | ".join(x["text"] for x in book["lines"] if x["record"] == record)


def test_each_new_field_of_the_package_changes_the_book(whole_run) -> None:
    before = _book(whole_run, _package(), "plain")
    after = _book(whole_run, _everything(), "all")

    # which phones: said, so nothing is assumed
    assert "runs on iPhone and Android" in " ".join(x["text"] for x in before["app"])
    said = " ".join(x["text"] for x in after["app"])
    assert "Built for: iPhone only" in said and "runs on iPhone and Android" not in said

    # how paying works brings the rule every such app has
    assert "EVW.pretend_payment" not in {x["id"] for x in before["everywhere"]}
    assert "EVW.pretend_payment" in {x["id"] for x in after["everywhere"]}

    # what agent 1 added itself stays marked as added
    reason = {
        b: next(x for x in book["lines"] if x["id"] == "FTR-001").get("reason", "")
        for b, book in (("b", before), ("a", after))
    }
    assert not reason["b"].startswith("added") and reason["a"].startswith(
        "added: nobody asked for it"
    )

    # the channel of a message and what happens when it is refused are the package's, not the writer's
    assert before["messages"][0]["channel"] != "text message"
    assert after["messages"][0]["channel"] == "text message"
    assert after["messages"][0]["if_refused"] == "A dot stands on the tool."

    # the four status colours of the chosen palette stand in the look that keeps it
    look = after["looks"][0]
    colours = {c["role"]: c["light"] for c in look["colours"]}
    assert {k: colours[k] for k in ("success", "warning", "error")} == {
        k: STATUS[k] for k in ("success", "warning", "error")
    }
    assert ("notice", STATUS["notice"]) in {(c["name"], c["light"]) for c in look["own_colours"]}
    assert {c["role"]: c["light"] for c in before["looks"][0]["colours"]}["success"] != STATUS[
        "success"
    ]

    # what a screen shows while it waits, its picture, and what the look may use
    for words in (
        "Grey rows.",
        "No tools yet.",
        "Could not load.",
        "Try again",
        "a pegboard with tools",
    ):
        assert words in _texts(after, "SCR-001") and words not in _texts(before, "SCR-001")
    for words in ("Effects it may use: soft shadow", "How things move: gentle"):
        assert words in _texts(after, "LOOK") and words not in _texts(before, "LOOK")
    moments = [m["happens"] for w in after["works"] if w["id"] == "SCR-001" for m in w["moments"]]
    assert "Grey rows." in moments
