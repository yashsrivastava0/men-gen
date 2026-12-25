"""The reader of the research book on a small hand-made book: tolerant, the sheet whole, the ideas unchanged."""

import copy

from mde_compass_intake import ideas_for, is_book, sheet_for, sheet_numbers
from mde_compass_intake.book_reader import SHEET_CHARS


def line(
    text: str, mark: str = "found", rests: tuple[str, ...] = ("K001",), **more: object
) -> dict:
    return {"text": text, "mark": mark, "rests_on": list(rests), **more}


LAYOUT = {
    "id": "Y01",
    "helps": ["S01"],
    "zones": [{"name": "Top", "from_pct": 0, "to_pct": 9}],
    "mark": "seen",
}
BOOK = {
    "schema": "research.book.v1",
    "features": [
        {
            "id": "F01",
            "name": "Find a thing",
            "neighbours": ["S01", "F99"],
            "in_short": line("A list."),
            "steps": [line("Open it.", "usual", ())],
        }
    ],
    "screens": [
        {
            "id": "S01",
            "name": "Things",
            "neighbours": ["F01"],
            "layout_refs": ["Y01"],
            "first_question": line("Is it there?"),
            "components": [line("A row.", part="A thing", option="Row")],
            "our_layouts": [line("One list.", "advice", ("Y01",), name="Plain", zones=[])],
            "a_new_field": "kept",
        }
    ],
    "layouts": [LAYOUT, {"id": "Y02", "helps": ["S02"]}],
    "look": {"all_do": [line("One colour.")], "directions": [{"id": "D01", "name": "Calm"}]},
    "content": [{"id": "J01", "thing": "T01", "neighbours": ["S01"]}],
    "build_hints": [{"id": "H01", "helps": ["F01"]}],
    "finds": [{"id": "K001", "fact": "Rows.", "quote": "Every row.", "source": "Q001"}],
    "sources": [{"id": "Q001", "url": "https://a.example", "read_on": "2026-12-24"}],
}


def test_only_a_book_is_a_book() -> None:
    assert is_book(BOOK)
    assert not is_book({"schema": "research.v5"}) and not is_book(None) and not is_book([])


def test_a_sheet_comes_with_its_finds_and_neighbours() -> None:
    sheet = sheet_for(BOOK, "F01")
    assert sheet is not None and sheet.kind == "feature"
    assert [f.id for f in sheet.finds] == ["K001"]
    assert sheet.neighbours == ["S01 Things (screen): Is it there?"]  # F99 has no sheet
    assert "Open it. [Usual]" in sheet.text
    assert 'K001: Rows. Quote: "Every row." (https://a.example, 2026-12-24)' in sheet.text
    screen = sheet_for(BOOK, "S01")
    assert screen is not None and "a new field: kept" in screen.text
    assert sheet_for(BOOK, "Q001") is None and sheet_for(BOOK, "F02") is None
    assert sheet_numbers(BOOK) == ["F01", "S01", "J01", "H01"]


def test_a_long_book_cuts_finds_never_the_sheet() -> None:
    book = copy.deepcopy(BOOK)
    book["finds"] = [
        {"id": f"K{n:03d}", "fact": "x" * 900, "quote": "y", "source": "Q001"} for n in range(1, 41)
    ]
    book["features"][0]["steps"] = [line("Last step.", rests=tuple(f["id"] for f in book["finds"]))]
    sheet = sheet_for(book, "F01")
    assert sheet is not None and sheet.left_out > 0 and "Last step." in sheet.text
    assert len(sheet.text) < SHEET_CHARS + 100
    assert f"({sheet.left_out} more finds are in the book)" in sheet.text


def test_ideas_are_handed_on_unchanged() -> None:
    before = copy.deepcopy(BOOK)
    ideas = ideas_for(BOOK, ["S01", "F01"])
    assert ideas.layouts == [LAYOUT]
    assert ideas.components == BOOK["screens"][0]["components"]
    assert ideas.our_layouts == BOOK["screens"][0]["our_layouts"]
    assert ideas.look == BOOK["look"]
    assert [c["id"] for c in ideas.content] == ["J01"] and [h["id"] for h in ideas.build_hints] == [
        "H01"
    ]
    assert "A thing, Row: A row." in ideas.text and "from pct: 0" in ideas.text
    ideas.layouts[0]["zones"].clear()
    assert before == BOOK  # a caller's change never reaches the book


def test_a_broken_book_never_raises() -> None:
    book = {"schema": "research.book.v1", "features": "no", "finds": [None], "look": 3}
    assert sheet_for(book, "F01") is None
    assert ideas_for(book, ["F01"]).layouts == []


def test_what_is_open_stands_at_the_end_of_a_sheet() -> None:
    """The reader builds from the answers; a list of questions first would hide that most of the sheet is settled."""
    book = {
        "schema": "research.book.v1",
        "screens": [
            {
                "id": "S01",
                "name": "Tools",
                "open_points": [{"question": "Who opens the shed?", "who": "user"}],
                "first_question": {"text": "What is free now?", "mark": "package"},
            }
        ],
    }
    sheet = sheet_for(book, "S01")
    assert sheet is not None
    assert sheet.text.index("What is free now?") < sheet.text.index("Who opens the shed?")
