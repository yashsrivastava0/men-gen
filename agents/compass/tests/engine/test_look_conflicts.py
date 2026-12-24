"""What their words ask for and the palette cannot give is said, with ready answers; a third colour is kept."""

from __future__ import annotations

from typing import Literal

import pytest

from mde_compass.engine import look_cards as lc
from mde_compass.engine import look_colours as c
from mde_compass.engine.look_words import find_colours, words_over_palette

from .test_look_cards import CTX, IDEAS, _build, _card, _mock, _request

YELLOW = "Yellow text on a white background, exactly that: text #FFFF00 on ground #FFFFFF"
BRAND = "Our brand colours are #FF6600, #003366 and #00AA55, all three must be used"


async def _own_words(words: str, language: str = "en"):
    batch = await _build(_mock(), _request(IDEAS[0], language=language))
    look = lc.read_look([lc.LookAnswer(card=_card(batch, "colours"), custom_text=words)])
    palette = await lc.palette_for_words(
        _mock(), CTX, _request(IDEAS[0], language=language), words=[words]
    )
    assert palette is not None and c.problems(palette.model_dump()) == []
    return lc.with_palette(look, palette, language)


def _check(found: list[lc.LookConflict]) -> None:
    for conflict in found:
        assert 2 <= len(conflict.options) <= 3 and conflict.proposal in conflict.options
        assert "{" not in conflict.question + "".join(conflict.options)


@pytest.mark.parametrize(("language", "word"), [("en", "hardly be read"), ("hi", "मुश्किल")])
async def test_unreadable_letters_are_said(language: str, word: str) -> None:
    look = await _own_words(YELLOW, language)
    assert look.palette is not None and look.palette.main == "#FFFF00"
    found = lc.look_conflicts(look, [YELLOW], language=language)
    assert len(found) == 1 and word in found[0].question and "#FFFF00" in found[0].question
    _check(found)


async def test_a_third_brand_colour_is_kept_and_said() -> None:
    look = await _own_words(BRAND)
    assert look.palette is not None
    assert (look.palette.main, look.palette.second) == ("#FF6600", "#003366")
    assert "#00AA55" in look.colours.description and "badges" in look.colours.description
    assert lc.look_conflicts(look, [BRAND]) == []
    again = lc.with_palette(look, look.palette)
    assert again.colours.description.count("#00AA55") == 1


async def test_more_colours_than_places_are_said() -> None:
    words = "Use #FF6600, #003366, #00AA55 and #800080"
    found = lc.look_conflicts(await _own_words(words), [words])
    assert len(found) == 1 and "#800080" in found[0].question
    _check(found)


async def test_a_colour_asked_and_refused_is_said() -> None:
    words = ["Our blue must stay.", "No blue anywhere."]
    look = await _own_words(words[0])
    found = lc.look_conflicts(look, words)
    assert len(found) == 1 and "do not want blue" in found[0].question
    _check(found)


@pytest.mark.parametrize(
    "words", ["It must be our green", "no red, never red. Blue please", "make the writing big"]
)
async def test_no_conflict_without_one(words: str) -> None:
    assert lc.look_conflicts(await _own_words(words), [words]) == []


def test_a_readable_writing_colour_is_used_as_asked() -> None:
    tapped = c.palette_from("Road", {"ground": "#FFFFFF", "main": "#FFD21F", "text": "#333333"})
    assert tapped is not None
    said = "same yellow as our buses, and the writing black, very big"
    assert find_colours([said]).text == "#111111"
    built = words_over_palette(said, tapped)
    assert built is not None and built.text == "#111111" and built.main == "#FFD21F"
    assert built.second == tapped.second


@pytest.mark.parametrize("status", ["answered", "you_decide"])
async def test_our_own_words_for_a_palette_are_no_colour_wish(
    status: Literal["answered", "you_decide"],
) -> None:
    """ "Fresh white with a sea green" is our description: nobody "also named green"."""
    batch = await _build(_mock(), _request(IDEAS[0]))
    card = _card(batch, "colours")
    for option in card.options:
        option.description = "Fresh white with a sea green, warm red and violet"
        look = lc.read_look([lc.LookAnswer(card=card, value=option.id, status=status)])
        assert look.palette is not None
        assert lc.look_conflicts(look, []) == []
