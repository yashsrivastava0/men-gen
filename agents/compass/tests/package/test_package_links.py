"""What code fills in and merges after a live talk showed it missing (D-473)."""

from __future__ import annotations

from typing import Any

from mde_compass.domain.package import Package
from mde_compass.engine.package_details import link_basics
from mde_compass.engine.package_write import _same_question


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
