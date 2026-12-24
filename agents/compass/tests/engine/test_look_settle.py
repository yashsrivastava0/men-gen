"""A person's answer to "please check these" about colours: the palette follows and the question does not come back."""

from __future__ import annotations

import pytest

from mde_compass.domain.package import LookPart, LookPick
from mde_compass.engine import look_cards as lc
from mde_compass.engine import look_colours as c
from mde_compass.engine.look_words import find_colours, round_said

CASES = {
    "text": ["Text must be #FFFF00 on ground #FFFFFF"],
    "shade": ["Text must be #777777 on ground #808080"],
    "room": ["Use #FF6600, #003366, #00AA55 and #800080"],
    "asked_and_refused": ["Our blue must stay.", "No blue anywhere."],
    "refused_in_palette": ["It has to be #FF6600", "no navy"],
}


def _look(said: list[str], language: str) -> LookPart:
    wish = find_colours(said[:1])
    rows = lc._floor_rows("x", language)
    if len(said) > 1 and said[1] == "no navy":  # a palette that has the refused colour
        wish = find_colours([said[0] + " and #14285A"])
    palette = round_said(wish, rows, name="Mine")
    assert palette is not None
    pick = LookPick(mark="said", name=said[0], strength="rule", words=["WRD-001"])
    return lc.with_palette(LookPart(colours=pick), palette, language)


@pytest.mark.parametrize("language", ["en", "hi"])
@pytest.mark.parametrize("case", CASES)
def test_every_option_of_every_question(case: str, language: str) -> None:
    said = CASES[case]
    look = _look(said, language)
    found = lc.look_conflicts(look, said, language=language)
    assert found, case
    for conflict in found:
        for option in conflict.options:
            new = lc.settle_conflict(
                look, said, conflict.question, option, word="WRD-009", language=language
            )
            assert new is not None and new.palette is not None, option
            assert c.problems(new.palette.model_dump()) == [], option
            assert option in new.colours.name and new.colours.words == ["WRD-001", "WRD-009"]
            assert new.colours.strength == "rule" and new.colours.mark == "said"
            again = lc.look_conflicts(new, [*said, option], language=language)
            assert conflict.question not in [x.question for x in again], option
            assert not {x.value for x in again if x.kind == conflict.kind} & {conflict.value}
            if option == conflict.proposal:
                assert new.palette == look.palette
            else:
                assert new.palette != look.palette, option


def test_the_palette_follows_the_answer() -> None:
    said = CASES["text"]
    look = _look(said, "en")
    (conflict,) = lc.look_conflicts(look, said)
    dark = lc.settle_conflict(look, said, conflict.question, conflict.options[1])
    assert dark is not None and dark.palette is not None and dark.dark
    assert dark.palette.text == "#FFFF00"
    said = CASES["room"]
    look = _look(said, "en")
    (conflict,) = lc.look_conflicts(look, said)
    used = lc.settle_conflict(look, said, conflict.question, conflict.options[1])
    assert used is not None and used.palette is not None and used.palette.second == "#800080"
    assert lc.look_conflicts(used, [*said, conflict.options[1]]) == []


@pytest.mark.parametrize("case", CASES)
def test_their_own_words_and_answers_without_a_colour(case: str) -> None:
    said = CASES[case]
    look = _look(said, "en")
    conflict = lc.look_conflicts(look, said)[0]
    assert lc.settle_conflict(look, said, conflict.question, "I do not know") is None
    assert lc.settle_conflict(look, said, "Another question?", conflict.options[0]) is None
    typed = "main colour green instead"
    new = lc.settle_conflict(look, said, conflict.question, typed, word="WRD-009")
    assert new is not None and new.palette is not None
    assert c.problems(new.palette.model_dump()) == [] and typed in new.colours.name
    assert new.palette.main == find_colours(["green"]).main
    again = lc.look_conflicts(new, [*said, typed])
    assert conflict.question not in [x.question for x in again]
