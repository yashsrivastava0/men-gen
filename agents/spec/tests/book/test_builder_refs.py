"""Names that lead nowhere, as they stood in the first book a cheap model wrote: its builder refused it after the yes."""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from mde_spec_agent.lanes.book.step_print import self_check
from mde_spec_core.book import Book, CheckInput, load
from mde_spec_core.book.builder import added_rule, fit_for_builder
from mde_spec_core.book.builder_refs import lost_names, mend_names
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.screens import Action, OtherWay, ScreenWorks
from mde_spec_core.book.works import SharedField, SharedState, Value

BOOK = (
    Path(__file__).parents[4]
    / "docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/records.json"
)


@pytest.fixture
def book() -> Book:
    book = load(BOOK)
    fit_for_builder(book)
    mend_names(book)
    return book


def _calling(book: Book) -> tuple[ScreenWorks, Action]:
    return next((w, a) for w in book.works for a in w.actions if a.operation and a.sends)


def _draft(book: Book, *fields: str) -> SharedState:
    draft = SharedState(id="SHD-90", name="booking_draft", means="what is being booked", fields=[SharedField(name=n, means=n) for n in fields])  # fmt: skip
    book.shared.append(draft)
    return draft


def test_a_right_book_has_no_lost_name_and_is_not_changed(book: Book) -> None:
    before = book.model_dump(mode="json")
    assert lost_names(book) == [] and mend_names(book) == []
    assert book.model_dump(mode="json") == before


def test_an_added_rule_keeps_its_number_when_rules_come_between(book: Book) -> None:
    """A repaired sheet named RUL-916; the second round gave the same rule another number."""
    first = {r.text.partition(":")[0]: r.id for r in book.rules if added_rule(r)}
    assert first
    plain = next(r for r in book.rules if not added_rule(r))
    book.rules.append(plain.model_copy(update={"id": "RUL-990"}))
    fit_for_builder(book)
    assert {r.text.partition(":")[0]: r.id for r in book.rules if added_rule(r)} == first
    assert len({r.id for r in book.rules}) == len(book.rules)


def test_a_rule_that_is_gone_is_taken_out_and_said(book: Book) -> None:
    works = book.works[0]
    book.brief(works.id).rules.append("RUL-977")
    works.parts[0].rules.append("RUL-977")
    found = run_checks(CheckInput(book=book), only=(24,))
    assert {f.where for f in found} == {works.id, works.parts[0].id}
    assert {where for where, _ in mend_names(book)} == {works.id, works.parts[0].id}
    assert lost_names(book) == [] and "RUL-977" not in works.parts[0].rules


def test_a_shared_value_taken_for_an_input_gives_what_stands_in_it(book: Book) -> None:
    _, a = _calling(book)
    op = book.operation(a.operation)
    assert op is not None
    _draft(book, "draft_number")
    op.ins += [
        Value(name="booking_draft", many=True),
        Value(name="draft_number", of="booking_draft"),
    ]
    mend_names(book)
    assert "booking_draft" not in {v.name for v in op.ins}
    assert next(v for v in op.ins if v.name == "draft_number").of == ""
    assert {x.name: x.comes_from for x in a.sends}["draft_number"] == "booking_draft.draft_number"
    assert lost_names(book) == []


def test_a_value_the_call_does_not_answer_is_not_handed_over(book: Book) -> None:
    works, a = _calling(book)
    _draft(book, "text")
    line = f"booking_draft.text={a.operation}.dryer_flat_name"
    a.other_ways.append(OtherWay(leads_to=works.id, when="the dryer is taken", hands_over=[line]))
    assert any("dryer_flat_name" in f.what for f in lost_names(book))
    mend_names(book)
    assert a.other_ways[-1].hands_over[0] == "booking_draft.text=fixed" and line in a.does
    assert lost_names(book) == []


def test_two_places_for_one_input_become_the_first_and_a_note(book: Book) -> None:
    box = next(i for w in book.works for i in w.inputs)
    _draft(book, "allows_messages")
    box.writes = "booking_draft.allows_messages, booking_draft.asked"
    fit_for_builder(book)
    assert box.writes == "booking_draft.allows_messages" and "booking_draft.asked" in box.kept


def test_the_name_of_the_screen_before_a_value_is_left_out(book: Book) -> None:
    route = next(r for r in book.routes if r.needs)
    _, a = _calling(book)
    a.leads_to, name = route.id, route.needs[0].name
    a.hands_over = [f"{route.name}.{name}=fixed"]
    fit_for_builder(book)
    assert a.hands_over[0] == f"{name}=fixed"


def test_what_nobody_can_mend_is_a_blocker(book: Book) -> None:
    _, a = _calling(book)
    a.operation = "doWhatIsNeeded"
    mend_names(book)
    left = run_checks(CheckInput(book=book), only=(24,))
    assert [f.where for f in left] == [a.id]
    assert [e["severity"] for e in json.loads(self_check(left))["errors"]] == ["blocker"]


def test_a_settled_rule_never_takes_an_added_one_for_its_own(
    small: dict[str, Any], open_book: Callable[..., Any]
) -> None:
    from mde_spec_agent.lanes.book import backbone_brief as step
    from mde_spec_core.book.builder import _ADDED_STATES
    from mde_spec_core.book.works import Rule

    run = open_book(small)
    added = Rule(id="RUL-907", text="What each state of Order means: sent = it is sent.", screens=[run.book.briefs[0].id], origin="decided", reason=_ADDED_STATES)  # fmt: skip
    run.book.rules.append(added)
    mine = Rule(id="", text="One basket at a time.", origin="usual", reason="usual")
    step._write(run, [], [mine], [])
    assert added in run.book.rules and mine.id == "RUL-908"
    assert all("RUL-907" not in b.rules for b in run.book.briefs)
