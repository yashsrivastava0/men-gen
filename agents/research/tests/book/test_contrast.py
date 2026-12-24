"""Contrast: worked out by code, and a colour that misses it moves as little as possible."""

import pytest

from mde_research_agent.core.contrast import (
    clean_colour,
    contrast,
    nearest_passing,
    passes,
    ratio_text,
)


def test_the_known_ends_of_the_scale() -> None:
    assert contrast("#000000", "#FFFFFF") == pytest.approx(21.0)
    assert contrast("#FFFFFF", "#000000") == pytest.approx(21.0)
    assert contrast("#7A7A7A", "#7A7A7A") == pytest.approx(1.0)


def test_the_famous_grey_that_just_passes_and_the_one_that_just_misses() -> None:
    assert passes("#767676", ["#FFFFFF"])
    assert not passes("#777777", ["#FFFFFF"])


def test_a_ratio_is_never_rounded_up() -> None:
    assert ratio_text(4.4999) == "4.4"
    assert ratio_text(13.0) == "13.0"


def test_colour_codes_are_cleaned_and_words_are_no_colour() -> None:
    assert clean_colour(" #abc ") == "#AABBCC"
    assert clean_colour("1f5a3a") == "#1F5A3A"
    assert clean_colour("green") == clean_colour("") == clean_colour("#12345") == ""


def test_a_colour_that_passes_stays() -> None:
    assert nearest_passing("#1F2A22", ["#F6F1E7", "#FFFFFF"]) == "#1F2A22"


def test_a_failing_colour_moves_to_the_nearest_shade_that_passes_on_every_ground() -> None:
    grounds = ["#FFFFFF", "#F0F0F0"]
    shade = nearest_passing("#8A9A8E", grounds)
    assert shade is not None and passes(shade, grounds)
    assert not passes("#8A9A8E", grounds)
    red, green, blue = (int(shade[n : n + 2], 16) for n in (1, 3, 5))
    assert green > blue > red, "it is still the same greenish grey, only darker"


def test_on_a_dark_ground_it_becomes_lighter() -> None:
    shade = nearest_passing("#555555", ["#101010"])
    assert shade is not None and shade > "#555555"


def test_no_shade_can_be_read_on_black_and_on_white() -> None:
    assert nearest_passing("#808080", ["#000000", "#FFFFFF"], least=7.0) is None
