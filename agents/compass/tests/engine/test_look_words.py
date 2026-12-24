"""Colours said in words: kept exactly, a palette built round them, the other drawings in them, reasons from strings."""

from __future__ import annotations

import pytest

from mde_compass.domain.cards import Card
from mde_compass.domain.package import LookPart, LookPick
from mde_compass.engine import look_cards as lc
from mde_compass.engine import look_colours as c
from mde_compass.engine.look_words import find_colours
from mde_core.errors import ProviderError

from .test_look_cards import CTX, IDEAS, _build, _card, _mock, _request, _scripted


@pytest.mark.parametrize("main", ["#12355B", "#F7E733", "#FFFFFF", "#000000", "#808080"])
async def test_a_hex_value_stays_to_the_digit(main: str) -> None:
    words = [f"{main} must be the main colour"]
    palette = await lc.palette_for_words(_mock(), CTX, _request(IDEAS[0]), words=words)
    assert palette is not None and palette.main == main
    assert c.problems(palette.model_dump()) == []


@pytest.mark.parametrize(
    ("sentence", "main", "ground"),
    [
        ("Our green must stay.", "#1F7A3D", None),
        ("हमारा नीला रंग ही रहना चाहिए", "#1D4ED8", None),
        ("Use our navy blue and white", "#14285A", "#FFFFFF"),
        ("a black background with our yellow", "#F2C200", "#111111"),
        ("no blue please, it has to be maroon", "#7B1F2B", None),
    ],
)
async def test_named_colours_work_without_a_model(
    sentence: str, main: str, ground: str | None
) -> None:
    palette = await lc.palette_for_words(
        _scripted(ProviderError("down")), CTX, _request(IDEAS[0]), words=[sentence]
    )
    assert palette is not None and palette.main == main
    assert c.problems(palette.model_dump()) == []
    if ground:
        assert palette.ground == ground


def test_what_was_refused_is_not_taken() -> None:
    said = find_colours(["No red, never pink. Our green must not change."])
    assert said.main == "#1F7A3D" and len(said.refused) == 2
    assert find_colours(["लाल नहीं"]).main is None


async def test_words_without_a_colour_still_give_a_palette_without_the_refused_one() -> None:
    palette = await lc.palette_for_words(
        _scripted(ProviderError("down")), CTX, _request(IDEAS[0]), words=["like our van, no red"]
    )
    assert palette is not None and c.problems(palette.model_dump()) == []
    red = find_colours(["red"]).main
    assert red and all(c.distance(x, red) >= 30 for x in (palette.main, palette.second))
    assert await lc.palette_for_words(_scripted(), CTX, _request(IDEAS[0]), words=[" "]) is None


async def test_the_other_drawings_use_the_colours_said_before() -> None:
    said = ["#12355B must be the main colour"]
    batch = await _build(_mock(), _request(IDEAS[0], said_about_look=said))
    assert batch.palette is not None and batch.palette.main == "#12355B"
    assert "colours" not in [card.look_part for card in batch.cards]
    for part in ("style", "main_screen"):
        for option in _card(batch, part).options:
            assert option.look is not None and option.look.colours is not None
            assert option.look.colours.main == "#12355B"
            assert c.problems(option.look.colours.model_dump()) == []
            if option.look.dark is not None:
                dark = c.luminance(option.look.colours.ground) < 0.18
                assert dark == option.look.dark

    style: Card = _card(batch, "style")
    look = lc.read_look([lc.LookAnswer(card=style, value=style.options[0].id)])
    look = lc.read_said([("WRD-001", said[0])], look)
    assert look.palette is not None and look.palette.main == "#12355B"
    assert look.colours.mark == "said" and look.colours.strength == "rule"
    assert "guess" in look.colours.reason and not lc.needs_palette(look)


async def test_no_colour_said_leaves_the_drawings_as_they_were() -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    assert batch.palette is None
    assert all(o.look and o.look.colours is None for o in _card(batch, "style").options)


async def test_own_words_on_the_colours_card_ask_for_a_palette() -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    card = _card(batch, "colours")
    look = lc.read_look([lc.LookAnswer(card=card, custom_text="our orange", words=["WRD-005"])])
    assert lc.needs_palette(look)
    palette = await lc.palette_for_words(
        _mock(), CTX, _request(IDEAS[0]), words=[look.colours.name]
    )
    assert palette is not None
    done = lc.with_palette(look, palette)
    assert done.palette == palette and done.colours.name == "our orange"
    assert done.colours.mark == "said" and done.colours.words == ["WRD-005"]
    assert "guess" in done.colours.reason and not lc.needs_palette(done)
    assert not lc.needs_palette(LookPart(colours=LookPick(mark="open")))


async def test_their_hex_beats_the_tapped_palette() -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    card = _card(batch, "colours")
    look = lc.read_look(
        [lc.LookAnswer(card=card, value=card.options[0].id, custom_text="but use our #7A1F5C")]
    )
    assert look.palette is not None and look.palette.main == "#7A1F5C"
    assert c.problems(look.palette.model_dump()) == []


@pytest.mark.parametrize(
    ("language", "skipped", "left"),
    [("en", "skipped", "you left this to us"), ("hi", "छोड़ा गया", "आपने यह हम पर छोड़ा")],
)
async def test_the_reasons_come_from_the_strings(language: str, skipped: str, left: str) -> None:
    batch = await _build(_mock(), _request(IDEAS[0], language=language))
    liked = _card(batch, "liked_app")
    assert lc.read_look([lc.LookAnswer(card=liked, status="skipped")]).liked_app.reason == skipped
    assert lc.read_look([lc.LookAnswer(card=liked, status="you_decide")]).liked_app.reason == left


async def test_words_without_a_colour_never_claim_that_one_was_kept() -> None:
    look = LookPart(colours=LookPick(name="like our van", mark="said", words=["WRD-002"]))
    palette = await lc.palette_for_words(_mock(), CTX, _request(IDEAS[0]), words=["like our van"])
    assert palette is not None
    vague = lc.with_palette(look, palette).colours.reason
    named = lc.with_palette(
        look.model_copy(update={"colours": LookPick(name="our green", mark="said")}), palette
    ).colours.reason
    assert "kept" in named and "kept" not in vague and "all of these colours are our guess" in vague
