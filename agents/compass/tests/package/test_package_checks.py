"""One planted fault per check: the finished example passes, and each fault is found by its own code (D-285)."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from mde_compass.domain.package import (
    CheckAnswer,
    LifeState,
    NotIncluded,
    PleaseCheck,
    ScreenSheet,
    UserWords,
)
from mde_compass.engine.package_checks import run_checks

Fault = Callable[[Any], None]


def _set(record: str, name: str, value: Any) -> Fault:
    def plant(p: Any) -> None:
        setattr(p.find(record), name, value)

    return plant


def _line(record: str, name: str, text: str, mark: str = "usual") -> Fault:
    def plant(p: Any) -> None:
        line = getattr(p.find(record), name)
        line.text, line.mark, line.words = text, mark, []

    return plant


def _no_screen(p: Any) -> None:
    p.find("F03").screens = []
    p.find("F03").not_applicable.append("screens")


def _off_the_path(p: Any) -> None:
    for x in p.paths:
        x.screens = [s for s in x.screens if s not in p.find("F03").screens]


def _lonely_screen(p: Any) -> None:
    p.screens.append(ScreenSheet(id="S99", name="Lonely", features=["F03"]))


def _refused(what: str, also: tuple[str, ...] = ()) -> Fault:
    def plant(p: Any) -> None:
        p.not_included.append(
            NotIncluded(id="N90", what=what, kind="refused", also_called=list(also), mark="usual")
        )

    return plant


def _refused_step(p: Any) -> None:
    _refused("Leader board")(p)
    p.paths[0].steps[0].text = "Looks at the leader board first"


def _refused_under_another_name(p: Any) -> None:
    _refused("Leader board", ("ranking of neighbours",))(p)
    p.messages[0].text = "You went up in the ranking of all neighbours"


def _in_and_out(p: Any) -> None:
    p.not_included.append(NotIncluded(id="N90", what=p.features[2].name, kind="later"))


def _told_without_message(p: Any) -> None:
    p.things[0].states.append(LifeState(name="ended", how="by itself", others="The owner is told"))


def _one_way(p: Any) -> None:
    rule = next(r for r in p.rules if r.screens)
    p.find(rule.screens[0]).rules.remove(rule.id)


def _one_way_feature(p: Any) -> None:
    p.find(p.features[0].screens[0]).features.remove("F01")


def _one_way_rule(p: Any) -> None:
    card = next(f for f in p.features if f.rules)
    p.find(card.rules[0]).features.remove(card.id)


def _too_many(p: Any) -> None:
    answers = [CheckAnswer(id="a1", text="x"), CheckAnswer(id="a2", text="y")]
    p.please_check = [
        PleaseCheck(id=f"C{n:02d}", question=f"q{n}", answers=answers, proposal="a1")
        for n in range(1, 7)
    ]


FAULTS: list[tuple[str, Fault]] = [
    ("card_incomplete", _set("F03", "what_if", [])),
    ("feature_no_screen", _no_screen),
    ("feature_no_path", _off_the_path),
    ("feature_no_way_in", _line("F03", "starts", "")),
    ("area_unanswered", lambda p: p.areas.pop()),
    ("refused_came_back", _refused_step),
    ("refused_came_back", _refused_under_another_name),
    ("in_and_out", _in_and_out),
    ("needs_left_out", lambda p: p.find("F03").needs.append("N01")),
    ("words_without_place", lambda p: p.words.append(UserWords(id="U77", text="Zebras"))),
    (
        "figure_without_unit",
        lambda p: setattr(next(r for r in p.rules if r.figures).figures[0], "unit", ""),
    ),
    ("figure_missing", _set("R02", "text", "Nobody sees it for 9 days")),
    ("nobody", lambda p: p.people.clear()),
    ("person_incomplete", _line("W01", "may_see", "")),
    ("niche_thin", lambda p: p.niche.consequences.pop()),
    ("number_leads_nowhere", _line("F03", "does", "Opens S77")),
    ("number_leads_nowhere", lambda p: p.find("F03").leads_to.append("F77")),
    ("number_twice", lambda p: p.rules.append(p.rules[0])),
    ("rule_and_screen", _one_way),
    ("feature_and_screen", _one_way_feature),
    ("rule_and_feature", _one_way_rule),
    ("screen_on_no_path", _lonely_screen),
    ("screen_unreachable", _lonely_screen),
    ("screen_without_feature", _set("S06", "features", [])),
    ("screen_empty", _set("S06", "shows", [])),
    ("state_without_message", _told_without_message),
    ("message_incomplete", _set("M01", "opens", "")),
    ("said_without_words", _line("F03", "does", "Something", "said")),
    ("invented_fact", _line("F03", "does", "Write to help@acme-shop.com")),
    ("too_many_checks", _too_many),
    ("check_incomplete", lambda p: setattr(p.please_check[0], "proposal", "a9")),
]


def test_the_hand_written_example_passes_every_check(example: Any) -> None:
    assert run_checks(example) == []


@pytest.mark.parametrize(
    ("code", "plant"), FAULTS, ids=[f"{i}-{c}" for i, (c, _) in enumerate(FAULTS)]
)
def test_a_planted_fault_is_found(example: Any, code: str, plant: Fault) -> None:
    plant(example)
    assert code in {f.code for f in run_checks(example)}


def test_an_offered_option_without_an_end_is_found(example: Any) -> None:
    ends = [example.features[0].name, example.not_included[0].what]
    assert run_checks(example, offered=ends) == []
    found = run_checks(example, offered=[*ends, "Fireworks"])
    assert [f.code for f in found] == ["option_without_end"] and "Fireworks" in found[0].text


def test_a_refused_thing_may_be_named_where_it_is_denied(example: Any) -> None:
    _refused("Leader board")(example)
    example.find("F03").not_part[0].text = "A leader board"
    example.find("F03").does.text = "Looks at the list; there is no leader board."
    assert run_checks(example) == []


def test_a_word_of_a_chosen_feature_is_not_a_refused_thing(example: Any) -> None:
    """The person refused "Pictures" and chose a feature with a picture in its name: the bare word proves nothing."""
    example.find("F04").name = "Put a tool with pictures on the shelf"
    _refused("Pictures")(example)
    assert "refused_came_back" not in {f.code for f in run_checks(example)}
