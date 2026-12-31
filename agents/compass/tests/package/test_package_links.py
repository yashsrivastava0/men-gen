"""What code fills in and merges after a live talk showed it missing (D-476)."""

from __future__ import annotations

from typing import Any

from mde_compass.domain.package import Line, OpenPoint, Package
from mde_compass.engine.feature_card import later_in, take_in
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_details import link_basics, on_screen_text
from mde_compass.engine.package_plan import screen_budget
from mde_compass.engine.package_write import (
    _asked_once,
    _drop_short_names,
    _name_missing,
    _same_question,
)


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


def test_an_error_on_a_screen_is_not_a_message() -> None:
    wrong = "Sign in on S04 with a wrong password"
    assert on_screen_text(wrong, "Email or password is not right.", "push")
    assert on_screen_text("Send is tapped with no internet on S15", "No internet.", "push")
    assert not on_screen_text("A reset is asked on S15", "Tap the link.", "email")
    assert not on_screen_text("The keeper lets the villager in (R02)", "You are in.", "push")


def test_the_screens_an_app_comes_to_follow_from_its_features() -> None:
    assert screen_budget(5) == (11, 16)
    assert screen_budget(10) == (16, 24)
    assert screen_budget(45)[1] == 60


def test_a_record_nobody_wrote_is_said_in_words(example: Package) -> None:
    example.rules[0].text = "Each appeal is a T91 record (T91), and T91 keeps it."
    _name_missing(example)
    assert example.rules[0].text == "Each appeal is a separate record, and that record keeps it."


def test_what_is_to_be_checked_is_not_asked_a_second_time(example: Package) -> None:
    check = example.please_check[0]
    check.question = "How is the first team admin account made, when only an admin makes them?"
    example.open_points.append(
        OpenPoint(
            id="O91",
            question='Only you can know this: "The first team admin account is made by someone."',
            about=[example.rules[0].id],
        )
    )
    example.rules[0].mark = "open"
    _asked_once(example)
    assert "O91" not in [o.id for o in example.open_points]
    assert example.rules[0].mark == "guess"
