"""What code fills in and merges after a live talk showed it missing (D-473)."""

from __future__ import annotations

from typing import Any

from mde_compass.domain.package import Line, Package
from mde_compass.engine.feature_card import later_in, take_in
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_details import link_basics
from mde_compass.engine.package_write import _drop_short_names, _same_question


def test_every_person_gets_a_first_screen_and_every_message_a_screen(example: Package) -> None:
    for who in example.people:
        who.first_screen = ""
    for message in example.messages:
        message.opens = ""
    link_basics(example)
    ids = {s.id for s in example.screens}
    assert example.people and all(w.first_screen in ids for w in example.people)
    assert example.messages and all(m.opens in ids for m in example.messages)


def test_what_is_there_already_is_left_alone(example: Package) -> None:
    before: Any = example.model_dump()
    link_basics(example)
    assert example.model_dump() == before


def test_the_same_question_in_other_words_is_one_question() -> None:
    first = "When the keeper removes a name from the list, what happens to the open bookings?"
    second = "When a name is taken off the list and has open bookings, what happens to them?"
    other = "How is the name of the keeper set?"
    assert _same_question(first, second)
    assert not _same_question(first, other)
    assert not _same_question("Which day?", "Which day?")


def test_voice_later_is_not_the_first_version() -> None:
    assert "Voice" in later_in("No video calls. Voice later. Who liked you: later, maybe paid.")
    pack = Package()
    take_in(pack, [{"name": "Voice"}], later=["Voice"])
    assert pack.features == [] and [(n.what, n.kind) for n in pack.not_included] == [
        ("Voice", "later")
    ]


def test_a_screen_that_a_link_opens_is_reached(example: Package) -> None:
    screen = example.screens[-1].model_copy(deep=True)
    screen.id, screen.name, screen.comes_from, screen.main_place = (
        "S90",
        "Set a new password",
        [],
        0,
    )
    example.screens.append(screen)
    letter = example.messages[0]
    letter.opens, letter.channel = "", "email"
    letter.text = "Tap the link to set a new password."
    link_basics(example)
    assert letter.opens == "S90"
    found = [f for f in run_checks(example) if f.code == "screen_unreachable" and "S90" in f.ids]
    assert found == []


def test_a_short_name_left_in_a_sentence_is_taken_out(example: Package) -> None:
    example.paths[0].done_when = Line(text="The session ends (new1 one session per phone).")
    _drop_short_names(example)
    assert example.paths[0].done_when.text == "The session ends (one session per phone)."
