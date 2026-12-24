"""Contrast, repair and "are these two palettes different" (``engine/look_contrast``)."""

from __future__ import annotations

import colorsys
import random

import pytest

from mde_compass.domain.package import PALETTE_ROLES, Palette
from mde_compass.engine import look_contrast as lc


def palette(**over: str) -> Palette:
    base = {
        "ground": "#FAF6EE",
        "card": "#FFFFFF",
        "text": "#22301F",
        "quiet_text": "#5A6656",
        "main": "#2F5D46",
        "text_on_main": "#FFFFFF",
        "second": "#A8481F",
        "text_on_second": "#FFFFFF",
    }
    return Palette(**{**base, **over})


@pytest.mark.parametrize(
    ("a", "b", "ratio"),
    [
        ("#000000", "#FFFFFF", 21.0),
        ("#FFFFFF", "#FFFFFF", 1.0),
        ("#777777", "#FFFFFF", 4.48),  # just under the line: the usual example
        ("#767676", "#FFFFFF", 4.54),
        ("#0000FF", "#FFFFFF", 8.59),
    ],
)
def test_contrast_matches_known_values(a: str, b: str, ratio: float) -> None:
    assert lc.contrast(a, b) == pytest.approx(ratio, abs=0.01)
    assert lc.contrast(b, a) == lc.contrast(a, b)


def test_hex_is_cleaned_or_refused() -> None:
    assert lc.clean_hex("#abc") == "#AABBCC"
    assert lc.clean_hex(" 1f6f43 ") == "#1F6F43"
    for bad in ("red", "#12", "#1234567", "rgb(1,2,3)", ""):
        assert lc.clean_hex(bad) is None


def test_the_readable_example_is_left_alone() -> None:
    assert lc.readable(palette())
    assert lc.repair(palette()) == palette()


def test_grey_text_is_darkened_and_keeps_its_hue() -> None:
    fixed = lc.repair(palette(quiet_text="#9BB0C8"))
    assert fixed is not None and lc.readable(fixed)
    before = colorsys.rgb_to_hls(*lc.rgb("#9BB0C8"))
    after = colorsys.rgb_to_hls(*lc.rgb(fixed.quiet_text))
    assert after[0] == pytest.approx(before[0], abs=0.02)  # hue
    assert after[1] < before[1]  # only darker


def test_a_main_colour_that_drowns_in_the_ground_cannot_be_repaired() -> None:
    assert lc.repair(palette(main="#F9F5EC")) is None
    assert lc.repair(palette(second="#2F5D46")) is None  # second is the main colour again


def test_ground_and_card_far_apart_cannot_be_repaired() -> None:
    assert lc.repair(palette(ground="#000000", card="#FFFFFF")) is None


def test_repair_of_random_palettes_is_readable_or_none_and_never_moves_the_colours() -> None:
    rng = random.Random(7)
    kept = 0
    for _ in range(3000):
        raw = Palette(**{r: f"#{rng.randrange(1 << 24):06X}" for r in PALETTE_ROLES})
        if rng.random() < 0.6:  # more palettes that have a chance
            raw = raw.model_copy(update={"ground": "#FBF9F4", "card": "#FFFFFF"})
        fixed = lc.repair(raw)
        if fixed is None:
            continue
        kept += 1
        assert lc.readable(fixed) and lc.told_apart(fixed)
        for role in ("ground", "card", "main", "second"):
            assert getattr(fixed, role) == getattr(raw, role)
    assert kept > 300


def test_differ_needs_another_main_colour_or_another_ground() -> None:
    assert not lc.differ(palette(), palette())
    assert not lc.differ(palette(), palette(main="#31614A"))  # nearly the same green
    assert lc.differ(palette(), palette(main="#1D4E89"))
    assert lc.differ(palette(), palette(ground="#15161A"))
