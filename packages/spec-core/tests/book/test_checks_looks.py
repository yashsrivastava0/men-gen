"""Checks 11, 12 and 13: each finds its fault and stays quiet when there is none, also on the example of the order."""

from __future__ import annotations

from pathlib import Path

import pytest

from mde_spec_core.book import Book, loads
from mde_spec_core.book.checking import CheckInput, Finding
from mde_spec_core.book.checks_looks import CHECKS, differs_in
from mde_spec_core.book.distance import fingerprints
from mde_spec_core.book.look_colours import grow
from mde_spec_core.book.look_tables import folds
from mde_spec_core.book.looks import TEXT_ROLES, FontPair, FontUse, Look
from mde_spec_core.book.screens import Layout, Placed, ScreenLooks, Zone

EXAMPLE = Path(__file__).parents[1] / "fixtures" / "book" / "appendix-a.json"


def run(number: int, book: Book, memory: list[dict[str, object]] | None = None) -> list[Finding]:
    return CHECKS[number](CheckInput(book=book, memory=tuple(memory or [])))


def fonts(family: str, note: str = "", weight: int = 400) -> list[FontPair]:
    return [
        FontPair(
            name="a",
            uses=[
                FontUse(role=r, family=family, points=17, weight=weight, note=note)
                for r in TEXT_ROLES
            ],  # fmt: skip
        )
    ]


SKY = {"ground": "#F4F7FA", "text": "#17212B", "main": "#1D4E89", "second": "#7A5C1E"}
NIGHT = {"ground": "#15201B", "text": "#E8EFE9", "main": "#F2C14E", "second": "#8FB8A6"}
CLAY = {"ground": "#F3E7DC", "text": "#2A1A12", "main": "#8E2436", "second": "#39594D"}


def three() -> Book:
    book = Book()
    book.meta.languages = ["en"]
    book.looks = [
        Look(
            number=1,
            name="Boards",
            idea="A shelf from the front, one board for each floor",
            colours=grow(SKY),
            other_colours=grow(CLAY),
            other_name="Clay",
            fonts=fonts("Karla"),
            corner_points=4,
        ),  # fmt: skip
        Look(
            number=2,
            name="Night",
            idea="The stairwell lamp shows what is new since yesterday",
            colours=grow(NIGHT),
            other_colours=grow(SKY),
            other_name="Day",
            fonts=fonts("Anton"),
            corner_points=18,
        ),  # fmt: skip
        Look(
            number=3,
            name="Note",
            idea="Handwritten slips pinned beside the door",
            colours=grow(CLAY),
            other_colours=grow(NIGHT),
            other_name="Evening",
            fonts=fonts("Lora"),
            corner_points=0,
        ),  # fmt: skip
    ]
    return book


# ----------------------------------------------------------------------------------------------------------- 11 layouts
def placed(name: str, place: str, width: int = 90, role: str = "", height: int = 0) -> Placed:
    return Placed(component=name, place=place, width_percent=width, colour_role=role, height_points=height)  # fmt: skip


def layout(name: str, action_top: bool = False, **k: str) -> Layout:
    action = Zone(name="action", from_percent=0 if action_top else 88, to_percent=12 if action_top else 100, stays=True, parts=[placed("TakeButton", "", role="main", height=56)])  # fmt: skip
    things = Zone(name="things", from_percent=12 if action_top else 0, to_percent=100 if action_top else 88, parts=[placed("ItemRow", k.pop("place", "one below the other"))])  # fmt: skip
    base = {"leads": "the things", "grouping": "one list by floor", "action_place": "below, always there", "open_or_folded": "everything open"}  # fmt: skip
    return Layout(id=f"SCR-001.layout.{name}", name=name, idea="x", zones=[things, action], **{**base, **k})  # type: ignore[arg-type]  # fmt: skip


def with_layouts(*layouts: Layout) -> Book:
    book = Book()
    book.screen_looks = [ScreenLooks(id="SCR-001", layouts=list(layouts))]
    return book


def test_layouts_that_only_differ_in_one_way_are_found() -> None:
    a, b = layout("A"), layout("B", leads="who put it there", place="left half")
    found = run(11, with_layouts(a, b))
    assert [f.where for f in found] == ["SCR-001.layout.B"]
    assert found[0].order == "screen_layouts:SCR-001"
    assert "how it is grouped" in found[0].fix


def test_other_words_for_the_same_picture_are_no_difference() -> None:
    a = layout("A")
    b = layout("B", leads="a warm welcome", grouping="cards", open_or_folded="nothing folded")
    assert differs_in(a, b) == []
    assert "same picture" in run(11, with_layouts(a, b))[0].what


def test_layouts_that_differ_in_two_ways_are_fine() -> None:
    b = layout("B", action_top=True, leads="who put it there", grouping="two columns of pictures", place="two columns")  # fmt: skip
    assert run(11, with_layouts(layout("A"), b)) == []


# -------------------------------------------------------------------------------------------- 12 contrast and typefaces
def test_complete_looks_are_quiet() -> None:
    assert run(12, three()) == []
    assert run(13, three()) == []


def test_weak_contrast_is_found_with_the_number() -> None:
    book = three()
    for c in book.looks[0].colours:
        if c.role == "text":
            c.light = "#C9D2DB"
    found = [f for f in run(12, book) if f.severity == "hole"]
    assert found and all(f.where == "LOOK-1" and f.order == "look:LOOK-1" for f in found)
    assert "to 1 in light" in found[0].what


def test_the_second_set_of_colours_is_measured_too() -> None:
    book = three()
    for c in book.looks[1].other_colours:
        if c.role == "text_on_main":
            c.dark = c.light = "#1D4E89"
    assert any("Day" in f.what for f in run(12, book))


@pytest.mark.parametrize(
    ("family", "weight", "note", "language", "says"),
    [
        ("Invented Sans", 400, "", "en", "not in the list"),
        ("Anton", 700, "", "en", "no weight 700"),
        ("Fraunces", 400, "", "ka", "cannot write Georgian"),
        ("Fraunces", 400, "Georgian in Noto Sans Georgian", "ka", ""),
        ("Fraunces", 400, "Georgian in Karla", "ka", "cannot write Georgian"),
        ("system", 400, "", "ka", ""),
    ],
)
def test_typefaces(family: str, weight: int, note: str, language: str, says: str) -> None:
    book = three()
    book.meta.languages = [language]
    for x in book.looks:
        x.fonts = fonts(family, note, weight)
    found = [f.what for f in run(12, book)]
    assert (not found) if not says else all(says in w for w in found) and found


def test_a_missing_role_is_a_hole_only_where_a_layout_uses_it() -> None:
    book = three()
    book.looks[2].colours = [c for c in book.looks[2].colours if c.role != "warning"]
    assert [f.severity for f in run(12, book)] == ["note"]
    book.screen_looks = [ScreenLooks(id="SCR-001", layouts=[Layout(id="SCR-001.layout.A", name="A", idea="x", zones=[Zone(name="z", from_percent=0, to_percent=100, parts=[placed("Notice", "", role="warning")])])])]  # fmt: skip
    assert [f.severity for f in run(12, book)] == ["hole"]


# --------------------------------------------------------------------------------------------------- 13 looks far apart
def test_two_looks_that_are_nearly_one_are_found() -> None:
    book = three()
    twin = book.looks[0].model_copy(deep=True)
    twin.number, twin.name = 2, "Something else"
    book.looks[1] = twin
    found = run(13, book)
    assert [f.where for f in found] == ["LOOK-2"]
    assert "LOOK-1" in found[0].what and "colours" in found[0].what


def test_a_look_given_out_before_is_found_in_the_memory() -> None:
    book = three()
    old = fingerprints(book)[3]
    found = run(13, book, [old])
    assert [(f.where, f.order) for f in found] == [("LOOK-3", "look:LOOK-3")]
    assert run(13, book, [{"corners": 40, "idea": "A clock on a tower"}]) == []


# ------------------------------------------------------------------------------------------------ the example of the order
def test_the_example_of_the_order_has_no_holes() -> None:
    book = loads(EXAMPLE.read_text(encoding="utf-8"))
    holes = [f for n in CHECKS for f in run(n, book) if f.severity == "hole"]
    assert holes == []
    a, b, c = book.screen_looks[0].layouts
    actions = {x.id for w in book.works for x in w.actions}
    assert all(len(differs_in(x, y, actions)) >= 2 for x, y in ((a, b), (a, c), (b, c)))


def test_a_list_that_stays_shut_is_not_the_one_in_which_everything_is_open() -> None:
    """Every word of the short phrase stood somewhere in the long one ("opens One bread"), so the check called a shut list
    and an open one the same, and a layout written anew was flagged as a copy."""
    one, two = layout("One row, one bread"), layout("Laid on the paper")
    one.zones = two.zones = []
    for x in (one, two):
        x.leads, x.grouping, x.action_place = "the breads", "by bread", "at the foot"
    one.open_or_folded = "Everything is open in the row; name or picture opens One bread."
    two.open_or_folded = (
        "The list stays closed: no number, no Minus. A name or picture opens One bread in a row."
    )
    assert differs_in(one, two) == ["open_or_folded"]
    for said in ("Nothing is folded.", "Never closed.", "Everything open, nothing hidden."):
        assert not folds(said)
        two.open_or_folded = f"{one.open_or_folded} {said}"
        assert differs_in(one, two) == []
    assert folds("Closed at first; a touch opens it.")
