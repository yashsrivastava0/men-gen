"""Research reads everything Compass writes. The same check against Compass's own record shapes, so a field is noticed the
day it is declared, stands in ``tests/contract/test_research_reads_compass.py``."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from support.book_world import tool_shelf_export
from support.package_reads import unread_keys

from mde_research_agent.book.writing import said_elsewhere
from mde_research_agent.intake import pack as pack_module
from mde_research_agent.intake.pack import read_pack
from mde_research_agent.intake.pack_cards import app_card, card, look_card

REPO = Path(__file__).resolve().parents[4]
SAMPLES = sorted((REPO / "docs/compass/outputs").glob("*package*.json"))


def _brief(path: Path) -> dict[str, Any]:
    return dict(json.loads(path.read_text(encoding="utf-8"))["brief"])


@pytest.fixture
def patch(monkeypatch: pytest.MonkeyPatch) -> Any:
    return lambda name, value: monkeypatch.setattr(pack_module, name, value)


def test_there_are_samples() -> None:
    assert len(SAMPLES) >= 2


@pytest.mark.parametrize("path", SAMPLES, ids=lambda p: p.stem)
def test_every_key_of_a_sample_package_is_read(path: Path, patch: Any) -> None:
    assert unread_keys(_brief(path), patch) == []


@pytest.mark.parametrize(
    "planted",
    [
        ("platform",),
        ("app", "payment"),
        ("features", 0, "added_by_us"),
        ("messages", 0, "channel"),
        ("look", "effects"),
    ],
    ids=lambda p: ".".join(str(x) for x in p),
)
def test_a_new_key_that_nothing_reads_is_noticed(planted: tuple[Any, ...], patch: Any) -> None:
    brief = _brief(SAMPLES[-1])
    node = brief["package"]
    for step in planted[:-1]:
        node = node[step]
    node[planted[-1]] = {"text": "new", "mark": "said"}
    found = unread_keys(brief, patch)
    assert any(path.split(".")[-1] == planted[-1] for path in found), found


def test_what_used_to_be_dropped_now_stands_on_the_cards() -> None:
    brief = tool_shelf_export()["brief"]
    p = brief["package"]
    p["areas"] = [{"area": "money", "state": "not_needed", "reason": "Nothing is paid."}]
    p["services"] = [
        {"id": "V01", "name": "Maps", "used_for": "the way", "features": ["F01"],
         "in_preview": "A still picture of a map stands in."}
    ]  # fmt: skip
    p["messages"][0]["switch"] = "Loan reminders"
    p["features"][0]["not_applicable"] = ["other_side"]
    p["niche"] = {"consequences": [{"text": "No sign-up.", "reason": "Neighbours know each other"}]}
    p["look"]["sketch"] = {
        "title": "What is free", "layout": "cards", "main_action": "Borrow",
        "items": [{"title": "Drill", "line": "Shed 2", "badge": "Free"}],
    }  # fmt: skip
    p["reading"] = {
        "left": [
            {"code": "x", "text": "Two lines differ on the loan days.", "ids": ["F01"]},
            {"code": "y", "text": "Nobody said who locks the shed.", "ids": []},
        ]
    }
    pack = read_pack(brief)
    assert pack is not None
    app, feature, look = app_card(pack, offline=True), card(pack, "F01"), look_card(pack)
    assert "money: Nothing is paid." in app
    assert "No sign-up. (our guess) (why: Neighbours know each other)" in app
    assert "Nobody said who locks the shed." in app
    assert "A still picture of a map stands in." in feature
    assert "Does not exist for this feature: other side" in feature
    assert "Note to clear: Two lines differ on the loan days." in feature
    assert "Loan reminders" in "\n".join(card(pack, n) for n in pack.index())
    for part in ("What is free", "drawn as cards", "Drill (Shed 2, Free)", "Borrow"):
        assert part in look


def test_an_answer_of_the_user_stands_as_their_word() -> None:
    brief = tool_shelf_export()["brief"]
    brief["package"]["please_check"] = [
        {"id": "C01", "question": "How long is a loan?", "about": ["F01"], "proposal": "a",
         "answer": "b", "answers": [{"id": "a", "text": "Three days"}, {"id": "b", "text": "A week"}]}
    ]  # fmt: skip
    pack = read_pack(brief)
    assert pack is not None
    assert "the user answered “How long is a loan?”: A week" in card(pack, "F01")


def test_a_sheet_is_told_what_other_records_say_about_it() -> None:
    brief = tool_shelf_export()["brief"]
    brief["package"]["please_check"] = []
    brief["package"]["features"][1]["what_if"] = [
        {
            "text": "On the screen S01 the other homes see only that the tool is out, never who has it.",
            "mark": "usual",
        }
    ]
    pack = read_pack(brief)
    assert pack is not None and "never who has it" not in card(pack, "S01")
    assert any("never who has it" in line for line in said_elsewhere(pack, "S01"))
