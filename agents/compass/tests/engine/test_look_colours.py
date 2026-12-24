"""Colour maths of the look batch: contrast against known values, repair that keeps the hue, "very different"."""

from __future__ import annotations

import colorsys

import pytest

from mde_compass.catalog.look import look_data
from mde_compass.engine import look_colours as c

GOOD = dict(look_data().palettes[0].roles)


def _hue(colour: str) -> float:
    r, g, b = (int(colour[i : i + 2], 16) / 255 for i in (1, 3, 5))
    return colorsys.rgb_to_hls(r, g, b)[0]


def test_contrast_matches_the_wcag_values() -> None:
    assert c.contrast("#000000", "#FFFFFF") == pytest.approx(21.0)
    assert c.contrast("#FFFFFF", "#FFFFFF") == pytest.approx(1.0)
    assert c.contrast("#777777", "#FFFFFF") == pytest.approx(4.48, abs=0.01)
    assert c.contrast("#FF0000", "#FFFFFF") == pytest.approx(4.0, abs=0.01)


def test_hex_is_read_or_refused() -> None:
    assert c.parse_hex("abc") == "#AABBCC"
    assert c.parse_hex(" #1f6b3a ") == "#1F6B3A"
    for bad in ("", None, "green", "#12345", "#GGGGGG"):
        assert c.parse_hex(bad) is None


@pytest.mark.parametrize("palette", look_data().palettes, ids=lambda p: p.id)
def test_every_catalog_palette_passes_as_it_stands(palette) -> None:
    assert c.problems(palette.roles) == []
    assert c.repair(palette.roles) == palette.roles


def test_the_first_eight_catalog_palettes_give_four_very_different_and_four_more() -> None:
    chosen: list[dict[str, str]] = []
    for palette in look_data().palettes:
        roles = palette.roles
        if all(
            c.very_different(roles["main"], roles["ground"], o["main"], o["ground"]) for o in chosen
        ):
            chosen.append(roles)
    assert len(chosen) >= 8


def test_unreadable_text_is_repaired_and_keeps_its_hue() -> None:
    weak = {**GOOD, "quiet_text": "#9FD8A8", "text_on_main": "#3F8B5A"}
    assert c.problems(weak)
    fixed = c.repair(weak)
    assert fixed is not None and c.problems(fixed) == []
    assert _hue(fixed["quiet_text"]) == pytest.approx(_hue(weak["quiet_text"]), abs=0.02)
    assert fixed["main"] == GOOD["main"]  # only what failed was moved


def test_a_main_colour_that_vanishes_into_the_ground_is_moved_not_replaced() -> None:
    fixed = c.repair({**GOOD, "main": "#EDF5E6"})
    assert fixed is not None and c.visible_on(fixed["main"], fixed["ground"])
    assert _hue(fixed["main"]) == pytest.approx(_hue("#EDF5E6"), abs=0.02)


def test_missing_roles_are_derived_but_not_the_ground_or_the_main_colour() -> None:
    fixed = c.repair({"ground": "#101418", "main": "#E0A030"})
    assert fixed is not None and c.problems(fixed) == []
    assert c.repair({**GOOD, "ground": ""}) is None
    assert c.repair({**GOOD, "main": "leaf green"}) is None


def test_a_card_on_the_other_side_of_the_ground_is_brought_back() -> None:
    fixed = c.repair({**GOOD, "ground": "#0A0A0A", "card": "#FFFFFF", "text": "#FFFFFF"})
    assert fixed is not None and c.problems(fixed) == []


def test_very_different() -> None:
    assert c.very_different("#1D4ED8", "#FFFFFF", "#B4441C", "#FFFFFF")
    assert c.very_different("#1D4ED8", "#FFFFFF", "#1D4ED8", "#10131C")  # light and dark
    assert not c.very_different("#1D4ED8", "#FFFFFF", "#2050D0", "#F8F8F8")
