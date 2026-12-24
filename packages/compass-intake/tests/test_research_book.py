"""The reader of a research book: one sheet with its finds and neighbours, the ideas word for word, a thin view for
``read_research``, and nothing changed for a ``research.v5`` file."""

from __future__ import annotations

import copy
import hashlib
import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import ideas_for, is_book, read_research, sheet_for, short_line

ROOT = Path(__file__).resolve().parents[3]
EXAMPLE = ROOT / "agents" / "research" / "tests" / "fixtures" / "book" / "example-book.json"
OLD = ROOT / "docs" / "research-agent" / "outputs" / "claude-2026-11-13"


@pytest.fixture(scope="module")
def book() -> dict[str, Any]:
    return json.loads(EXAMPLE.read_text(encoding="utf-8"))


def test_only_a_book_is_a_book(book: dict[str, Any]) -> None:
    assert is_book(book)
    assert not is_book({"schema": "research.v5"}) and not is_book([book]) and not is_book(None)


def test_a_screen_sheet_comes_with_layouts_neighbours_and_finds(book: dict[str, Any]) -> None:
    text = sheet_for(book, "S02")
    assert text.startswith("SHEET S02 One tool (screen, main screen)")
    assert "LAYOUT Y01 Shedshare, One tool, seen, 2026-12-01" in text
    assert "- Header 0 to 9%, fixed" in text and "width: 11%" in text
    assert "OUR LAYOUT Photo above, day below" in text
    assert "- F02 Borrow a tool: One chooses the day of return first" in text
    finds = text.split("\nfinds:\n")[1]
    assert "K01: " in finds and "Quote: " in finds
    assert "(Shedshare https://help.shedshare.example/borrow-a-tool, read 2026-12-01)" in finds
    assert "Bring one back first. Way out" not in text  # the printed book's form is not copied
    assert 3000 < len(text) < 6 * 3000


def test_every_sheet_names_only_finds_it_lists(book: dict[str, Any]) -> None:
    import re

    for part in ("features", "journeys", "screens", "look_ups"):
        for sheet in book[part]:
            text = sheet_for(book, sheet["number"])
            body, _, finds = text.partition("\nfinds:\n")
            assert set(re.findall(r"\bK\d+\b", body)) <= set(re.findall(r"^- (K\d+):", finds, re.M))
    assert "Z01 What do tool libraries do" in sheet_for(book, "P02")


def test_a_number_the_book_has_not_is_empty(book: dict[str, Any]) -> None:
    assert sheet_for(book, "S99") == "" and short_line(book, "S99") == ""


def test_an_older_id_finds_the_sheet_when_the_book_says_which(book: dict[str, Any]) -> None:
    other = copy.deepcopy(book)
    other["refs"] = {"SCR-002": "S02"}
    other["features"][0]["ref"] = "FTR-001"
    assert sheet_for(other, "SCR-002").startswith("SHEET S02")
    assert sheet_for(other, "FTR-001").startswith("SHEET F01")


@pytest.mark.parametrize("broken", [None, 3, "x", [], {}, [1, {}], {"number": 1}])
def test_a_broken_part_is_left_out(book: dict[str, Any], broken: Any) -> None:
    for key in ("screens", "layouts", "finds", "sources", "look", "content", "hints", "not_found"):
        other = copy.deepcopy(book)
        other[key] = broken
        sheet_for(other, "S02")
        ideas_for(other, ["S02"])
        read_research(other)


def test_ideas_are_the_records_as_they_stand(book: dict[str, Any]) -> None:
    ideas = ideas_for(book, ["S02", "S01"])
    ids = [y["id"] for y in ideas["layouts"]["references"]]
    assert ids == ["Y01", "Y02", "Y04"]
    screens = {s["number"]: s for s in book["screens"]}
    assert ideas["layouts"]["proposals"]["S02"] == screens["S02"]["layouts"]
    assert ideas["components"]["S01"] == screens["S01"]["components"]
    assert ideas["look"] == book["look"]
    assert [j["id"] for j in ideas["content"]] == ["J01"]
    assert ideas["hints"] == []
    assert [h["id"] for h in ideas_for(book, ["F03"])["hints"]] == ["H01"]
    ideas["look"]["frame"] = "changed"
    assert book["look"]["frame"] != "changed"


def test_read_research_keeps_the_book(book: dict[str, Any]) -> None:
    view = read_research(book)
    assert view.schema_name == "research.book.v1" and not view.thin and view.usable()
    assert view.book == book and view.items == ()
    partial = read_research({**book, "status": "partial"})
    assert partial.thin and partial.book is not None
    assert read_research({"schema": "research.book.v1", "status": "complete"}).thin


OLD_HASHES = {  # of the dump of the view, taken before the book came
    "big-freight-fleet-india": "3efade6f4bc642f7",
    "medium-produce-marketplace-nashik": "b7fa93c106bf8532",
    "small-bike-repair-porto": "3f50451dfdfbad27",
}


@pytest.mark.parametrize("name", sorted(OLD_HASHES))
def test_an_old_file_reads_to_the_same_bytes(name: str) -> None:
    path = OLD / name / "research.json"
    if not path.is_file():
        pytest.skip("the recorded research output is not in this checkout")
    view = read_research(json.loads(path.read_text(encoding="utf-8")))
    dump = view.model_dump_json()
    assert hashlib.sha256(dump.encode()).hexdigest()[:16] == OLD_HASHES[name]
    assert view.book is None and '"book"' not in dump
