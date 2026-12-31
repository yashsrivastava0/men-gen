"""Who said it is settled by code, and what nobody said about the business is taken out (D-285)."""

from __future__ import annotations

from typing import Any

import pytest

from mde_compass.domain.package import Line, Package, PersonRecord, RuleRecord, UserWords
from mde_compass.engine import package_marks as marks


def says(text: str, *, language: str = "en", asked: str = "") -> Package:
    return Package(language=language, words=[UserWords(id="U01", text=text, asked=asked)])


@pytest.mark.parametrize(
    ("line", "said", "ok"),
    [
        ("They pick a day", "I want people to pick days", True),
        ("Something unrelated", "I want people to pick days", False),
        ("At most 4 seats", "four seats, not more", True),
        ("At most 5 seats", "four seats, not more", False),
        ("Costs 1000 a month", "it costs 1,000 a month", True),
        ("Starts at 6", "we start at 6:00", True),
        (
            "Only this place",
            "केवल यही जगह",
            True,
        ),  # another language: the number of the sentence counts
        ("Only this place", "Solamente los vecinos pueden entrar aqui", True),
    ],
)
def test_said_needs_a_sentence_that_supports_it(line: str, said: str, ok: bool) -> None:
    pack = says(said)
    pack.app.goal.text, pack.app.goal.mark, pack.app.goal.words = line, "said", ["U01", "U44"]
    marks.settle_marks(pack)
    assert pack.app.goal.mark == ("said" if ok else "guess")
    assert pack.app.goal.words == ["U01"]  # a number that does not exist is never kept


def test_said_without_a_number_is_a_guess() -> None:
    pack = says("People pick a day")
    pack.app.goal.text, pack.app.goal.mark = "People pick a day", "said"
    marks.settle_marks(pack)
    assert pack.app.goal.mark == "guess"


@pytest.mark.parametrize(
    ("line", "kind"),
    [
        ("Write to help@example.com", "contact"),
        ("We are licensed by the ministry", "legal"),
        ("In partnership with the city bank", "partner"),
    ],
)
def test_an_invented_fact_becomes_a_stand_in_and_a_question(line: str, kind: str) -> None:
    pack = says("An app for my block")
    pack.rules = [RuleRecord(id="R01", text=line, mark="usual")]
    assert marks.take_out_invented(pack) == ["R01"]
    rule = pack.rules[0]
    assert rule.mark == "open" and "[you tell us" in rule.text
    assert [o.about for o in pack.open_points] == [["R01"]] and pack.open_points[0].question
    before = pack.model_dump_json()
    assert marks.take_out_invented(pack) == []  # doing it again changes nothing
    marks.open_lines(pack)
    assert pack.model_dump_json() == before


@pytest.mark.parametrize(
    "line",
    [
        "It costs ₹499 a month",
        "Pay 12 euros to join",
        "The office is open from 9:00 to 18:00",
        "महीने के 499 रुपये",
    ],
)
def test_a_price_or_opening_time_nobody_named_stays_as_a_visible_guess(line: str) -> None:
    pack = says("An app for my block")
    pack.rules = [RuleRecord(id="R01", text=line, mark="said")]
    assert marks.take_out_invented(pack) == [] and not pack.open_points
    assert pack.rules[0].text == line and pack.rules[0].mark == "guess"
    assert marks.guessed_values(pack) == [("R01", line)]


@pytest.mark.parametrize(
    "line",
    ["It costs ₹499 a month", "It is free: ₹0", "A code comes after 30 seconds", "Open for 3 days"],
)
def test_what_the_person_said_and_plain_figures_stay(line: str) -> None:
    pack = says("I want ₹499 from everybody")
    pack.rules = [RuleRecord(id="R01", text=line, mark="usual")]
    assert marks.take_out_invented(pack) == [] and pack.rules[0].text == line


def test_what_the_person_wrote_by_hand_is_not_touched() -> None:
    pack = says("An app")
    pack.rules = [RuleRecord(id="R01", text="It costs ₹499", mark="said", edited=True)]
    marks.settle_marks(pack)
    assert marks.take_out_invented(pack) == []
    assert (pack.rules[0].text, pack.rules[0].mark) == ("It costs ₹499", "said")


def test_a_line_marked_open_gets_its_question_once() -> None:
    pack = says("An app")
    pack.app.goal.text, pack.app.goal.mark = "Who answers the letters", "open"
    marks.open_lines(pack)
    marks.open_lines(pack)
    assert len(pack.open_points) == 1 and "Who answers the letters" in pack.open_points[0].question


def test_a_whole_sentence_about_a_person_is_a_guess_not_a_gap() -> None:
    pack = says("An app")
    who = PersonRecord(id="W01", name="Keeper")
    who.signs_in = Line(text="With a name picked from the list", mark="open")
    who.wants = Line(text="[you tell us: what the keeper is after]", mark="open")
    pack.people = [who]
    marks.open_lines(pack)
    assert pack.people[0].signs_in.mark == "guess"
    assert [o.about for o in pack.open_points] == [["W01"]]


def test_the_example_keeps_its_open_point(example: Any) -> None:
    n = len(example.open_points)
    marks.take_out_invented(example)
    marks.open_lines(example)
    assert len(example.open_points) == n
