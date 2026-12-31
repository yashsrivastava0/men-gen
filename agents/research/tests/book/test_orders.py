"""Step 1: the package becomes the same work list every time, with the right things first."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from support.book_run import open_run
from support.book_world import tool_shelf_export

from mde_research_agent.book.orders import areas_of, guessed_figures, main_screens, make_orders
from mde_research_agent.book.setup import read_book_input
from mde_research_agent.domain.book_run import Order
from mde_research_agent.intake.pack import Pack

PACKAGES = Path(__file__).resolve().parents[4] / "docs" / "compass" / "outputs"


def pack_of(export: dict[str, Any]) -> Pack:
    given = read_book_input(export)
    assert given is not None
    return given.pack


def orders_of(folder: Path, export: dict[str, Any] | None = None, **more: Any) -> dict[str, Order]:
    orders, _ = make_orders(open_run(folder, export=export, **more))
    return {o.id: o for o in orders}


def test_every_feature_path_screen_and_look_up_gets_an_order_and_the_whole_app_three(
    tmp_path: Path,
) -> None:
    orders = orders_of(tmp_path)
    ids = ["F01", "F02", "F03", "F04", "P01", "P02", "S01", "S02", "S03", "S04", "look", "content", "hints", "L01", "O01"]  # fmt: skip
    assert list(orders) == ids
    # an ordinary feature nobody asked for is short; a screen with its own data and actions never is
    assert (orders["F04"].depth, orders["S04"].depth) == ("short", "full")
    assert orders["F02"].must and orders["F02"].rank == 0
    assert {"S02", "S03", "F01", "F03", "P01"} <= set(orders["F02"].neighbours)
    assert orders["L01"].kind == "look_up"
    # an open point is asked about on the web too, once
    assert (orders["O01"].kind, orders["O01"].depth) == ("look_up", "short")


def test_the_stop_list_names_what_the_user_said_no_to(tmp_path: Path) -> None:
    _, stop = make_orders(open_run(tmp_path))
    assert {"Ratings of people", "Stars for neighbours", "Rental fees"} <= set(stop.refused)
    assert "Photos of damage" not in stop.refused  # wanted later
    assert stop.left_out


def test_the_main_screens_are_the_bottom_row_and_the_first_screens() -> None:
    assert main_screens(pack_of(tool_shelf_export())) == {"S01", "S02", "S03"}


@pytest.mark.parametrize(
    ("name", "main"),
    [
        ("stand-in-package-small-laundry-room.json", "S01 S02 S03 S04 S05 S06"),
        (
            "stand-in-package-medium-trek-partners.json",
            "S01 S02 S03 S05 S06 S07 S08 S09 S11 S12 S13 S17 S24",
        ),
    ],
)
def test_the_main_screens_of_the_two_real_packages(name: str, main: str) -> None:
    export = json.loads((PACKAGES / name).read_text(encoding="utf-8"))
    assert sorted(main_screens(pack_of(export))) == main.split()


def test_a_plain_page_in_the_bottom_row_is_main_but_stays_short(tmp_path: Path) -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["screens"][3] |= {"main_place": 3, "name": "About"}
    about = orders_of(tmp_path, export)["S04"]
    assert about.main and about.depth == "short" and about.rank == 4


def test_what_the_user_asked_for_is_never_short(tmp_path: Path) -> None:
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    pack["features"][3]["mark"] = "said"
    pack["screens"][3]["name"] = "About"
    orders = orders_of(tmp_path, export)
    assert (orders["F04"].depth, orders["S04"].depth) == ("full", "full")


def test_a_screen_that_shows_and_does_nothing_is_short(tmp_path: Path) -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["screens"][3] |= {"shows": [], "does": []}
    assert orders_of(tmp_path, export)["S04"].depth == "short"


def test_the_first_path_and_the_first_screen_of_each_kind_of_people_come_first(
    tmp_path: Path,
) -> None:
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    pack["people"][1]["first_screen"] = "S04"
    pack["paths"][1]["people"] = ["W02"]
    orders = orders_of(tmp_path, export)
    assert orders["P01"].rank == 0 and orders["P02"].rank == 0
    assert orders["S04"].main


def test_a_guessed_figure_stands_at_the_order_it_belongs_to_and_only_once() -> None:
    pack = pack_of(tool_shelf_export())
    guesses = guessed_figures(pack)
    said = [g.text for rows in guesses.values() for g in rows]
    assert len(said) == len(set(said)) > 0
    assert all(any(c.isdigit() for c in text) for text in said)
    assert guesses["F02"], "the rules of a feature stand at the feature"


def test_a_guess_that_belongs_to_nothing_goes_to_the_content() -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["assumed"] = [
        {"id": "A09", "text": "About 25 entries.", "figure": True, "about": ["T77"], "mark": "guess"}
    ]  # fmt: skip
    assert "About 25 entries." in [g.text for g in guessed_figures(pack_of(export))["content"]]


def test_the_same_package_gives_the_same_stamps_and_a_change_marks_only_what_it_touches(
    tmp_path: Path,
) -> None:
    first = orders_of(tmp_path / "a")
    assert {k: o.stamp for k, o in first.items()} == {
        k: o.stamp for k, o in orders_of(tmp_path / "b").items()
    }
    export = tool_shelf_export()
    export["brief"]["package"]["features"][3]["sentence"]["text"] = "The phone rings twice."
    now = orders_of(tmp_path / "c", export)
    changed = {k for k in first if first[k].stamp != now[k].stamp}
    assert "F04" in changed and "hints" in changed
    assert not {"F01", "F02", "F03", "P01", "S01", "S02", "content", "look", "L01"} & changed


def test_the_name_of_the_app_changes_no_stamp(tmp_path: Path) -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["app"]["name"]["text"] = "Another Name"
    a, b = orders_of(tmp_path / "a"), orders_of(tmp_path / "b", export)
    assert {k: o.stamp for k, o in a.items()} == {k: o.stamp for k, o in b.items()}


def test_a_stamp_names_the_languages_and_where_it_counts_the_place(tmp_path: Path) -> None:
    def stamps(folder: str, place: str, languages: str) -> dict[str, str]:
        export = tool_shelf_export()
        app = export["brief"]["package"]["app"]
        app["place"] = {"text": place, "mark": "said"}
        app["languages"] = {"text": languages, "mark": "said"}
        return {k: o.stamp for k, o in orders_of(tmp_path / folder, export).items()}

    first = stamps("a", "Norway, a street in Oslo.", "Greek and English.")
    assert stamps("b", "A street in Oslo, Norway.", "Greek first, then English.") == first
    moved = stamps("c", "Greece, a street in Athens.", "Greek and English.")
    assert {k for k in first if first[k] != moved[k]} == {"content", "L01"}
    # the first language leads, and one that our list does not know is a language too
    for folder, languages in (("d", "English and Greek."), ("e", "Greek, English and Norwegian.")):
        other = stamps(folder, "Norway, a street in Oslo.", languages)
        assert not [k for k in first if first[k] == other[k]]


def test_a_package_without_look_paths_and_look_ups(tmp_path: Path) -> None:
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    for name in ("look", "paths", "look_ups", "open_points"):
        pack.pop(name, None)
    orders = orders_of(tmp_path, export)
    assert not [o for o in orders.values() if o.kind in ("path", "look_up")]
    assert {"look", "content", "hints", "F01", "S01"} <= set(orders)


def test_a_package_with_one_feature_and_nothing_else(tmp_path: Path) -> None:
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    pack["features"] = pack["features"][:1]
    for name in ("screens", "paths", "look_ups", "open_points", "people", "rules", "things"):
        pack[name] = []
    assert list(orders_of(tmp_path, export)) == ["F01", "look", "content", "hints"]


def test_a_pilot_works_on_the_named_orders_only(tmp_path: Path) -> None:
    assert list(orders_of(tmp_path, only=("F02", "S02"))) == ["F02", "S02"]


def test_everything_is_one_area_today(tmp_path: Path) -> None:
    orders = list(orders_of(tmp_path).values())
    assert areas_of(orders) == [orders]


def test_a_note_nobody_could_clear_is_asked_about_once(tmp_path: Path) -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["reading"] = {
        "left": [{"code": "x", "text": "Two lines differ on the loan days.", "ids": ["F01"]}]
    }
    note = orders_of(tmp_path, export)["note01"]
    assert (note.kind, note.depth, note.neighbours) == ("look_up", "short", ["F01"])
