"""What somebody says about colours is done, and never the opposite of it (D-310)."""

from __future__ import annotations

import pytest

from mde_compass.domain.package import Palette
from mde_compass.engine import look_contrast as lc
from mde_compass.engine.look_words import colours_in, palette_from_own, refusals

GREEN, ORANGE = "#2E7D32", "#E8650A"
BASE = Palette(
    name="Cardboard and tape",
    ground="#F7F0E6",
    card="#FFFFFF",
    text="#2E2419",
    quiet_text="#65553F",
    main="#C8551B",
    text_on_main="#FFFFFF",
    second="#2A6458",
    text_on_second="#FFFFFF",
)


@pytest.mark.parametrize(
    "said",
    [
        "but green buttons, the orange is too loud",
        "the orange is too loud, please make the buttons green",
        "green buttons instead of orange",
        "too much orange, green buttons please",
    ],
)
def test_a_colour_that_is_too_loud_goes_and_the_buttons_get_theirs(said: str) -> None:
    mine = palette_from_own(said, BASE)
    assert mine is not None and mine.main == GREEN and mine.second == BASE.second
    assert all(lc.distance(mine.main, x) > 0.12 for x in (ORANGE, BASE.main))


def test_the_colour_of_the_buttons_is_the_main_colour_wherever_it_stands() -> None:
    mine = palette_from_own("orange headings and green buttons", BASE)
    assert mine is not None and (mine.main, mine.second) == (GREEN, ORANGE)


def test_a_refused_main_colour_leaves_and_everything_stays_readable() -> None:
    mine = palette_from_own("The orange is much too loud", BASE)
    assert mine is not None and mine.main == BASE.second
    assert lc.distance(mine.second, ORANGE) > 0.12 and mine.second != mine.main
    assert lc.contrast(mine.main, mine.text_on_main) >= 4.5
    assert lc.contrast(mine.second, mine.text_on_second) >= 4.5


def test_too_dark_asks_for_another_shade_and_refuses_nothing() -> None:
    assert colours_in("the blue is too dark") == [] and refusals("the blue is too dark") == []
    assert palette_from_own("the blue is too dark", BASE) is None


def test_deep_is_not_green_in_hindi() -> None:
    assert [c.value for c in colours_in("गहरा नीला")] == ["#1D4ED8"]
    assert [c.value for c in colours_in("हरे बटन")] == [GREEN]
