"""Step 3a: things, ways and server calls are complete, joined by code, and keep their names when an order runs again."""

from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path
from typing import Any

import pytest

from evals.spec_book import mock_inputs
from mde_spec_agent.lanes.book import backbone_brief as brief
from mde_spec_agent.lanes.book import backbone_operations, backbone_things, backbone_ways, blocks
from mde_spec_agent.lanes.book.backbone_join import one_list, tidy
from mde_spec_agent.lanes.book.backbone_links import Links
from mde_spec_agent.lanes.book.connecting import connect
from mde_spec_agent.lanes.book.operations.mock import handle as calls_baseline
from mde_spec_agent.lanes.book.operations.schema import (  # fmt: skip
    CallRow,
    ErrorRow,
    InRow,
    OperationsOut,
    OutRow,
)
from mde_spec_agent.lanes.book.operations.spec import CALL as OPERATIONS
from mde_spec_agent.lanes.book.operations.spec import calls_hold, every_change, lost_moves
from mde_spec_agent.lanes.book.settle.mock import handle as settle_baseline
from mde_spec_agent.lanes.book.settle.schema import NewRuleRow
from mde_spec_agent.lanes.book.settle.spec import CALL as SETTLE
from mde_spec_agent.lanes.book.step_backbone import REPAIRS
from mde_spec_agent.lanes.book.things.mock import handle as things_baseline
from mde_spec_agent.lanes.book.things.schema import (  # fmt: skip
    ExampleRow,
    FieldRow,
    MoveRow,
    StateRow,
    ThingRow,
    ThingsOut,
)
from mde_spec_agent.lanes.book.things.spec import CALL as THINGS
from mde_spec_agent.lanes.book.things.spec import every_thing
from mde_spec_agent.lanes.book.ways.mock import handle as ways_baseline
from mde_spec_agent.lanes.book.ways.schema import (  # fmt: skip
    HoleRow,
    ParamRow,
    RouteRow,
    SharedFieldRow,
    SharedRow,
    WaysOut,
)
from mde_spec_agent.lanes.book.ways.spec import CALL as WAYS
from mde_spec_agent.lanes.book.ways.spec import every_screen
from mde_spec_core.book import CheckInput, Finding, dumps
from mde_spec_core.book.calculator import wrong_example
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.contract import openapi
from mde_spec_core.book.keys import NOT_IN_KEY
from mde_spec_core.book.names import collect, doubles
from mde_spec_core.book.screens import Action, ScreenWorks
from mde_spec_core.book.standards import ADDED
from mde_spec_core.book.works import Operation, OpError, SharedField, SharedState, Value
from mde_spec_core.contract import validate_openapi

OUTPUTS = Path(__file__).resolve().parents[4] / "evals" / "spec_book" / "packages"


async def backbone(run: Any) -> None:
    await brief.both(run)
    await backbone_things.write_things(run)
    await backbone_ways.write_ways(run)
    await backbone_operations.write_operations(run)


def go(run: Any, work: Any = backbone) -> Any:
    asyncio.run(work(run))
    return run


def real(name: str):
    return json.loads((OUTPUTS / f"{name}.json").read_text(encoding="utf-8"))


def every_name_holds(book) -> None:
    """What the joining promises: every reference points at a record that exists, nothing stands twice."""
    names = {t.name: {f.name for f in t.fields} for t in book.things}
    calls = {o.name for o in book.operations}
    screens = {b.id for b in book.briefs}
    assert doubles(collect(book)) == []
    for t in book.things:
        assert t.fields[0].name == "id" and set(t.screens) <= screens
        assert all(f.refers_to in ("", *names) for f in t.fields)
        assert {m.to for m in t.moves} | {m.frm for m in t.moves if m.frm} <= {s.name for s in t.states}  # fmt: skip
        assert sum(s.start for s in t.states) == (1 if t.states else 0)
    for o in book.operations:
        assert set(o.reloads) <= calls and set(o.screens) <= screens
        for v in (*o.ins, *o.outs):
            head, _, last = v.ref.partition(".")
            assert not v.ref or last in names[head], v.ref
    assert len({(o.method, o.path) for o in book.operations}) == len(book.operations)
    assert len({r.path for r in book.routes}) == len(book.routes)
    assert validate_openapi(openapi(book)) is None
    meanings = {(e.code, e.when, e.status) for o in book.operations for e in o.errors}
    assert len(meanings) == len({m[0] for m in meanings})


# ------------------------------------------------------------------------------------------------------- without a model
@pytest.mark.parametrize("name", ["small", "small-moving", "medium-bakery", "big"])
def test_without_a_model_every_thing_and_screen_has_its_record(name: str, small, open_book):
    export = small if name == "small" else mock_inputs.big(60) if name == "big" else real(name)
    run = go(open_book(export))
    book = run.book
    every_name_holds(book)
    assert book.flags == []
    assert [t.id for t in book.things] == [t.id for t in run.package.things]
    assert [r.id for r in book.routes] == [b.id for b in book.briefs]
    for t in run.package.things:
        lines = [x.id for x in book.lines if x.record == t.id and x.kind == "detail"]
        fields = book.thing(t.id).fields  # type: ignore[union-attr]
        assert set(lines) <= {n for f in fields for n in f.from_lines}
    unused = [f.where for f in run_checks(CheckInput(book=book), [1]) if f.where.startswith("ENT")]
    assert unused == []
    assert len([x for x in book.everywhere if x.reason != ADDED]) == 8  # the writer's eight topics
    assert {"EVW.lists", "EVW.forms"} <= {x.id for x in book.everywhere}  # and what code adds
    assert dumps(go(open_book(export)).book) == dumps(book)


def test_an_empty_package_part_breaks_nothing(open_book):
    package = mock_inputs.small_package()
    for part in ("features", "things", "open_points", "look_ups", "rules", "messages", "paths"):
        package[part] = []
    for s in package["screens"]:
        s["features"] = []
    run = go(open_book(mock_inputs.export_with(package)))
    assert run.book.things == [] and len(run.book.routes) == 6 and run.book.flags == []


# ------------------------------------------------------------------------------------------------------ a good backbone
def good_things(given) -> ThingsOut:
    """The way a good writer answers for the small app."""
    out = things_baseline(given)
    out.things = [
        ThingRow(thing="ENT-001", name="Booking", means="One machine for one time of one flat.", lives="server", whose="Everybody reads all, each person changes their own."),
        ThingRow(thing="ENT-002", name="Machine", means="One machine of the house.", lives="server", whose="Everybody reads, the caretaker changes."),
        ThingRow(thing="ENT-003", name="Neighbour", means="Somebody of the house.", lives="server", whose="Each person their own."),
    ]  # fmt: skip
    out.fields = [
        FieldRow(thing="ENT-001", name="machine", type="reference", refers_to="ENT-002", means="the machine", required=True, written_by="neighbour when booking", from_lines=["ENT-001.detail.1"]),
        FieldRow(thing="ENT-001", name="begins_at", type="moment", means="when the time begins", required=True, written_by="neighbour when booking", from_lines=["ENT-001.detail.2"]),
        FieldRow(thing="ENT-001", name="ends_at", type="moment", means="when it ends", required=True, formula="begins_at + 90", written_by="server", from_lines=["ENT-001.detail.2", "RUL-002"]),
        FieldRow(thing="ENT-001", name="booked_by", type="text", refers_to="ENT-003", means="who booked it", required=True, written_by="server", from_lines=["ENT-001.detail.3"]),
        FieldRow(thing="ENT-002", name="number", type="whole_number", means="its number", required=True, limits="1 to 2", written_by="nobody", from_lines=["ENT-002.detail.1"]),
        FieldRow(thing="ENT-002", name="state", type="text", means="its state", required=True, written_by="server", from_lines=["ENT-002.detail.2"]),
        FieldRow(thing="ENT-003", name="firstName", type="text", means="first name", required=True, limits="1 to 40", written_by="the person", from_lines=["ENT-003.detail.1"]),
        FieldRow(thing="ENT-003", name="flat_number", type="whole_number", means="flat", required=True, limits="1 to 24", written_by="the person", from_lines=["ENT-003.detail.2"]),
    ]  # fmt: skip
    out.states = [
        StateRow(thing="ENT-001", name="booked", means="It is theirs.", start=True, from_lines=["ENT-001.state.1"]),
        StateRow(thing="ENT-001", name="given_back", means="The time is free again.", final=True, from_lines=["ENT-001.state.2"]),
        StateRow(thing="ENT-001", name="over", means="It lies behind.", final=True, from_lines=["ENT-001.state.3"]),
        StateRow(thing="ENT-002", name="working", means="Its times can be booked.", start=True, from_lines=["ENT-002.state.1"]),
        StateRow(thing="ENT-002", name="broken", means="Nobody can book it.", from_lines=["ENT-002.state.2"]),
    ]  # fmt: skip
    out.moves = [
        MoveRow(thing="ENT-001", frm="", to="booked", who="a neighbour", by="SCR-002: Book it", others_see="the flat number", from_lines=["ENT-001.state.1"]),
        MoveRow(thing="ENT-001", frm="booked", to="given back", who="the neighbour", by="SCR-003: Give it back", from_lines=["ENT-001.state.2"]),
        MoveRow(thing="ENT-001", frm="booked", to="over", who="the server", by="time: when the time has ended", from_lines=["ENT-001.state.3"]),
        MoveRow(thing="ENT-002", frm="", to="working", who="nobody", by="outside: the machine is there from the start", from_lines=["ENT-002.state.1"]),
        MoveRow(thing="ENT-002", frm="working", to="broken", who="the caretaker", by="SCR-005: Broken", message="MSG-002", from_lines=["ENT-002.state.2"]),
        MoveRow(thing="ENT-002", frm="broken", to="working", who="the caretaker", by="SCR-005: Working", message="MSG-999", from_lines=["ENT-002.state.1"]),
    ]  # fmt: skip
    asked = given.examples_for
    out.examples = [
        ExampleRow(rule="RUL-002", formula="8 * 90 / 60", inputs=[], expected="12", text="8 times of 90 minutes are 12 hours, from 8 to 20."),
        ExampleRow(rule="RUL-001", text="With two times ahead a third one is not possible."),
    ]  # fmt: skip
    out.examples = [e for e in out.examples if e.rule in asked]
    return out


def test_details_become_typed_fields_and_code_adds_what_every_thing_has(small, open_book):
    run = open_book(small, answers={THINGS.id: good_things})
    go(run, backbone_things.write_things)
    booking, machine, neighbour = run.book.things
    fields = {f.name: f for f in booking.fields}
    assert list(fields) == ["id", "state", "machine", "begins_at", "ends_at", "booked_by"]
    assert fields["state"].choices == ["booked", "given_back", "over"]
    assert (fields["booked_by"].type, fields["booked_by"].refers_to) == ("reference", "Neighbour")
    assert fields["machine"].refers_to == "Machine" and fields["machine"].id == "ENT-001.machine"
    assert fields["machine"].origin == "said" and fields["ends_at"].from_lines[-1] == "RUL-002"
    assert machine.fields[1].from_lines == ["ENT-002.detail.2"]  # the row "state" of the answer
    assert neighbour.fields[1].name == "first_name"
    assert [(m.id, m.frm, m.to) for m in booking.moves][1] == ("ENT-001.move.2", "booked", "given_back")  # fmt: skip
    assert [m.message for m in machine.moves] == ["", "MSG-002", ""]
    assert booking.how_many == "up to 16 a day" and booking.states[1].label == "given back"
    assert "SCR-002" in booking.screens
    rule = next(r for r in run.book.rules if r.id == "RUL-002")
    assert rule.example.expected == "12" and wrong_example(rule.example) == ""
    every_name_holds(run.book)


def test_a_thing_only_the_phone_needs_is_shared_state(small, open_book):
    def on_phone(given):
        out = good_things(given)
        out.things[0].lives = "phone"
        return out

    run = open_book(small, answers={THINGS.id: on_phone})
    go(run)
    assert [t.id for t in run.book.things] == ["ENT-002", "ENT-003"]
    shared = {s.name: s for s in run.book.shared}
    assert set(shared) == {"booking", "me"} and shared["booking"].id == "SHD-01"
    assert [f.refers_to for f in shared["booking"].fields][:1] == ["Machine"]
    assert not [f for f in run_checks(CheckInput(book=run.book), [1]) if f.where[:3] == "ENT"]


def test_a_lost_detail_comes_back_and_many_are_asked_again(small, open_book):
    def forgets(given):
        out = good_things(given)
        out.fields = [f for f in out.fields if f.name != "firstName"]
        return out

    run = open_book(small, answers={THINGS.id: forgets})
    go(run, backbone_things.write_things)
    person = run.book.thing("ENT-003")
    assert person is not None and [f.from_lines for f in person.fields][-1] == ["ENT-003.detail.1"]
    given = run.ctx.runner.given[-1]
    assert every_thing(given, good_things(given)) == []
    empty = every_thing(given, ThingsOut())
    assert "ENT-001: a row in things is missing" in empty and "ENT-001.detail.1" in empty[-1]


def good_ways(given):
    asked = given.write_for
    out = ways_baseline(given.model_copy(update={"write_for": [], "stands": ""}))
    rows = {r.screen: r for r in out.routes}
    rows["SCR-002"] = RouteRow(screen="SCR-002", name="timeShow", path="/times/{machineId}/:begins_at", sign_in="needed", works_on=["me", "nothing"], when_missing="SCR-001 opens.", back="SCR-001, the day stays.", from_lines=["SCR-002"])  # fmt: skip
    rows["SCR-006"].path = rows["SCR-005"].path  # two screens at one address
    out.routes = [r for r in rows.values() if not asked or r.screen in asked]
    out.params = [ParamRow(screen="SCR-002", name="begins_at", type="moment", means="the time")]
    out.shared = [
        SharedRow(name="me", means="who is signed in", kept="until signing out", written_by=["SCR-004"], read_by=["SCR-001", "SCR-999"], emptied_when=["signing out"], from_lines=["FTR-002"]),
        SharedRow(name="Day", means="the day one looks at", kept="until the app is closed", written_by=["SCR-001"], read_by=["SCR-001", "SCR-002"], emptied_when=["the app is closed"], from_lines=["SCR-001.shows.1"]),
    ]  # fmt: skip
    out.shared_fields = [
        SharedFieldRow(
            shared="me", name="id", type="reference", refers_to="Person", means="the person"
        ),  # fmt: skip
        SharedFieldRow(shared="Day", name="date", type="date", means="the day"),
    ]
    out.holes = [
        HoleRow(hole="H1", from_screen="SCR-001", button="Type the code", to="SCR-004", decision="Whoever is not signed in gets there from Free times.", reason="Booking needs a person."),
        HoleRow(hole="H2", from_screen="SCR-005", to="", decision="Working stays on the screen.", reason="The caretaker goes on with the next machine."),
        HoleRow(hole="H9", decision="nothing", reason="no such hole"),
    ]  # fmt: skip
    return out


def test_every_screen_has_an_address_and_holes_are_decided(small, open_book):
    run = open_book(small, answers={WAYS.id: good_ways})
    go(run)
    routes = {r.id: r for r in run.book.routes}
    time = routes["SCR-002"]
    assert (time.name, time.path) == ("time_show", "/times/:machine_id/:begins_at")
    assert [(p.name, p.type) for p in time.needs] == [("begins_at", "moment"), ("machine_id", "id")]
    assert time.works_on == ["me"] and time.who == ["ROL-001"]
    assert time.opened_from == ["SCR-001"]
    assert len({r.path for r in routes.values()}) == 6 and routes["SCR-006"].path == "/machines/006"
    assert routes["SCR-004"].opened_from == ["SCR-001"]  # by the decision about the hole
    assert "MSG-002" in routes["SCR-005"].from_outside
    assert routes["SCR-001"].from_outside == ["first opening"]
    assert (routes["SCR-003"].main_place, routes["SCR-003"].main_for) == (2, ["ROL-001"])
    gaps = [d for d in run.book.decisions if d.kind == "gap"]
    assert [d.about for d in gaps] == [["SCR-001", "SCR-004"], ["SCR-005"]]
    assert "SCR-005.action.2" in gaps[1].from_lines and gaps[0].origin == "decided"
    me, day = run.book.shared
    assert (me.id, me.name, me.read_by, day.name) == ("SHD-01", "me", ["SCR-001"], "day")
    assert me.fields[0].refers_to == "Person"
    given = next(g for g in run.ctx.runner.given if type(g).__name__ == "WaysIn")
    assert "H1: No button and no message opens SCR-004" in given.holes and given.write_for == []
    assert every_screen(given, good_ways(given)) == []
    worse = good_ways(given)
    worse.routes, worse.shared, worse.everywhere = worse.routes[1:], [], worse.everywhere[1:]
    assert len(every_screen(given, worse)) == 4


def test_ways_that_are_cut_off_come_back_in_halves(small, open_book):
    from mde_spec_agent.calls.base import Truncated

    def cut(given):
        if not given.write_for:
            raise Truncated("too long")
        return good_ways(given) if given.whole_app else ways_baseline(given)

    run = go(open_book(small, answers={WAYS.id: cut}))
    assert [r.id for r in run.book.routes] == [f"SCR-00{n}" for n in range(1, 7)]
    assert [s.name for s in run.book.shared] == ["me", "day"]
    assert len([x for x in run.book.everywhere if x.reason != ADDED]) == 8
    every_name_holds(run.book)


def good_calls(given) -> OperationsOut:
    if "Booking (ENT-001" not in given.things:
        return calls_baseline(given)
    call: dict[str, Any] = {"whose": "The server compares the person.", "second_call": "same"}
    call["sign_in"] = True
    return OperationsOut(
        calls=[
            CallRow(name="listTimes", method="GET", path="/days/{day}/times", does="all times of a day", screens=["SCR-001", "SCR-002"], live="every 20 seconds", from_lines=["SCR-001.shows.2"], **call),
            CallRow(name="book_time", method="POST", path="/bookings/", does="books a time", who=["ROL-001"], screens=["SCR-002"], reloads=["listTimes", "listNothing"], rules=["RUL-001"], moves=["ENT-001.move.1"], from_lines=["SCR-002.action.1"], **call),
            CallRow(name="giveBack", method="DELETE", path="/bookings/:booking_id", does="gives it back", screens=["SCR-003"], rules=["RUL-003"], moves=["ENT-001.move.2"], from_lines=["SCR-003.action.1"], **call),
            CallRow(name="verifyCode", method="POST", path="/auth/code/verify", does="opens the app", screens=["SCR-004"], whose="", sign_in=False, second_call="same"),
        ],
        ins=[
            InRow(call="book_time", name="machine", type="text", ref="ENT-002.id"),
            InRow(call="book_time", name="begins_at", type="text", ref="booking.beginsAt"),
        ],
        outs=[
            OutRow(call="listTimes", name="begins_at", type="moment", of="times", ref="Booking.begins_at"),
            OutRow(call="listTimes", name="flat_number", type="text", of="times", required=False, ref="Neighbour.shoe_size"),
            OutRow(call="book_time", name="booking", type="reference", ref="Booking"),
            OutRow(call="book_time", name="left", type="whole_number", with_error="TooMany"),
            OutRow(call="book_time", name="until", type="time", with_error="nobody_wrote_it"),
        ],
        errors=[
            ErrorRow(call="book_time", code="TooMany", when="two times ahead already (RUL-001)"),
            ErrorRow(call="giveBack", code="too_late", when="less than an hour before it begins"),
            ErrorRow(call="giveBack", code="not_found", when="gone", status=410),
        ],
    )  # fmt: skip


def test_calls_are_joined_and_every_name_in_them_exists(small, open_book):
    run = open_book(small, answers={THINGS.id: good_things, OPERATIONS.id: good_calls})
    go(run)
    every_name_holds(run.book)
    calls = {o.name: o for o in run.book.operations}
    book = calls["bookTime"]
    assert (book.id, book.path, book.reloads) == ("OP-02", "/bookings", ["listTimes"])
    assert [(v.name, v.type, v.ref) for v in book.ins] == [("machine", "id", "Machine.id"), ("begins_at", "moment", "Booking.begins_at")]  # fmt: skip
    assert [(e.code, e.status) for e in book.errors] == [("too_many", 409), ("signed_out", 401)]
    assert [(v.name, v.with_error) for v in book.outs] == [("booking", ""), ("left", "too_many"), ("until", "")]  # fmt: skip
    assert "left: whole_number (only with too_many)" in blocks.operation_text(book)
    times = calls["listTimes"]
    assert [v.name for v in times.ins] == ["day"]
    assert [(v.of, v.name, v.ref) for v in times.outs] == [("", "times", ""), ("times", "begins_at", "Booking.begins_at"), ("times", "flat_number", "")]  # fmt: skip
    gone = next(e for e in calls["giveBack"].errors if e.code == "not_found")
    assert (gone.status, gone.when) == (404, "it does not exist any more")
    assert calls["verifyCode"].outs and "refreshSession" in calls and "registerDevice" in calls
    rules = {r.id: r.operations for r in run.book.rules}
    assert rules["RUL-001"] == ["bookTime"] and rules["RUL-003"] == ["giveBack"]
    assert "ENT-001.state.1" in book.from_lines
    shown = blocks.names_text(run.book, ["SCR-002"])
    assert "bookTime POST /bookings" in shown and "giveBack" not in shown


def test_a_change_of_state_without_a_call_gets_one(small, open_book):
    def forgets(given):
        out = good_calls(given)
        out.calls = [c for c in out.calls if c.name != "giveBack"]
        out.errors = [e for e in out.errors if e.call != "giveBack"]
        return out

    run = go(open_book(small, answers={THINGS.id: good_things, OPERATIONS.id: forgets}))
    plain = run.book.operation("giveBackBooking")
    assert plain is not None and plain.screens == ["SCR-003"] and "ENT-001.state.2" in plain.from_lines  # fmt: skip
    given = next(g for g in run.ctx.runner.given if type(g).__name__ == "OperationsIn")
    assert every_change(given, OperationsOut())[0].count("ENT-") == 4
    assert every_change(given, calls_baseline(given)) == []
    lonely = OperationsOut(outs=[OutRow(call="readAll", name="x", type="text")])
    assert "readAll" in calls_hold(given, lonely)[0] and calls_hold(given, good_calls(given)) == []


def test_the_writer_of_calls_reads_the_values_of_a_shared_choice() -> None:
    """Two writers of server calls guessed the values of a choice that the map had only described."""
    rows = [
        SharedField(name="kind", type="choice", means="failed or removed", choices=["failed", "removed"]),
        SharedField(name="tick", type="choice", means="collected or taken_back."),
        SharedField(name="note", means="what was typed"),
    ]  # fmt: skip
    text = backbone_operations._shared_text([SharedState(id="SHD-01", name="report", means="What is missing.", fields=rows)])  # fmt: skip
    assert text == "report: What is missing. kind choice (failed | removed), tick choice (collected or taken_back), note text"  # fmt: skip


@pytest.mark.parametrize("name", ["small-moving", "medium-bakery"])
def test_every_change_a_button_makes_is_asked_of_the_order_with_that_button(open_book, name):
    """The writer of the orders was asked for a call that belongs to a screen it did not have: it could only refuse or
    invent. The order that has the screen never heard of the change."""
    path = Path(__file__).parents[4] / "evals/spec_book/packages" / f"{name}.json"
    run = go(open_book(json.loads(path.read_text(encoding="utf-8"))))
    links, asked = Links(run), []
    for things, screens in links.areas(run.limits.portions.operations_things):
        given = backbone_operations._area_in(run, links, things, screens)
        mine = lost_moves(given, OperationsOut())
        assert {screen for _, _, screen, _ in mine} <= set(screens)
        assert every_change(given, calls_baseline(given)) == []
        asked += [n for n, *_ in mine]
    known = set(links.screens)
    made = [m.id for t in run.book.things for m in t.moves if m.by.partition(":")[0] in known]
    assert sorted(asked) == sorted(made) and len(asked) > 5


def test_only_one_order_writes_the_calls_for_accounts_and_the_others_know(open_book):
    """Two writers each invented a call that tells the server whether this phone lets messages through."""
    export = json.loads((OUTPUTS / "medium-bakery.json").read_text(encoding="utf-8"))
    run = go(open_book(export))
    asked = [g for g in run.ctx.runner.given if type(g).__name__ == "OperationsIn"]
    assert len(asked) > 2
    assert sum("registerDevice" in g.standard for g in asked) == 1
    assert all(("registerDevice" in g.standard) != ("registerDevice" in g.taken) for g in asked)
    assert [o.name for o in run.book.operations].count("registerDevice") == 1


def test_what_is_old_afterwards_also_names_the_calls_of_other_writers(small, open_book):
    """Two orders of server calls are written at the same time and do not see each other."""

    def one_thing(given):
        out = good_calls(given)
        for c in out.calls:
            c.reloads = ["Booking", "listNothing"] if c.name == "book_time" else []
        out.calls.append(out.calls[0].model_copy(update={"name": "listOthers", "path": "/others", "from_lines": ["ENT-001"]}))  # fmt: skip
        out.outs.append(OutRow(call="listOthers", name="people", type="reference", many=True, ref="Neighbour.id"))  # fmt: skip
        return out

    run = go(open_book(small, answers={THINGS.id: good_things, OPERATIONS.id: one_thing}))
    calls = {o.name: o for o in run.book.operations}
    assert "listTimes" in calls["bookTime"].reloads and "listTimes" in calls["giveBack"].reloads
    assert not {"listOthers", "listNothing", "Booking"} & {*calls["bookTime"].reloads, *calls["giveBack"].reloads}  # fmt: skip
    every_name_holds(run.book)


def _op(name: str, method: str, path: str, **more: Any) -> Operation:
    return Operation(id="", name=name, method=method, path=path, does=name, **more)  # type: ignore[arg-type]


def test_one_address_is_one_call_and_one_name_is_one_call():
    a = [
        _op("listItems", "GET", "/items", screens=["SCR-101"], outs=[Value(name="items")]),
        _op("addItem", "POST", "/items", reloads=["listItems"]),
    ]
    b = [
        _op("getItems", "GET", "/items", screens=["SCR-102"], outs=[Value(name="items"), Value(name="more")]),
        _op("addItem", "POST", "/houses/{house_id}/shelves", reloads=["getItems"]),
        _op("getItem", "GET", "/items/{id}"),
    ]  # fmt: skip
    old = [_op("showItem", "GET", "/items/{item_id}")]
    rows = one_list([a, b], old)
    assert [o.name for o in rows] == ["listItems", "addItem", "addItemShelves", "showItem"]
    assert rows[0].screens == ["SCR-101", "SCR-102"]
    assert [v.name for v in rows[0].outs] == ["items", "more"]
    assert rows[2].reloads == ["listItems"]


def test_one_address_has_one_name_for_its_value(small, open_book):
    book = go(open_book(small)).book
    book.operations = [
        _op("getItem", "GET", "/items/{item_id}", ins=[Value(name="item_id")]),
        _op("dropItem", "DELETE", "/items/{id}", ins=[Value(name="id"), Value(name="why")]),
    ]
    tidy(book)
    assert [o.path for o in book.operations] == ["/items/{item_id}"] * 2
    assert [v.name for v in book.operations[1].ins] == ["item_id", "why"]


def test_one_code_means_the_same_everywhere(small, open_book):
    book = go(open_book(small)).book
    book.operations = [
        _op("one", "GET", "/a", errors=[OpError(code="full", when="no room is left")]),
        _op("two", "GET", "/b", errors=[OpError(code="full", when="another sentence", status=400)]),
    ]
    tidy(book)
    first, second = (next(e for e in o.errors if e.code == "full") for o in book.operations)
    assert first == second and second.status == 409


# ------------------------------------------------------------------------------------------------------ a second version
GOOD = {THINGS.id: good_things, WAYS.id: good_ways, OPERATIONS.id: good_calls}


def test_a_change_keeps_every_name_and_every_record_it_does_not_touch(small, open_book):
    first = go(open_book(small, answers=GOOD)).book
    text = json.dumps(small).replace("which flat", "which flat, and since when it is theirs")

    def other_words(given):
        out = good_things(given)
        for f in out.fields:
            f.name, f.means = f"{f.name}_x", f"{f.means}, said differently"
        out.things[0].name, out.things[0].whose = "Reservation", "said differently"
        for s in out.states:
            s.name = f"{s.name}_x"
        for m in out.moves:
            m.frm, m.to = (f"{m.frm}_x" if m.frm else ""), f"{m.to.replace(' ', '_')}_x"
        return out

    def other_ways(given):
        out = good_ways(given)
        for r in out.routes:
            r.name, r.path = f"{r.name}_x", f"/x{r.path}"
        return out

    run = open_book(json.loads(text), answers={**GOOD, THINGS.id: other_words, WAYS.id: other_ways}, previous=dumps(first))  # fmt: skip
    book = go(run).book
    assert [(n.kind, n.name) for n in collect(book)] == [(n.kind, n.name) for n in collect(first)]
    assert book.things[1:] == first.things[1:] and book.routes == first.routes
    now, was = book.things[0], first.things[0]
    assert [a.name for a, b in zip(now.fields, was.fields, strict=True) if a != b] == ["booked_by"]
    assert now.states == was.states and now.moves == was.moves
    assert [o.id for o in book.operations] == [o.id for o in first.operations]
    assert book.shared == first.shared and book.everywhere == first.everywhere


def test_a_move_keeps_its_number_after_its_button_was_found(small, open_book):
    """The first book says "SCR-002: Book it" until that sheet stands, then the number of the button. Written anew, all
    these moves got new numbers."""
    first = go(open_book(small, answers=GOOD)).book
    thing = next(t for t in first.things if any(m.by.startswith("SCR-") for m in t.moves))
    move = next(m for m in thing.moves if m.by.startswith("SCR-"))
    screen, _, label = move.by.partition(": ")
    first.works.append(
        ScreenWorks(
            id=screen,
            job="It is booked.",
            first_question="Can I have it?",
            actions=[Action(id=f"{screen}.other_key", label=label, does="It is booked.")],
        )
    )
    was = {m.id: (m.frm, m.to) for m in thing.moves}
    connect(first)
    assert move.by == f"{screen}.other_key"
    run = open_book(small, answers=GOOD, previous=dumps(first))
    run.same_version = False  # the prompts changed: everything is written anew
    book = go(run).book
    assert {m.id: (m.frm, m.to) for t in book.things if t.id == thing.id for m in t.moves} == was


def test_the_same_package_again_gives_every_call_the_same_to_read(small, open_book):
    """A later step writes into records of an earlier one (the examples of the rules). A call that then read something else
    than the first time would be paid twice, although nothing changed."""

    def spying(into):
        def things(given):
            into.append(given.model_dump(exclude=set(NOT_IN_KEY)))
            out = good_things(given)
            for r in re.findall(r"RUL-9\d+", given.rules):
                out.examples.append(
                    ExampleRow(rule=r, text="At 19:59 it is taken, at 20:00 no longer.")
                )
            return out

        return {**GOOD, SETTLE.id: with_a_rule, THINGS.id: things}

    def with_a_rule(given):
        out = settle_baseline(given)
        line = re.findall(r"SCR-\d+\.shows\.\d+", given.screens)[0]
        out.rules.append(NewRuleRow(text="A time that is taken cannot be booked again.", screens=[line[:7]], from_lines=[line], origin="decided", reason="Two would come."))  # fmt: skip
        return out

    one, two = [], []
    first = go(open_book(small, answers=spying(one))).book
    own = [r for r in first.rules if int(r.id[4:]) >= 900]
    assert own and any(r.example.text for r in own)
    second = go(open_book(small, answers=spying(two), previous=dumps(first))).book
    assert one == two
    assert [r.example for r in second.rules] == [r.example for r in first.rules]


@pytest.mark.parametrize("line", ["RUL-001", "ENT-001.state.1", "SCR-001.shows.1", "OFFLINE.way.1"])
def test_a_rule_spec_wrote_reaches_the_data_sheet_whatever_it_rests_on(small, open_book, line):
    """The rule "the server checks every change again" rested on rules and screens only, and neither the things nor the
    server calls ever saw it."""

    def with_a_rule(given):
        out = settle_baseline(given)
        out.rules.append(NewRuleRow(text="The server looks again when a change arrives.", from_lines=[line], origin="decided", reason="Two would come."))  # fmt: skip
        return out

    book = go(open_book(small, answers={**GOOD, SETTLE.id: with_a_rule}), brief.both)
    own = [r.id for r in book.book.rules if int(r.id[4:]) >= 900]
    links = Links(book)
    assert own and set(own) <= set(links.rules_of_things(links.things))


# ------------------------------------------------------------------------------------------------------------- repairs
def test_what_a_check_found_wrong_is_written_again_and_nothing_else(small, open_book):
    run = go(open_book(small, answers=GOOD))
    before = run.book.model_copy(deep=True)

    def repaired(given):
        out = good_things(given)
        assert given.faults and "ENT-002: nobody" in given.faults[0]
        out.things = [t for t in out.things if t.thing in given.things]
        out.fields = [f for f in out.fields if f.thing == "ENT-002"]
        out.fields[0].limits = "1 to 9"
        out.states = [s for s in out.states if s.thing == "ENT-002"]
        out.moves = [m for m in out.moves if m.thing == "ENT-002"]
        return out

    run.ctx.runner.answers = {**GOOD, THINGS.id: repaired}  # type: ignore[attr-defined]
    wrong = Finding(check=5, where="ENT-002", what="nobody brings it back.", order="things:ENT-002")
    asyncio.run(REPAIRS["things"](run, [wrong]))
    assert run.book.things[1].fields[2].limits == "1 to 9"
    assert [run.book.things[n] for n in (0, 2)] == [before.things[n] for n in (0, 2)]

    def way(given):
        assert given.write_for == ["SCR-003"] and not given.whole_app
        return good_ways(given).model_copy(update={"routes": [RouteRow(screen="SCR-003", name="other", path="/my-times", sign_in="needed", when_missing="x", back="SCR-001")]})  # fmt: skip

    run.ctx.runner.answers = {WAYS.id: way}  # type: ignore[attr-defined]
    dead = Finding(check=4, where="SCR-003", what="back says nothing.", order="ways:SCR-003")
    asyncio.run(REPAIRS["ways"](run, [dead]))
    route = run.book.route("SCR-003")
    assert (route.name, route.back) == ("my_times", "SCR-001")
    assert [r for r in run.book.routes if r.id != "SCR-003"] == [r for r in before.routes if r.id != "SCR-003"]  # fmt: skip

    def call(given):
        assert "giveBack DELETE" in given.calls and given.faults
        # it answers with the whole call, so it has to see the whole call, and only this one
        whole = next(o for o in run.book.operations if o.name == "giveBack")
        assert (
            f"second_call: {whole.second_call}" in given.now and "name: listItems" not in given.now
        )
        out = good_calls(given)
        return OperationsOut(calls=[c for c in out.calls if c.name == "giveBack"], errors=[ErrorRow(call="giveBack", code="too_late", when="an hour before")])  # fmt: skip

    run.ctx.runner.answers = {OPERATIONS.id: call}  # type: ignore[attr-defined]
    bare = Finding(check=6, where="giveBack", what="It has too few errors.", order="operations:giveBack")  # fmt: skip
    asyncio.run(REPAIRS["operations"](run, [bare]))
    now = run.book.operation("giveBack")
    assert now is not None and now.id == "OP-03" and now.errors[0].when == "an hour before"
    assert len(run.book.operations) == len(before.operations)


def test_whoever_mends_a_fact_or_a_decision_sees_what_stands(small, open_book):
    """The answer takes the place of what stood: who does not see it, writes the rest anew as well, and other words."""
    run = go(open_book(small))
    first = run.book.briefs[0].facts[0]
    asyncio.run(REPAIRS["loosen"](run, [Finding(check=2, where=first.id, what="wrong.", order="loosen")]))  # fmt: skip
    facts = run.ctx.runner.given[-1]  # type: ignore[attr-defined]
    assert f"{first.id} ({first.topic}): {first.text}" in facts.now
    made = run.book.decisions[0]
    asyncio.run(REPAIRS["settle"](run, [Finding(check=2, where=made.id, what="wrong.", order="settle")]))  # fmt: skip
    settled = run.ctx.runner.given[-1]  # type: ignore[attr-defined]
    assert "It stands so now:" in settled.faults[0] and made.decision in settled.faults[0]


def test_a_wrong_shared_state_is_mended_alone(small, open_book):
    """The critic found that the name book says something else than a decision: only that row is written again, the writer
    sees it as it stands, no route is asked for, and fields nobody spoke of stay."""
    run = go(open_book(small, answers=GOOD))
    before = run.book.model_copy(deep=True)
    seen: list[Any] = []

    def mended(given):
        seen.append(given)
        return WaysOut(
            shared=[SharedRow(name="day", means="the day one looks at", kept="on this phone, also when the app is closed", written_by=[], read_by=[], emptied_when=["the day is over"], from_lines=["SCR-001.shows.1"])],
            shared_fields=[SharedFieldRow(shared="day", name="seen_at", type="moment", means="when it was chosen")],
        )  # fmt: skip

    run.ctx.runner.answers = {WAYS.id: mended}  # type: ignore[attr-defined]
    two = Finding(check=7, where="day", what="Is day kept when the app is closed, as DEC-801 says?", order="ways:day")  # fmt: skip
    asyncio.run(REPAIRS["ways"](run, [two]))
    given = seen[0]
    assert given.write_for == [] and given.whole_app and "- name: day" in given.stands
    assert "- name: me" not in given.stands and every_screen(given, mended(given)) == []
    assert every_screen(given, WaysOut(routes=good_ways(given).routes[:1])) != []
    assert run.book.routes == before.routes and run.book.everywhere == before.everywhere
    old, new = (next(s for s in b.shared if s.name == "day") for b in (before, run.book))
    assert (new.id, new.kept) == (old.id, "on this phone, also when the app is closed")
    assert [f.name for f in new.fields] == [*(f.name for f in old.fields), "seen_at"]
    assert (new.written_by, new.read_by) == (old.written_by, old.read_by)
    assert [s for s in run.book.shared if s.name != "day"] == [s for s in before.shared if s.name != "day"]  # fmt: skip
