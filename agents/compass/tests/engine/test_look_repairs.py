"""Faults found by ten stand-in talks: reasons, a demanded colour, words under a tapped palette, text said earlier,
"I wrote it already", what the call is given, and full stops."""

from __future__ import annotations

import itertools

import pytest

from mde_compass.domain.package import LookPart, LookPick
from mde_compass.engine import look_cards as lc
from mde_compass.engine import look_colours as c
from mde_compass.engine.look_wire import LookInput, LookOutput, MainScreenRow, PaletteRow, StyleRow
from mde_compass.engine.look_words import demanded_colour, words_over_palette

from .test_look_cards import (
    CTX,
    IDEAS,
    POLICY,
    _build,
    _card,
    _mock,
    _palettes,
    _request,
    _scripted,
)

YELLOW = "Look: friendly, large letters, yellow as on the buses."


def _row(
    name: str, main: str, ground: str = "#FFFFFF", second: str = "#1F4E79", **more: object
) -> PaletteRow:
    return PaletteRow.model_validate(
        {"name": name, "main": main, "ground": ground, "second": second, **more}
    )


async def test_a_reason_is_shown_only_when_one_was_given() -> None:
    out = LookOutput(
        styles=[StyleRow(name="Plain", recommended=True)],
        palettes=[_row("Sea", "#0055AA", recommended=True, why_it_fits="read in bright sun")],
        main_screens=[MainScreenRow(name="Rows", layout="list", recommended=True)],
    )
    batch = await _build(_scripted(out), _request(IDEAS[0]))
    assert [o.reason for o in _card(batch, "colours").options] == ["read in bright sun", "", "", ""]
    for part in ("style", "main_screen"):
        assert all(o.reason == "" for o in _card(batch, part).options), part
    for part in ("style", "colours", "main_screen"):
        assert all(o.description for o in _card(batch, part).options), part


async def test_every_floor_option_has_a_description() -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    for card in batch.cards:
        assert all(o.description and o.reason == "" for o in card.options)


async def test_a_demanded_colour_stays_in_all_four() -> None:
    assert demanded_colour([YELLOW]) is not None
    rows = [
        _row("Bus in the sun", "#FFC400", "#FFFDF4"),
        _row("School gate", "#F5B301", "#F1F7FB", "#1B6B45"),
        _row("Dawn road", "#FFD21F", "#141414", "#6FB7FF"),
        _row("Sandy stop", "#E8A000", "#F8EFDC", "#9E2B25"),
    ]
    batch = await _build(
        _scripted(LookOutput(palettes=rows)), _request(IDEAS[1], said_about_look=[YELLOW])
    )
    assert [p.name for p in _palettes(_card(batch, "colours").options)] == [r.name for r in rows]
    assert batch.rejected == []


async def test_replacements_are_made_from_the_demanded_colour_and_the_reason_is_noted() -> None:
    rows = [
        _row("Bus", "#FFC400"),
        _row("Bus again", "#FFC402"),
        _row("Sea", "#0055AA", second="#AA3311"),
        _row("Faint", "yellow-ish"),
    ]
    batch = await _build(
        _scripted(LookOutput(palettes=rows)), _request(IDEAS[1], said_about_look=[YELLOW])
    )
    palettes = _palettes(_card(batch, "colours").options)
    wanted = demanded_colour([YELLOW])
    assert wanted and len(palettes) == 4 and palettes[0].name == "Bus"
    for palette in palettes:
        assert c.problems(palette.model_dump()) == []
        assert c.same_family(palette.main, wanted)
    for a, b in itertools.combinations(palettes, 2):
        assert c.distance(a.ground, b.ground) >= 9 or c.distance(a.second, b.second) >= 13
    assert batch.rejected == [
        "Bus again: too alike",
        "Sea: no demanded colour",
        "Faint: cannot be made readable (contrast or a colour is missing)",
    ]
    assert all(o.description for o in _card(batch, "colours").options)
    others = await lc.more_colours(
        _mock(),
        CTX,
        _request(IDEAS[1], said_about_look=[YELLOW]),
        shown=batch.shown,
        new_id_prefix="pa2",
    )
    assert len(others) == 4
    assert all(c.same_family(o.look.colours.main, wanted) for o in others)  # type: ignore[union-attr]


def test_a_doubt_or_a_colour_outside_the_look_demands_nothing() -> None:
    assert demanded_colour(["maybe our look could be green"]) is None
    assert demanded_colour(["people see a red flag next to late ones"]) is None
    assert demanded_colour(["#12355B please"]) == "#12355B"


@pytest.mark.parametrize(
    ("words", "main", "second", "ground"),
    [
        ("But please some green too, not all brown.", "#8B5A2B", "#1F7A3D", "#FAF6EF"),
        ("Like a brown paper bag, warm, nothing shiny.", "#8B5A2B", "#2F6F8F", "#FAF6EF"),
        ("Make the writing big", "#8B5A2B", "#2F6F8F", "#FAF6EF"),
        ("main colour green please", "#1F7A3D", "#2F6F8F", "#FAF6EF"),
    ],
)
def test_the_tapped_palette_stays(words: str, main: str, second: str, ground: str) -> None:
    tapped = c.palette_from("Cardboard", _row("x", "#8B5A2B", "#FAF6EF", "#2F6F8F").model_dump())
    assert tapped is not None
    built = words_over_palette(words, tapped) or tapped
    assert (built.main, built.second, built.ground) == (main, second, ground)
    assert c.problems(built.model_dump()) == []


@pytest.mark.parametrize(
    ("words", "main", "second"),
    [
        ("but green buttons, the orange is too loud", "#1F7A3D", None),  # the orange goes
        ("but the button dark green, like my shop door", "#134925", "#A94A14"),  # it moves over
        ("make the buttons #12355B", "#12355B", "#A94A14"),
        ("no orange please", "#1F7A3D", None),
        ("the green is too dark", "#A94A14", "#1F7A3D"),  # another shade, nothing is refused
        ("big buttons, and the lines red", "#A94A14", "#C62828"),
    ],
)
def test_the_buttons_get_the_colour_they_ask_for(words: str, main: str, second: str | None) -> None:
    tapped = c.palette_from("Tape", _row("x", "#A94A14", "#F7F0E6", "#1F7A3D").model_dump())
    assert tapped is not None
    built = words_over_palette(words, tapped) or tapped
    assert built.main == main
    assert c.problems(built.model_dump()) == []
    if second is None:
        assert not c.same_family(built.second, "#E8710A")
    else:
        assert built.second == second
    look = LookPart(palette=built)
    look.colours = LookPick(mark="said", name="Tape", description=words)
    assert lc.look_conflicts(look, [words]) == []  # nothing is left to ask


def test_a_refused_second_colour_goes_and_a_named_ground_is_exact() -> None:
    tapped = c.palette_from("Cardboard", _row("x", "#8B5A2B", "#FAF6EF", "#134925").model_dump())
    assert tapped is not None
    built = words_over_palette("no green please, and a white background", tapped)
    assert built is not None and built.main == "#8B5A2B" and built.ground == "#FFFFFF"
    assert not c.same_family(built.second, "#1F7A3D")
    assert c.problems(built.model_dump()) == []


def test_the_same_yellow_on_white_changes_only_the_ground() -> None:
    tapped = c.palette_from("Dawn road", _row("x", "#FFD21F", "#141414", "#6FB7FF").model_dump())
    assert tapped is not None
    built = words_over_palette("same yellow as the real buses, on white if possible", tapped)
    assert built is not None and built.main == "#FFD21F" and built.ground == "#FFFFFF"
    assert c.problems(built.model_dump()) == []


DOCUMENT = """6. Phones only.
7. Look: calm and tidy, our dark blue #12355B must be the main colour. The first screen of the customer shows the own bicycle
and its state, large. We like the parcel tracking of the post: one line with clear steps.
8. Budget: small."""


async def test_what_a_document_says_about_the_look_is_not_asked_again() -> None:
    section = lc.under_a_look_heading(DOCUMENT)
    assert any("first screen" in s for s in section) and any("parcel" in s for s in section)
    assert not any("Budget" in s or "Phones" in s for s in section)
    assert all(s in DOCUMENT for s in section)  # as written
    batch = await _build(_mock(), _request(IDEAS[0], said_about_look=sorted(section)))
    assert [card.look_part for card in batch.cards] == ["style"]


@pytest.mark.parametrize(
    "answer", ["none", "None.", "I wrote it already, the parcel tracking of the post"]
)
async def test_no_app_is_named(answer: str) -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    liked = _card(batch, "liked_app")
    look = lc.read_look([lc.LookAnswer(card=liked, custom_text=answer, words=["WRD-009"])])
    assert look.liked_app.mark == "open" and look.liked_app.name == ""
    said = [("WRD-001", "We like the parcel tracking of the post: one line with clear steps.")]
    assert lc.read_said(said, look).liked_app.words == ["WRD-001"]


async def test_that_is_what_i_wrote_adds_nothing_and_full_stops_are_not_doubled() -> None:
    batch = await _build(_mock(), _request(IDEAS[0]))
    main, colour = _card(batch, "main_screen"), _card(batch, "colours")
    look = lc.read_look(
        [
            lc.LookAnswer(card=main, value=main.options[0].id, custom_text="that is what I wrote"),
            lc.LookAnswer(
                card=colour, value=colour.options[0].id, custom_text="warm, nothing shiny."
            ),
        ]
    )
    assert look.main_screen.description == main.options[0].description.rstrip(".")
    assert look.colours.description == "warm, nothing shiny"


async def test_the_call_gets_their_words_and_answers() -> None:
    seen: list[LookInput] = []

    class Spy:
        async def propose(self, ctx, request):
            seen.append(request)
            return await _mock().propose(ctx, request)

    request = _request(
        IDEAS[0], words=["only the area is shown"], answers=["Where? -> the area only"]
    )
    await lc.build_look_cards(Spy(), CTX, request, new_id=lambda: "Q-001", policy=POLICY)
    assert seen[0].words == ["only the area is shown"] and seen[0].answers == [
        "Where? -> the area only"
    ]
