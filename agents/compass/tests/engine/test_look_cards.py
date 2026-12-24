"""The look batch: what is still asked, the cards, "show me others", and what the answers mean."""

from __future__ import annotations

import itertools

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.propose_look.adapter import LookAdapter
from mde_compass.calls.propose_look.spec import SPEC
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.config import InterviewPolicy
from mde_compass.domain.cards import Card
from mde_compass.engine import look_cards as lc
from mde_compass.engine import look_colours as c
from mde_compass.engine.look_wire import (
    LookInput,
    LookOutput,
    MainScreenRow,
    PaletteRow,
    SketchOut,
    StyleRow,
)
from mde_compass.engine.ports import TurnContext
from mde_core.errors import ProviderError

CTX = TurnContext(session_id="ses_1", tenant_id="t1")
POLICY = InterviewPolicy(talk="package")
IDEAS = [
    "neighbours lend each other garden tools",
    "a choir plans its rehearsals",
    "parents share the school run",
    "a bakery takes orders for bread",
    "volunteers walk dogs from a shelter",
    "a club books its rowing boats",
    "tenants report broken things to the house manager",
    "a clinic reminds people of vaccinations",
    "fishers note their catch",
    "students swap used books",
]


def _request(idea: str, **more: object) -> LookInput:
    return LookInput.model_validate(
        {"project_card": idea, "features": ["FTR-001/first: Borrow a thing"], **more}
    )


def _ids():
    counter = itertools.count(1)
    return lambda: f"Q-{next(counter):03d}"


def _mock() -> LookAdapter:
    return LookAdapter(CallRunner(make_client([SPEC])), load_catalog())


def _scripted(*script: LookOutput | Exception) -> LookAdapter:
    return LookAdapter(CallRunner(ScriptedGateway(*script)), load_catalog())  # type: ignore[arg-type]


async def _build(proposer: LookAdapter, request: LookInput) -> lc.LookBatch:
    return await lc.build_look_cards(proposer, CTX, request, new_id=_ids(), policy=POLICY)


def _card(batch: lc.LookBatch, part: str) -> Card:
    return next(card for card in batch.cards if card.look_part == part)


def _palettes(options) -> list:
    return [o.look.colours for o in options]


def _assert_readable_and_different(palettes: list) -> None:
    for palette in palettes:
        assert c.problems(palette.model_dump()) == []
    for a, b in itertools.combinations(palettes, 2):
        assert c.very_different(a.main, a.ground, b.main, b.ground), (a.name, b.name)


@pytest.mark.parametrize("idea", IDEAS)
async def test_mock_gives_a_full_batch_and_then_four_others(idea: str) -> None:
    proposer = _mock()
    batch = await _build(proposer, _request(idea))
    assert not batch.used_fallback
    assert [card.look_part for card in batch.cards] == [
        "style",
        "colours",
        "main_screen",
        "liked_app",
    ]
    assert [card.id for card in batch.cards] == ["Q-001", "Q-002", "Q-003", "Q-004"]
    assert all(card.origin == "look" and card.custom_input.enabled for card in batch.cards)
    style, colour, main, liked = batch.cards
    assert len(style.options) == 4 and len(colour.options) == 4 and 2 <= len(main.options) <= 3
    assert colour.more and not style.more
    for card in (style, colour, main):
        assert card.sketch is not None and card.sketch.items[0] == "Borrow a thing"
        assert all(o.look is not None for o in card.options)
        assert [o.id for o in card.options if o.recommended] == [card.you_decide.assumes]
    assert liked.type == "open_prompt" and not liked.options and liked.sketch is None
    assert liked.skip.enabled
    _assert_readable_and_different(_palettes(colour.options))
    assert batch.shown == lc.shown_keys(colour.options)

    shown = list(batch.shown)
    seen = _palettes(colour.options)
    for round_no in range(3):  # "show me others" again and again still gives four new ones
        others = await lc.more_colours(
            proposer, CTX, _request(idea), shown=shown, new_id_prefix=f"pa{round_no + 2}"
        )
        assert [o.id for o in others] == [f"pa{round_no + 2}_{i}" for i in (1, 2, 3, 4)]
        new = _palettes(others)
        assert not {p.name for p in new} & {p.name for p in seen}
        assert not {(p.main, p.ground) for p in new} & {(p.main, p.ground) for p in seen}
        _assert_readable_and_different(new)
        if round_no == 0:  # the first set of others is very different from the first four too
            _assert_readable_and_different(seen + new)
        shown += lc.shown_keys(others)
        seen += new


async def test_different_ideas_do_not_all_get_the_same_four_colours() -> None:
    proposer = _mock()
    sets = set()
    for idea in IDEAS:
        batch = await _build(proposer, _request(idea))
        sets.add(tuple(p.main for p in _palettes(_card(batch, "colours").options)))
    assert len(sets) >= 4


async def test_texts_follow_the_language() -> None:
    batch = await _build(_mock(), _request(IDEAS[0], language="hi"))
    assert "रंग" in _card(batch, "colours").question
    assert _card(batch, "style").language == "hi"


async def test_a_bad_answer_is_repaired_and_filled() -> None:
    bad = LookOutput(
        sketch=SketchOut(title="", items=["Only one"]),
        styles=[StyleRow(name="Same", round=1), StyleRow(name="Same", round=2)],
        palettes=[
            PaletteRow(name="Faint #AABBCC", ground="#FFFFFF", main="#2255AA", text="#EEEEEE"),
            PaletteRow(name="No ground", main="#2255AA"),
        ],
        main_screens=[
            MainScreenRow(name="Wall", layout="hologram"),
            MainScreenRow(name="Rows", layout="list", recommended=True),
        ],
    )
    batch = await _build(_scripted(bad), _request(IDEAS[0]))
    palettes = _palettes(_card(batch, "colours").options)
    assert len(palettes) == 4 and palettes[0].name == "Faint"  # repaired, the colour code left out
    _assert_readable_and_different(palettes)
    styles = _card(batch, "style").options
    assert len(styles) == 4 and len({o.label for o in styles}) == 4
    main = _card(batch, "main_screen").options
    assert next(o.look.layout for o in main) == "list" and len(main) == 2  # type: ignore[union-attr]
    sketch = _card(batch, "style").sketch
    assert sketch is not None and sketch.title and len(sketch.items) >= 3


async def test_two_palettes_are_kept_and_two_added() -> None:
    rows = [
        PaletteRow(name="Sea", ground="#FFFFFF", main="#0055AA"),
        PaletteRow(name="Sea again", ground="#FEFEFE", main="#0058AC"),
        PaletteRow(name="Brick", ground="#FFF8F0", main="#AA3311", recommended=True),
    ]
    batch = await _build(_scripted(LookOutput(palettes=rows)), _request(IDEAS[1]))
    card = _card(batch, "colours")
    names = [o.label for o in card.options]
    assert names[:2] == ["Sea", "Brick"] and len(names) == 4 and "Sea again" not in names
    assert card.you_decide.assumes == card.options[1].id


async def test_a_failed_call_still_gives_the_batch_flagged() -> None:
    batch = await _build(_scripted(ProviderError("down")), _request(IDEAS[2]))
    assert batch.used_fallback and len(batch.cards) == 4


def test_parts_the_person_already_answered_are_dropped() -> None:
    everything = ["style", "colours", "main_screen", "liked_app"]
    assert lc.parts_needed([]) == everything
    for sentence, gone in [
        ("Our green must stay.", "colours"),
        ("Please use our brand colours", "colours"),
        ("Make it minimal.", "style"),
        ("The main screen is a map.", "main_screen"),
        ("It should look like app Notable", "liked_app"),
    ]:
        assert lc.parts_needed([sentence]) == [p for p in everything if p != gone], sentence
    for unclear in [
        "I have no colours yet",
        "should the main screen be a list?",
        "users would like app notifications",
        "people see a red flag next to late ones",
    ]:
        assert lc.parts_needed([unclear]) == everything, unclear


async def test_nothing_needed_means_no_call_and_no_card() -> None:
    said = [
        "Keep it minimal. Our green must stay.",
        "The main screen is a list. It should look like app Notable.",
    ]
    batch = await _build(_scripted(), _request(IDEAS[0], said_about_look=said))
    assert batch.cards == [] and batch.shown == []


def test_rule_or_wish() -> None:
    for rule in ["It must be our green", "it has to be dark", "only our blue", "हरा ही होना चाहिए"]:
        assert lc.is_rule(rule), rule
    for wish in ["I like green", "it does not have to be green", "maybe something warm"]:
        assert not lc.is_rule(wish), wish


async def test_answers_become_part_eleven_with_the_words_kept_verbatim() -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    style, colour, main, liked = batch.cards
    own = "it MUST be our green, the one on the van!!"
    look = lc.read_look(
        [
            lc.LookAnswer(card=style, value=style.options[1].id),
            lc.LookAnswer(card=colour, custom_text=own, words=["WRD-004"]),
            lc.LookAnswer(card=main, status="you_decide"),
            lc.LookAnswer(card=liked, status="skipped"),
        ]
    )
    drawing = style.options[1].look
    assert drawing is not None
    assert look.style.name == style.options[1].label and look.style.strength == "wish"
    assert look.style.mark == "said" and len(look.style.not_chosen) == 3
    assert (look.round, look.density, look.dark) == (drawing.round, drawing.density, drawing.dark)
    assert look.colours.name == own and look.colours.strength == "rule"
    assert look.colours.words == ["WRD-004"] and look.palette is None
    assert len(look.colours.not_chosen) == 4
    assert look.main_screen.mark == "guess" and look.layout == main.options[0].look.layout  # type: ignore[union-attr]
    assert look.liked_app.mark == "open" and look.liked_app.name == ""


async def test_a_tap_is_a_wish_unless_marked_or_worded_as_a_rule() -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    colour = _card(batch, "colours")
    first = colour.options[0]
    tap = lc.read_look([lc.LookAnswer(card=colour, value=first.id)])
    assert tap.colours.strength == "wish" and tap.palette == first.look.colours  # type: ignore[union-attr]
    marked = lc.read_look([lc.LookAnswer(card=colour, value=first.id, strength="rule")])
    assert marked.colours.strength == "rule"
    worded = lc.read_look(
        [lc.LookAnswer(card=colour, value=first.id, custom_text="but it has to be calm")]
    )
    assert (
        worded.colours.strength == "rule" and worded.colours.description == "but it has to be calm"
    )
    assert lc.experience_values(marked) == {}


def test_what_was_said_before_the_look_batch_lands_in_the_package() -> None:
    look = lc.read_said(
        [("WRD-002", "Our green must stay."), ("WRD-003", "make it minimal")],
        lc.read_look([]),
    )
    assert look.colours.name == "Our green must stay." and look.colours.strength == "rule"
    assert look.style.strength == "wish" and look.style.words == ["WRD-003"]
    assert lc.experience_values(look)["tone_words"] == ["make it minimal"]
