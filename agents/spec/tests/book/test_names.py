"""Between two waves: every request gets a name, two requests for one thing get one, and every new name has a record."""

from __future__ import annotations

import asyncio
from typing import Any

import pytest

from mde_spec_agent.lanes.book import (
    backbone_brief,
    backbone_operations,
    backbone_things,
    backbone_ways,
)
from mde_spec_agent.lanes.book.naming import answer_requests, exists
from mde_spec_agent.lanes.book.operations.mock import handle as baseline
from mde_spec_agent.lanes.book.operations.schema import (
    AnswerRow,
    CallRow,
    ErrorRow,
    InRow,
    NewFieldRow,
    NewNameRow,
    NewStateRow,
    OperationsOut,
    OutRow,
)
from mde_spec_agent.lanes.book.operations.spec import CALL as OPERATIONS
from mde_spec_agent.lanes.book.operations.spec import every_request
from mde_spec_core.book import dumps
from mde_spec_core.book.names import collect
from mde_spec_core.book.works import NameKind, NameRequest


def ready(open_book: Any, export: Any, answers: Any = None, **more: Any) -> Any:
    run = open_book(export, answers=answers or {}, **more)

    async def work() -> None:
        await backbone_brief.both(run)
        await backbone_things.write_things(run)
        await backbone_ways.write_ways(run)
        await backbone_operations.write_operations(run)

    asyncio.run(work())
    run.book.names = collect(run.book)
    return run


def ask(run: Any, *rows: tuple[str, NameKind, str], wave: str = "wave 1") -> list[str]:
    first = len(run.book.name_requests) + 1
    requests = [NameRequest(id=f"REQ-{n:03d}", asked_by=s, kind=k, needs=needs, why="It is shown.") for n, (s, k, needs) in enumerate(rows, first)]  # fmt: skip
    got = asyncio.run(answer_requests(run, requests, wave=wave))
    assert [r.answer for r in requests] == [got[r.id] for r in requests]
    return [got[r.id] for r in requests]


def scripted(given: Any) -> OperationsOut:
    if given.task != "requests":
        return baseline(given)
    call: dict[str, Any] = {"sign_in": True, "whose": "their own", "second_call": "the same answer"}
    names = {
        "how long": ("Booking.whichTime", True),
        "free until": ("listBookings.free_until", False),
        "a few words": ("Machine.words", False),
        "move a booking": ("moveBooking", False),
        "somebody reported": ("already_reported", False),
        "the day": ("day.date", False),
        "which day": ("free_times.day", False),
        "being repaired": ("Machine.in_repair", False),
        "a report": ("Report", False),
        "a row": ("time row", False),
        "go back": ("SCR-002.go_back", False),
    }
    lines = [x.split(" ", 1) for x in given.requests.splitlines()]
    return OperationsOut(
        answers=[
            AnswerRow(request=n, name=name, exists=old, because="one word for it")
            for n, rest in lines
            for key, (name, old) in names.items()
            if key in rest
        ],
        outs=[OutRow(call="listBookings", name="free_until", type="moment")],
        calls=[CallRow(name="moveBooking", method="POST", path="/bookings/{booking_id}/move", does="moves it", screens=["SCR-003"], **call)],
        ins=[InRow(call="moveBooking", name="new_time", type="moment")],
        errors=[ErrorRow(call="getMachine", code="already_reported", when="somebody reported it before")],
        new_names=[NewNameRow(name="Report", kind="thing", means="what somebody reported"), NewNameRow(name="day", kind="shared", means="the day one looks at")],
        new_fields=[
            NewFieldRow(owner="Machine", name="words", type="text", means="a few words about it"),
            NewFieldRow(owner="day", name="date", type="date", means="the day"),
            NewFieldRow(owner="free_times", name="day", type="date", means="the day to open"),
        ],
        new_states=[NewStateRow(thing="Machine", name="in_repair", means="somebody repairs it", frm="broken", by="SCR-005: Repair")],
    )  # fmt: skip


ROWS: list[tuple[str, NameKind, str]] = [
    ("SCR-003", "field", "how long the booking lasts"),
    ("SCR-001", "field", "until when it is free until"),
    ("SCR-005", "field", "a few words about the damage"),
    ("SCR-003", "operation", "move a booking"),
    ("SCR-006", "error", "somebody reported it already"),
    ("SCR-001", "shared_field", "the day one looks at"),
    ("SCR-001", "param", "which day to open"),
    ("SCR-005", "state", "being repaired"),
    ("SCR-006", "thing", "a report"),
    ("SCR-001", "component", "a row for one time"),
    ("SCR-002", "action", "go back"),
]


def test_every_kind_of_name_gets_its_record(small, open_book):
    run = ready(open_book, small, {OPERATIONS.id: scripted})
    names = ask(run, *ROWS)
    assert names == [
        "Booking.which_time",
        "listBookings.free_until",
        "Machine.words",
        "moveBooking",
        "already_reported",
        "day.date",
        "free_times.day",
        "Machine.in_repair",
        "Report",
        "TimeRow",
        "go_back",
    ]
    book = run.book
    assert all(exists(book, k, n) for (_, k, _), n in zip(ROWS, names, strict=True))
    assert book.operation("listBookings").outs[-1].type == "moment"
    moved = book.operation("moveBooking")
    assert [v.name for v in moved.ins] == ["booking_id", "new_time"] and moved.id
    machine = book.thing("Machine")
    assert machine.moves[-1].to == "in_repair" and "in_repair" in machine.fields[1].choices
    assert book.thing("Report").id == "ENT-901" and book.components[0].used_on == ["SCR-001"]
    added = {n.name for n in book.names if n.added == "wave 1"}
    assert {"Machine.words", "moveBooking", "day.date", "Report"} <= added
    assert not {"Booking.which_time", "listBookings"} & added
    assert [r.answer for r in book.name_requests] == names


def test_two_requests_for_one_thing_get_one_name(small, open_book):
    run = ready(open_book, small, {OPERATIONS.id: scripted})
    before = len(run.ctx.runner.asked)
    a, b = ask(run, ("SCR-005", "field", "a few words"), ("SCR-006", "field", "A few words."))
    assert a == b == "Machine.words"
    given = run.ctx.runner.given[-1]
    assert given.requests.count("REQ-") == 1 and "Machine (ENT-002" in given.things
    assert "Chat between neighbours" in given.settled and "moveBooking" not in given.calls
    # the same wish in a later wave costs nothing
    assert ask(run, ("SCR-001", "field", "a few words"), wave="wave 2") == ["Machine.words"]
    assert len(run.ctx.runner.asked) == before + 1
    assert len([f for f in run.book.thing("Machine").fields if f.name == "words"]) == 1


@pytest.mark.parametrize("answers", [{}, {OPERATIONS.id: lambda g: baseline(g) if g.task != "requests" else OperationsOut()}])  # fmt: skip
def test_nobody_is_left_without_a_name(answers, small, open_book):
    """Without a model, and when an answer names things it writes no record for."""
    run = ready(open_book, small, answers)
    names = ask(run, *ROWS)
    assert all(names) and all(exists(run.book, k, n) for (_, k, _), n in zip(ROWS, names, strict=True))  # fmt: skip
    assert "NEW-" not in dumps(run.book)


def test_an_app_without_anything_still_answers(open_book):
    from evals.spec_book import mock_inputs

    package = mock_inputs.small_package()
    for part in ("features", "things", "open_points", "look_ups", "rules", "messages", "paths"):
        package[part] = []
    for s in package["screens"]:
        s["features"] = []
    run = ready(open_book, mock_inputs.export_with(package))
    run.book.shared = []
    names = ask(run, *ROWS)
    assert all(names) and asyncio.run(answer_requests(run, [], wave="x")) == {}


def test_a_second_version_keeps_the_names_that_were_asked_for(small, open_book):
    first = ready(open_book, small, {OPERATIONS.id: scripted})
    names = ask(first, *ROWS)
    again = ready(open_book, small, {OPERATIONS.id: scripted}, previous=dumps(first.book))
    before = len(again.ctx.runner.asked)
    assert ask(again, *ROWS) == names
    assert len(again.ctx.runner.asked) - before <= 1
    old = {(n.kind, n.name) for n in first.book.names}
    assert old == {(n.kind, n.name) for n in again.book.names}


def test_an_answer_that_leaves_a_request_out_is_asked_again(small, open_book):
    run = ready(open_book, small)
    ask(run, *ROWS[:2])
    given = run.ctx.runner.given[-1]
    assert every_request(given, baseline(given)) == []
    assert every_request(given, OperationsOut()) == ["REQ-001: no name was given", "REQ-002: no name was given"]  # fmt: skip
