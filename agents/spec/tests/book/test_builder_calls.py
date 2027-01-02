"""What the builder would stop at and code can settle: each test breaks one thing in a book that is right."""

from __future__ import annotations

from pathlib import Path

import pytest

from mde_spec_core.book import Book, CheckInput, load
from mde_spec_core.book.builder import fit_for_builder
from mde_spec_core.book.builder_calls import mend_last
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.screens import Action, ScreenWorks, Send
from mde_spec_core.book.works import Value

BOOK = (
    Path(__file__).parents[4]
    / "docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/records.json"
)


@pytest.fixture
def book() -> Book:
    return load(BOOK)


def _button(book: Book, number: str) -> tuple[ScreenWorks, Action]:
    return next((w, a) for w in book.works for a in w.actions if a.id == number)


def _holes(book: Book, where: str, *checks: int) -> list[str]:
    found = run_checks(CheckInput(book=book), only=checks)
    return [f.what for f in found if f.where == where and f.severity == "hole"]


def test_a_right_book_needs_no_mending(book: Book) -> None:
    fit_for_builder(book)
    before = book.model_dump(mode="json")
    assert mend_last(book) == []
    assert book.model_dump(mode="json") == before


def test_a_button_with_two_writes_gets_one_call_that_does_both(book: Book) -> None:
    """“Yes, remind me” saves the wish and registers the phone, whose token only the phone has."""
    _, a = _button(book, "SCR-001.send_code")
    first = a.operation
    second = next(o for o in book.operations if any(v.name == "device_token" for v in o.ins))
    next(
        v for v in second.ins if v.name == "device_token"
    ).required = True  # as in the refused book
    a.operation = f"{first} and then {second.name}"
    said = mend_last(book)
    assert [where for where, _ in said][:1] == [a.id]
    both = book.operation(a.operation)
    assert both is not None and both.method == "POST" and both.all_or_nothing
    assert {v.name for v in both.ins} >= {v.name for v in second.ins}
    assert {x.name: x.comes_from for x in a.sends}["device_token"] == "phone.device_token"
    assert book.operation(first) is not None and book.operation(second.name) is second
    assert len({o.id for o in book.operations}) == len(book.operations)
    assert mend_last(book) == []  # once is enough


def test_a_write_with_a_read_keeps_the_write_and_loads_the_read_again(book: Book) -> None:
    _, a = _button(book, "SCR-001.send_code")
    write, read = a.operation, next(o.name for o in book.operations if o.method == "GET")
    a.operation = f"{write}, {read}"
    mend_last(book)
    assert a.operation == write and read in a.reloads


def test_a_lock_time_nobody_sends_is_the_servers_own(book: Book) -> None:
    _, a = _button(book, "SCR-001.send_code")
    op = book.operation(a.operation)
    assert op is not None
    op.ins.append(Value(name="locked_until", type="moment"))
    fit_for_builder(book)
    assert _holes(book, a.id, 2)  # the writer is asked first
    mend_last(book)
    assert "locked_until" not in {v.name for v in op.ins} and "locked_until" in op.does
    assert not _holes(book, a.id, 2)


def test_a_value_only_the_person_knows_stays_a_hole(book: Book) -> None:
    _, a = _button(book, "SCR-001.send_code")
    op = book.operation(a.operation)
    assert op is not None
    op.ins.append(Value(name="birthday_wish"))
    fit_for_builder(book)
    mend_last(book)
    assert "birthday_wish" in {v.name for v in op.ins}
    assert any("birthday_wish" in x for x in _holes(book, a.id, 2))


def test_a_value_the_call_does_not_take_is_said_and_then_left_out(book: Book) -> None:
    _, a = _button(book, "SCR-001.send_code")
    a.sends.append(Send(name="colour", comes_from="fixed"))
    assert any("sends colour" in x for x in _holes(book, a.id, 2))
    mend_last(book)
    assert "colour" not in {x.name for x in a.sends}


def test_what_is_typed_on_the_screen_is_sent_without_asking_again(book: Book) -> None:
    _, a = _button(book, "SCR-001.send_code")
    before = {x.name: x.comes_from for x in a.sends}
    a.sends = []
    fit_for_builder(book)
    assert {x.name: x.comes_from for x in a.sends}["email"] == before["email"]


def test_an_address_and_a_button_that_stays_get_their_values(book: Book) -> None:
    works, a = _button(book, "SCR-007.done")
    a.leads_to, a.hands_over = works.id, []
    op = next(o for o in book.operations if "{" not in o.path)
    op.path += "/{house_id}"
    fit_for_builder(book)
    assert a.hands_over == ["task_id=route.task_id"]
    assert "house_id" in {v.name for v in op.ins}


def test_a_record_is_no_source_the_phone_or_a_call_is(book: Book) -> None:
    """``Phone.device_token`` and ``Phone.locked_until`` stopped a real book: a screen cannot read a record."""
    record = next(t for t in book.things if t.name == "SignInCode")
    record.fields.append(
        record.fields[0].model_copy(update={"name": "locked_until", "type": "moment"})
    )
    works, a = _button(book, "SCR-001.send_code")
    op = book.operation(a.operation)
    assert op is not None
    op.ins += [Value(name="device_token"), Value(name="locked_until", type="moment")]
    a.sends += [Send(name="device_token", comes_from="SignInCode.device_token")]
    a.sends += [Send(name="works_until", comes_from="SignInCode.works_until")]
    op.ins.append(Value(name="works_until", type="moment"))
    works.parts[0].sources = ["SignInCode.locked_until"]
    fit_for_builder(book)
    assert _holes(book, works.parts[0].id, 3)  # the writer is asked first
    mend_last(book)
    sent = {x.name: x.comes_from for x in a.sends}
    assert sent["device_token"] == "phone.device_token"
    assert works.parts[0].sources == [f"{op.name}.locked_until"]
    assert any(v.name == "locked_until" and v.ref == "SignInCode.locked_until" for v in op.outs)
    assert not _holes(book, works.parts[0].id, 3)
    assert not _holes(book, a.id, 2, 3)
    assert mend_last(book) == []


def test_a_record_no_call_gives_stays_a_hole(book: Book) -> None:
    works, _ = _button(book, "SCR-001.send_code")
    works.parts[0].sources = ["Box.label"]
    mend_last(book)
    assert works.parts[0].sources == ["Box.label"]
    assert _holes(book, works.parts[0].id, 3)
