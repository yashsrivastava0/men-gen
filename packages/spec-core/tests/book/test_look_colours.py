"""Colours by code: they can be read in light and dark, and what the person named stays what it is."""

from __future__ import annotations

import pytest

from mde_spec_core.book.look_colours import (
    colour_distance,
    contrast,
    fill_only,
    grow,
    is_dark,
    tidy,
    weak_pairs,
)
from mde_spec_core.book.looks import COLOUR_ROLES, ColourUse

SETS = {
    "light": {"ground": "#F7F4EE", "text": "#23201A", "main": "#2F5D8A", "second": "#A9552F"},
    "dark": {"ground": "#1C1412", "text": "#F1E6DC", "main": "#8E2436"},
    "loud": {"ground": "#FFFFFF", "text": "#111111", "main": "#FFC800", "second": "#0B5FFF"},
    "pale": {"ground": "#FFFFFF", "text": "#1C2733", "main": "#1D4E89", "second": "#E9F1F7"},
    "grey": {"ground": "#808080", "text": "#7F7F7F", "main": "#818181"},
    "only one": {"main": "#C2410C"},
    "nothing": {},
}


@pytest.mark.parametrize("name", SETS)
def test_every_pair_can_be_read(name: str) -> None:
    colours = grow(SETS[name])
    assert [c.role for c in colours] == list(COLOUR_ROLES)
    assert weak_pairs(colours) == []
    by = {c.role: c for c in colours}
    assert is_dark(by["ground"].dark)
    assert all(tidy(c.light) == c.light and tidy(c.dark) == c.dark for c in colours)


@pytest.mark.parametrize("name", ["dark", "loud", "pale"])
def test_a_named_colour_stays_exact_in_light(name: str) -> None:
    given = SETS[name]
    named = [r for r in ("main", "second") if r in given]
    colours = grow(given, keep=named, said=named)
    by = {c.role: c for c in colours}
    assert all(by[r].light == given[r] and by[r].said for r in named)
    assert weak_pairs(colours) == []


def test_a_named_colour_that_cannot_be_read_is_used_as_a_filled_area_and_says_why() -> None:
    by = {c.role: c for c in grow(SETS["loud"], keep=["main"], said=["main"])}
    assert fill_only(by["main"])
    assert "text" in by["main"].used_for
    assert any(ch.isdigit() for ch in by["main"].used_for)  # the measured contrast
    assert contrast(by["text_on_main"].light, "#FFC800") >= 4.5
    assert not fill_only({c.role: c for c in grow(SETS["light"], keep=["main"])}["main"])


def test_a_dark_colour_the_person_named_is_no_bright_one_at_night() -> None:
    """ "The button dark green, like my shop door" became a light green by night."""
    given = {"ground": "#FAF5EC", "text": "#2B2018", "main": "#134925", "second": "#874619"}
    named = grow(given, keep=list(given), said=["main"])
    free = {c.role: c for c in grow(given, keep=list(given))}
    by = {c.role: c for c in named}
    assert weak_pairs(named) == []
    assert by["text_on_main"].dark == "#FFFFFF"  # still dark enough to carry white letters
    assert contrast(by["main"].dark, "#000000") < contrast(free["main"].dark, "#000000")


def test_a_colour_nobody_named_moves_in_lightness_only() -> None:
    by = {c.role: c for c in grow(SETS["loud"])}
    assert by["main"].light != "#FFC800"
    assert contrast(by["main"].light, by["ground"].light) >= 3


def test_weak_pairs_find_what_cannot_be_read() -> None:
    colours = grow(SETS["light"])
    bad = [
        c.model_copy(update={"light": "#EEEAE2"}) if c.role == "quiet_text" else c for c in colours
    ]
    found = weak_pairs(bad)
    assert {(w.role, w.side) for w in found} == {("quiet_text", "light")}
    assert weak_pairs([ColourUse(role="ground", light="white", dark="#000000"), *colours[1:]])


def test_distance_of_colours_follows_the_eye() -> None:
    assert colour_distance("#FFFFFF", "#FFFFFF") == 0
    near, far = colour_distance("#2F5D8A", "#305E8C"), colour_distance("#2F5D8A", "#A9552F")
    assert near < 2 < 30 < far


@pytest.mark.parametrize("word", ["blue", "", "#12", "#GGGGGG", "url(x)"])
def test_what_is_no_colour_is_no_colour(word: str) -> None:
    assert tidy(word) == ""
    assert weak_pairs(grow({"ground": word, "main": word})) == []


def test_the_same_colours_give_the_same_answer() -> None:
    assert grow(SETS["dark"]) == grow(dict(reversed(list(SETS["dark"].items()))))


def test_a_button_of_its_own_can_be_read_day_and_night_and_is_only_there_when_asked_for() -> None:
    from mde_spec_core.book.look_colours import contrast, grow, weak_pairs

    given = {"ground": "#FFFFFF", "text": "#141414", "main": "#FFC800", "second": "#0B5FFF"}
    assert not {"button", "text_on_button"} & {c.role for c in grow(given)}
    look = grow({**given, "button": "#9CC4FF"}, keep=["main"])
    by = {c.role: c for c in look}
    assert contrast(by["button"].light, by["ground"].light) >= 3
    assert contrast(by["button"].dark, by["ground"].dark) >= 3
    assert contrast(by["text_on_button"].light, by["button"].light) >= 4.5
    assert contrast(by["text_on_button"].dark, by["button"].dark) >= 4.5
    assert not [w for w in weak_pairs(look) if "button" in (w.role, w.on)]


def test_a_colour_only_this_look_has_gets_a_night_and_letters() -> None:
    from mde_spec_core.book.look_colours import contrast, grow, is_dark, own_colour

    day = grow({"ground": "#FFFFFF", "text": "#141414", "main": "#0B5FFF"})
    wall = own_colour("the family with the blue door", "#CFE3EE", "the ground of its pieces", day)
    assert wall and wall.light == "#CFE3EE" and is_dark(wall.dark)
    assert contrast(wall.letters_light, wall.light) >= 4.5
    assert contrast(wall.letters_dark, wall.dark) >= 4.5
    assert own_colour("", "#CFE3EE", "", day) is None and own_colour("x", "blue", "", day) is None
    always_dark = grow({"ground": "#101010", "text": "#F0F0F0", "main": "#0B5FFF"})
    lamp = own_colour("lamp", "#F2B45A", "", always_dark)
    assert lamp and lamp.dark == lamp.light
