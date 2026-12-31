"""The book is written so the builder reads it, and checks 21 to 23 say where it is not."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from evals.spec_book.appendix_a import book as appendix_a
from mde_spec_agent.lanes.book.sorting import _more_screens
from mde_spec_core.book import CheckInput, NotNeeded
from mde_spec_core.book.builder import (
    PLATFORM_LINE,
    ability_name,
    fit_for_builder,
    fit_motion,
    has_curve,
    has_time,
    own_name,
    runtime,
    send_time,
)
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.looks import LookMotion
from mde_spec_core.book.screens import Input, ScreenBrief
from mde_spec_core.book.standards import add_standards
from mde_spec_core.book.texts import texts_of
from mde_spec_core.book.typefaces import shipped, shown
from mde_spec_core.book.works import Message

HARNESS = Path(__file__).parents[4] / "harness"


@pytest.mark.skipif(not HARNESS.is_dir(), reason="the builder is not in this copy")
def test_the_list_of_the_builder_is_the_builders_own() -> None:
    can = json.loads((HARNESS / "template" / "runtime" / "capabilities.json").read_text())
    pack = json.loads((HARNESS / "template" / "package.json").read_text())
    ours = runtime()
    assert sorted(ours.phone) == sorted(k for k, v in can["phone"].items() if v != "missing")
    assert sorted(ours.missing) == sorted(k for k, v in can["phone"].items() if v == "missing")
    assert ours.channels == can["channels"] and ours.places_max == can["places_max"]
    assert set(ours.libraries) == {*pack["dependencies"], "React Native Share"}
    assert set(ours.library_of.values()) <= set(ours.libraries)


@pytest.mark.parametrize(
    ("how_fast", "words"),
    [
        ("240 milliseconds, slower at the end", ("240 milliseconds", "spring")),
        ("0.3 seconds, a soft fade", ("300 ms", "linear")),
        ("quick", ("220 ms", "spring")),
        ("900 ms with a spring", ("600 ms", "spring")),
        ("150 ms, no spring", ("150 ms", "linear")),
        ("180 ms, linear", ("180 ms", "linear")),
    ],
)
def test_motion_is_written_in_the_form_the_builder_reads(how_fast, words) -> None:
    out = fit_motion(LookMotion(what="it moves", why="w", how_fast=how_fast, without_motion="n"))
    assert has_time(out.how_fast) and has_curve(out.how_fast)
    assert all(w in out.how_fast for w in words), out.how_fast


def test_names_the_builder_would_not_take() -> None:
    assert own_name("Main") == "Main tone" and own_name("info") == "info tone"
    assert own_name("Washing blue") == "Washing blue"
    assert ability_name("Maps") == "place" and ability_name("gesture_handling") == ""
    assert ability_name("camera") == "camera"


@pytest.mark.parametrize(
    ("when", "text", "expected", "assumed"),
    [
        ("", "Reminder: your slot", "the day before at 18:00", True),
        ("the evening before", "Reminder: your slot", "the evening before at 18:00", True),
        ("two hours before", "Reminder: your slot", "two hours before", False),
        ("", "Your order is ready", "as soon as it happens", True),
        ("when the order is ready.", "Your order is ready", "when the order is ready", False),
    ],
)
def test_a_reminder_without_a_time_gets_the_usual_one(when, text, expected, assumed) -> None:
    message = Message(id="MSG-001", when=when, text=text)
    assert send_time(message) == (expected, assumed)


def test_fitting_twice_gives_the_same_book() -> None:
    book = appendix_a()
    fit_for_builder(book)
    once = book.model_dump_json()
    fit_for_builder(book)
    assert book.model_dump_json() == once


def test_every_message_is_told_where_it_is_sent_from() -> None:
    book = appendix_a()
    assert book.messages, "the example has messages"
    book.messages[0] = book.messages[0].model_copy(update={"channel": "inside the app"})
    fit_for_builder(book)
    assert all(m.channel in runtime().channels for m in book.messages)
    told = [o.does for o in book.operations] + [r.text for r in book.rules]
    for m in book.messages:
        assert any(m.id in text for text in told), m.id
    assert not [
        f for f in run_checks(CheckInput(book=book), only=(21,)) if f.where.startswith("MSG")
    ]


def test_a_said_sentence_set_aside_needs_a_record() -> None:
    book = appendix_a()
    line = next(x for x in book.lines if x.kind not in ("why", "not_part", "words"))
    line.mark = "said"
    book.not_needed = [NotNeeded(what=line.id, because="Nothing to build.")]
    found = [f for f in run_checks(CheckInput(book=book), only=(23,)) if f.where == line.id]
    assert len(found) == 1 and "without a record" in found[0].what
    carrier = book.briefs[0].id
    book.not_needed = [NotNeeded(what=line.id, because=f"{carrier} says it.")]
    assert not [f for f in run_checks(CheckInput(book=book), only=(23,)) if f.where == line.id]


def test_the_platform_is_said() -> None:
    book = appendix_a()
    book.app = [x for x in book.app if x.id != PLATFORM_LINE]
    fit_for_builder(book)
    assert any("iPhone" in x.text for x in book.app)
    assert not [
        f
        for f in run_checks(CheckInput(book=book), only=(22,))
        if f.where == "APP" and "phones" in f.what
    ]


def test_the_shipped_typefaces_are_the_ones_the_builder_has() -> None:
    catalogue = json.loads((HARNESS / "fonts" / "catalogue.json").read_text())
    assert shipped() == {f["family"] for f in catalogue["families"]}
    offered = shown(["Latin"]).splitlines()
    assert offered and all(row.partition(" (")[0] in shipped() for row in offered)


def test_every_book_gets_what_every_app_does_and_running_twice_changes_nothing() -> None:
    book = appendix_a()
    add_standards(book, signs_in=True)
    once = [x.id for x in book.everywhere]
    add_standards(book, signs_in=True)
    assert [x.id for x in book.everywhere] == once
    assert {"EVW.entry", "EVW.lists", "EVW.forms", "EVW.pretend_sign_in"} <= set(once)
    assert "EVW.pretend_payment" not in once  # the package says nothing about paying


def test_a_counted_text_stands_for_one_and_for_every_other_count() -> None:
    book = appendix_a()
    part = book.works[0].parts[0]
    part.says = "{count} are in your order."
    keys = {w.key for w in texts_of(book)}
    forms = {k for k in keys if k.endswith((".one", ".other"))}
    assert len(forms) == 2 and all(k.rsplit(".", 1)[0] in keys for k in forms)


def test_a_layout_nothing_moves_in_gets_the_looks_own_movement() -> None:
    book = appendix_a()
    screen = book.screen_looks[0]
    for layout in screen.layouts:
        layout.moves, layout.remembered_for = [], ""
    fit_for_builder(book)
    assert all(layout.moves for layout in book.screen_looks[0].layouts)


def test_a_choice_keeps_its_values_on_the_screen_and_in_the_call() -> None:
    book = appendix_a()
    field = book.things[0].fields[0]
    field.type, field.choices = "choice", ["small", "large"]
    box = Input(id="SCR-003.size", what="size", type="choice", writes=f"Order.{field.name}")
    book.works[0].inputs = [box]
    fit_for_builder(book)
    assert "one of: small, large" in book.works[0].inputs[0].limits
    fit_for_builder(book)
    assert book.works[0].inputs[0].limits.count("one of:") == 1


def test_a_person_with_more_than_five_places_gets_a_more_screen() -> None:
    book = appendix_a()
    person = book.people[0]
    book.briefs = [
        ScreenBrief(id=f"SCR-00{n}", name=f"Place {n}", main_place=min(n, 5)) for n in range(1, 8)
    ]
    person.main_places = [b.id for b in book.briefs]
    _more_screens(book)
    assert person.main_places == ["SCR-001", "SCR-002", "SCR-003", "SCR-004", "SCR-008"]
    assert book.briefs[-1].name == "More" and "Place 7 (SCR-007)" in book.briefs[-1].facts[0].text
    assert book.briefs[6].main_place == 0
