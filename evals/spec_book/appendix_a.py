"""Appendix A of prompt 16 as records: one screen in full, the depth the owner expects from every main screen.

Written by hand. It is a fixture and the first small case; it is **never** shown to a writer or to anybody who plays the
model. ``python -m evals.spec_book.appendix_a`` writes the JSON the tests of ``mde_spec_core`` read.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from mde_compass_intake.book_package import read_book_package
from mde_spec_agent.lanes.book.sorting import fill_from_package
from mde_spec_core.book import Book, Line, dumps
from mde_spec_core.book import looks as lk
from mde_spec_core.book import screens as sc
from mde_spec_core.book import works as wk

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = ROOT / "docs/compass/outputs/stand-in-package-medium-bakery.json"
FIXTURE = ROOT / "packages/spec-core/tests/fixtures/book/appendix-a.json"
S = "SCR-003"
SCREENS = (
    "SCR-001",
    "SCR-002",
    S,
    "SCR-004",
    "SCR-005",
    "SCR-006",
    "SCR-007",
    "SCR-008",
    "SCR-010",
)


def A(*lines: str, mark: str = "usual") -> dict[str, Any]:
    return {"origin": "approved", "mark": mark, "from_lines": list(lines)}


def D(reason: str, *lines: str) -> dict[str, Any]:
    return {"origin": "decided", "reason": reason, "from_lines": list(lines)}


def SAID(*lines: str) -> dict[str, Any]:
    return {"origin": "said", "from_lines": list(lines)}


def _base() -> Book:
    book = Book()
    package = read_book_package(json.loads(PACKAGE.read_text(encoding="utf-8"))["brief"])
    assert package is not None
    fill_from_package(book, package)
    book.briefs = [b for b in book.briefs if b.id in SCREENS]
    book.paths = [p for p in book.paths if p.id == "FLW-002"]
    book.rules = [r for r in book.rules if S in r.screens]
    book.messages = [m for m in book.messages if m.id in ("MSG-001", "MSG-005")]
    keep = {
        S,
        "ENT-001",
        "FLW-002",
        "APP",
        "LOOK",
        "OFFLINE",
        "ROL-004",
        "FTR-004",
        "FTR-012",
        "FTR-015",
    }
    keep |= (
        {r.id for r in book.rules}
        | {m.id for m in book.messages}
        | {p.id for p in book.open_points}
    )
    book.lines = [x for x in book.lines if x.record in keep or x.record.startswith(("WRD", "NIN"))]
    return book


def _names(book: Book) -> None:
    n = wk.Name
    book.names = [
        n(
            kind="thing",
            name="Order",
            owner="ENT-001",
            meaning="what one customer ordered for one morning",
        ),
        *(
            n(kind="field", name=f"Order.{f.name}", owner="ENT-001", meaning=f.means)
            for f in book.things[0].fields
        ),
        *(
            n(kind="state", name=f"Order.{x.name}", owner="ENT-001", meaning=x.means)
            for x in book.things[0].states
        ),
        *(n(kind="route", name=r.name, owner=r.id, meaning=r.path) for r in book.routes),
        *(n(kind="operation", name=o.name, owner=o.id, meaning=o.does) for o in book.operations),
        *(
            n(kind="error", name=e.code, owner=o.id, meaning=e.when)
            for o in book.operations
            for e in o.errors
            if o.name != "getMyOrder" and not (o.name == "checkOrder" and e.code == "day_closed")
        ),
        n(
            kind="shared",
            name="basket",
            owner="SHD-01",
            meaning="the breads chosen and not sent yet",
        ),
        *(
            n(kind="shared_field", name=f"basket.{f.name}", owner="SHD-01", meaning=f.means)
            for f in book.shared[0].fields
        ),
        *(n(kind="action", name=a.id, owner=S, meaning=a.does) for a in book.works[0].actions),
        *(n(kind="component", name=c.name, owner=c.id, meaning=c.job) for c in book.components),
    ]


def _data(book: Book) -> None:
    f, st, mv = wk.DataField, wk.DataState, wk.Move
    book.things = [
        wk.Thing(
            id="ENT-001",
            name="Order",
            label="Order",
            means="what one customer ordered for one morning",
            how_many="about 20 to 80 for one morning",
            whose="a customer sees only their own; owner and helper see all of the bakery",
            fields=[
                f(
                    id="ENT-001.id",
                    name="id",
                    type="id",
                    means="number of the order",
                    written_by="server",
                    **D("every record needs one"),
                ),
                f(
                    id="ENT-001.morning",
                    name="morning",
                    type="date",
                    means="for which morning",
                    written_by="customer when sending",
                    example="2027-01-02",
                    **A("ENT-001.detail.2"),
                ),
                f(
                    id="ENT-001.customer",
                    name="customer",
                    type="reference",
                    refers_to="Person",
                    means="who ordered",
                    written_by="server",
                    **A("ENT-001.detail.1"),
                ),
                f(
                    id="ENT-001.bag_name",
                    name="bag_name",
                    type="text",
                    means="the name on the bag",
                    limits="1 to 40 characters",
                    written_by="server, from the person",
                    example="Anna",
                    **A("ENT-001.detail.1"),
                ),
                f(
                    id="ENT-001.lines",
                    name="lines",
                    type="list",
                    many=True,
                    means="the breads in it, each with number, choice and price",
                    written_by="customer when sending",
                    **A("ENT-001.detail.5"),
                ),
                f(
                    id="ENT-001.total",
                    name="total",
                    type="money",
                    unit="smallest unit",
                    means="sum of number times price",
                    written_by="server",
                    formula="sum(lines.quantity * lines.price)",
                    example="3160",
                    **A("ENT-001.detail.6"),
                ),
                f(
                    id="ENT-001.send_id",
                    name="send_id",
                    type="id",
                    means="made once per try to order, so that a second try is recognised",
                    written_by="the app",
                    **D("without it a lost answer could make a second order"),
                ),
            ],
            states=[
                st(
                    id="ENT-001.sent",
                    name="ordered",
                    label="Ordered",
                    means="it has reached the bakery",
                    start=True,
                    **A("ENT-001.state.1"),
                ),
                st(
                    id="ENT-001.collected",
                    name="collected",
                    label="Collected",
                    means="it was handed over",
                    final=True,
                    **A("ENT-001.state.2"),
                ),
                st(
                    id="ENT-001.cancelled",
                    name="cancelled",
                    label="Cancelled",
                    means="the customer took it back in time",
                    final=True,
                    **A("ENT-001.state.3"),
                ),
            ],
            moves=[
                mv(
                    id="ENT-001.move.1",
                    to="ordered",
                    who="customer",
                    by="SCR-003.send_order",
                    others_see="My breads counts it at once; both lists show it",
                    message="MSG-005",
                    **A("ENT-001.state.1"),
                ),
                mv(
                    id="ENT-001.move.2",
                    frm="ordered",
                    to="collected",
                    who="owner or helper",
                    by="SCR-016.collected",
                    **A("ENT-001.state.2"),
                ),
                mv(
                    id="ENT-001.move.3",
                    frm="ordered",
                    to="cancelled",
                    who="customer",
                    by="SCR-007.cancel_order",
                    **A("ENT-001.state.3"),
                ),
            ],
            **A("ENT-001", mark="guess"),
        )
    ]
    sf = wk.SharedField
    book.shared = [
        wk.SharedState(
            id="SHD-01",
            name="basket",
            means="the breads chosen and not sent yet",
            fields=[
                sf(name="morning", type="date", means="the morning the breads are for"),
                sf(
                    name="mode",
                    type="choice",
                    means="new, or change when an order for this morning was already sent",
                ),
                sf(
                    name="lines",
                    type="list",
                    many=True,
                    means="bread_id, quantity, sliced, shown_price",
                ),
                sf(name="send_id", type="id", means="made once per try to order"),
            ],
            kept="on this phone, also when the app is closed",
            written_by=["SCR-001", "SCR-002", S],
            read_by=["SCR-001", "SCR-002", S],
            emptied_when=[
                "the order was sent",
                "in change mode also when ordering closes or the person leaves the change",
            ],
            reload_after=[],
            **A("RUL-031"),
        )
    ]
    v, e = wk.Value, wk.OpError
    book.operations = [
        wk.Operation(
            id="OP-01",
            name="checkOrder",
            method="POST",
            path="/orders/check",
            does="says what of the chosen breads is possible now, and what it costs",
            sign_in=False,
            who=["ROL-004"],
            whose="the chosen breads; the person's own order for this morning when signed in",
            ins=[
                v(name="morning", type="date", ref="Order.morning"),
                v(name="lines", type="list", many=True, ref="Order.lines"),
            ],
            outs=[
                v(name="check_id", type="id", means="stands for exactly what the person sees"),
                v(name="morning", type="date", ref="Order.morning"),
                v(name="closes_at", type="moment", means="when ordering for this morning closes"),
                v(name="server_time", type="moment"),
                v(name="lines", type="list", many=True, ref="Order.lines"),
                v(name="name", type="text", of="lines"),
                v(name="price", type="money", of="lines"),
                v(
                    name="possible",
                    type="whole_number",
                    of="lines",
                    means="how many can still be had; in a change the own loaves count as free (RUL-007)",
                ),
                v(name="can_be_sliced", type="yes_no", of="lines"),
                v(name="why_missing", type="text", of="lines", required=False),
                v(name="total", type="money", ref="Order.total"),
                v(
                    name="existing_order",
                    type="reference",
                    required=False,
                    ref="Order.id",
                    means="with its total; only when signed in",
                ),
            ],
            errors=[
                e(code="closed", when="ordering for this morning is over"),
                e(code="day_closed", when="the owner has closed this day"),
            ],
            second_call="gives a new check; nothing is stored",
            live="at closes_at the screen asks again by itself",
            **D(
                "one answer for everything that must be right before sending", "RUL-007", "RUL-040"
            ),
        ),
        wk.Operation(
            id="OP-02",
            name="sendOrder",
            method="PUT",
            path="/mornings/{morning}/my-order",
            does="stores the order for this morning, in place of an earlier one",
            who=["ROL-004"],
            whose="the person's own order",
            ins=[
                v(name="check_id", type="id"),
                v(name="lines", type="list", many=True, ref="Order.lines"),
                v(name="send_id", type="id", ref="Order.send_id"),
            ],
            outs=[
                v(
                    name="order",
                    type="reference",
                    ref="Order.id",
                    means="as stored: state, lines, total",
                )
            ],
            errors=[
                e(code="bread_gone", when="less of a bread is left than was chosen"),
                e(code="price_changed", when="a price is another one than in this check"),
                e(code="closed", when="ordering for this morning is over"),
                e(code="day_closed", when="the owner has closed this day"),
                e(code="signed_out", when="the person is not signed in any more", status=401),
            ],
            second_call="the same send_id gives the stored order back: no second order, no second message",
            all_or_nothing="if one bread is no longer possible, nothing is stored (FTR-004)",
            reloads=["getMyOrder", "listMyOrders", "listBreads"],
            **A("FTR-004", "RUL-005", "RUL-040"),
        ),
        wk.Operation(
            id="OP-03",
            name="getMyOrder",
            method="GET",
            path="/mornings/{morning}/my-order",
            does="the order with its last send_id, or none",
            who=["ROL-004"],
            whose="the person's own order",
            outs=[v(name="order", type="reference", ref="Order.id", required=False)],
            errors=[e(code="signed_out", when="the person is not signed in any more", status=401)],
            second_call="the same answer",
            **D("needed to find out whether a lost answer had arrived"),
        ),
        *(
            wk.Operation(
                id=i,
                name=n,
                method="GET",
                path=p,
                does=d,
                sign_in=s,
                second_call="the same answer",
                **D("the screens before and after need it"),
            )
            for i, n, p, d, s in (
                (
                    "OP-04",
                    "listBreads",
                    "/mornings/{morning}/breads",
                    "breads with price and how many are left",
                    False,
                ),
                ("OP-05", "listMyOrders", "/my-orders", "all orders of the person", True),
            )
        ),
    ]
    book.rules[0].example = wk.RuleExample(
        text="At 19:59 one can order for the next morning, at 20:00 not any more."
    )
    total = next((r for r in book.rules if r.id == "RUL-061"), None)
    if total is not None:
        total.example = wk.RuleExample(
            formula="2 * 480 + 40 * 55",
            inputs=["rye loaves=2 at 480", "rolls=40 at 55"],
            expected="3160",
            text="2 rye loaves at 4.80 and 40 rolls at 0.55: 9.60 + 22.00 = 31.60",
        )


def _routes(book: Book) -> None:
    rows = [
        ("SCR-001", "breads", "/breads", "not_needed", ["first opening"], 1),
        ("SCR-002", "bread", "/breads/:bread_id", "not_needed", [], 0),
        ("SCR-004", "sign_in_phone", "/sign-in/phone", "not_needed", [], 0),
        ("SCR-005", "sign_in_code", "/sign-in/code", "not_needed", [], 0),
        ("SCR-006", "sign_in_name", "/sign-in/name", "needed", [], 0),
        ("SCR-007", "my_order", "/my-orders/:morning", "needed", ["MSG-005"], 0),
        ("SCR-008", "my_orders", "/my-orders", "needed", [], 2),
        ("SCR-010", "my_details", "/me/details", "needed", [], 0),
    ]
    book.routes = [
        wk.Route(
            id=i, name=n, path=p, sign_in=s, who=["ROL-004"], from_outside=o, main_place=m, **A(i)
        )  # type: ignore[arg-type]
        for i, n, p, s, o, m in rows
    ]
    book.routes.append(
        wk.Route(
            id=S,
            name="order_check",
            path="/order/check",
            works_on=["basket"],
            who=["ROL-004"],
            sign_in="either",
            when_missing="When the basket is empty (old link, already sent), SCR-001 opens in its place.",
            back="SCR-001; all breads stay chosen.",
            after_leaving="After sending, this screen is taken out of the way back: back from SCR-007 leads to SCR-001, never into a sent order.",
            opened_from=["SCR-001.order_for_day", "SCR-005", "SCR-006"],
            **A("SCR-003", "FLW-002"),
        )
    )
    book.routes.sort(key=lambda r: r.id)


def _screen(book: Book) -> None:
    part = lambda key, **k: sc.Part(id=f"{S}.{key}", **k)  # noqa: E731
    fail = lambda key, **k: sc.Failure(id=f"{S}.send_order.{key}", **k)  # noqa: E731
    moment = lambda key, **k: sc.Moment(id=f"{S}.m.{key}", **k)  # noqa: E731
    test = lambda n, given, when, then, *rules: sc.Test(  # noqa: E731
        id=f"{S}.t{n}", given=given, when=when, then=then, rules=list(rules)
    )
    send = sc.Action(
        id=f"{S}.send_order",
        label="Send order",
        does="sends the order for this morning",
        stands="when the person is signed in",
        works_when=[
            sc.Check(
                condition="the check has answered",
                says_otherwise="We are still checking your breads.",
            ),
            sc.Check(
                condition="at least 1 piece is possible (RUL-038)",
                says_otherwise="All your breads are sold out for {day}.",
            ),
            sc.Check(
                condition="there is internet",
                says_otherwise="There is no internet. The order can only be sent with internet.",
            ),
        ],
        operation="sendOrder",
        sends=[
            sc.Send(
                name="check_id", comes_from="checkOrder.check_id of the check that is on the screen"
            ),
            sc.Send(name="lines", comes_from="basket.lines"),
            sc.Send(name="send_id", comes_from="basket.send_id"),
        ],
        never=[
            "prices or the total: the server knows from check_id what the person has seen, so nobody orders at a price they did not see (FTR-015)"
        ],
        second_press="locked while waiting; the same send_id never makes a second order and never a second “Thank you” message",
        locked="Send order, the choice of slices and back",
        changes="the basket is emptied; the order is stored as Ordered",
        says="SCR-007 says that the order has arrived",
        leads_to="SCR-007",
        hands_over=["morning=basket.morning"],
        back_from_there="SCR-001",
        reloads=["listMyOrders", "listBreads"],
        empties=["basket"],
        failures=[
            fail(
                "bread_gone",
                code="bread_gone",
                kept="everything else",
                says="The rye loaf is gone, 1 of your 2 is left.",
                next="The affected bread is recognisable, the total is new; Send order has to be touched again.",
                **A("SCR-003.special.1"),
            ),
            fail(
                "price_changed",
                code="price_changed",
                kept="everything",
                says="The new price, and that it has changed.",
                next="Send again.",
                **A("FTR-015"),
            ),
            fail(
                "closed_new",
                code="closed",
                mode="new",
                kept="the breads",
                says="Ordering for {day} has just closed. Do you want these breads for {next_day}?",
                next="Yes changes only the morning, checks again and marks what is not baked or is sold out then; nothing is sent yet. No leads to SCR-001, the breads stay chosen.",
                leads_to="SCR-001",
                **A("SCR-003.special.2", "RUL-031"),
            ),
            fail(
                "closed_change",
                code="closed",
                mode="change",
                kept="the order as it was sent",
                says="SCR-007 says that ordering has just closed.",
                next="Nobody is asked about the next morning.",
                leads_to="SCR-007",
                **A("SCR-003.special.5"),
            ),
            fail(
                "day_closed",
                code="day_closed",
                kept="the breads",
                says="The bakery is closed on {day}.",
                next="The same question for the next morning.",
                **D("missing in the package: the owner can close a day while somebody orders"),
            ),
            fail(
                "signed_out",
                code="signed_out",
                kept="the breads",
                says="Please sign in once more.",
                next="To SCR-004 and back here.",
                leads_to="SCR-004",
                **D("a session can end at any moment", "RUL-030"),
            ),
        ],
        no_internet="“There is no internet. Nothing has been sent.” The breads stay; nothing is sent later by itself.",
        answer_lost="The app does not know whether the order arrived. It asks getMyOrder and compares send_id: arrived, then success; not arrived, then “Your order did not arrive. Nothing is ordered yet.”; still no answer: “We cannot see yet whether your order has arrived. Please look under My orders when you have internet.”",
        others_see="My breads counts it at once; both lists show it.",
        danger="Nothing is lost: an earlier order is replaced only after both totals were shown.",
        **A("SCR-003.action.2", "FTR-004", "RUL-005", "RUL-057"),
    )
    small = lambda key, label, does, leads, **k: sc.Action(  # noqa: E731
        id=f"{S}.{key}", label=label, does=does, leads_to=leads, **k
    )
    book.works = [
        sc.ScreenWorks(
            id=S,
            job="See everything once before it is sent, and send it.",
            first_question="Is everything right before I send it?",
            kind="review",
            main=True,
            modes=[
                sc.Mode(name="new", when="no order for this morning was sent yet"),
                sc.Mode(name="change", when="the person already has a sent order for this morning"),
            ],
            parts=[
                part(
                    "morning",
                    what="for which morning",
                    sources=["basket.morning"],
                    format="“For Saturday morning”; with the date when it is not tomorrow: “For Tuesday morning, 5 January”",
                    missing="cannot be missing: without a morning SCR-001 opens",
                    **D(
                        "a weekday alone can mislead when closed days are skipped",
                        "SCR-003.shows.1",
                    ),
                ),
                part(
                    "breads",
                    what="each bread with number, price for one and price for all; sliced or whole can be chosen for each loaf by itself, whole until somebody chooses sliced, and the screen says so before sending; breads that cannot be sliced are counted together",
                    sources=["checkOrder.lines", "basket.lines"],
                    format="40 rolls, price for one and for all",
                    longest="30 kinds, 20 loaves that can be sliced: total and Send order can be found without a search",
                    missing="a bread without a price is not offered",
                    rules=["RUL-053"],
                    **SAID("FTR-012", "SCR-003.shows.2", "SCR-003.shows.5", "RUL-053"),
                ),
                part(
                    "total",
                    what="the total, with “You pay when you collect it”",
                    sources=["checkOrder.total"],
                    format="money as a whole number in the smallest unit with the number of decimals; without a sign until the owner sets the money (CHK-003)",
                    missing="says that it is being checked",
                    rules=["RUL-061"],
                    **A("SCR-003.shows.3", "RUL-061"),
                ),
                part(
                    "bag_name",
                    what="the name on the bag, only when signed in; it is changed on SCR-010",
                    sources=["me.name"],
                    missing="not there without a sign-in",
                    longest="40 characters",
                    **A("SCR-003.shows.4"),
                ),
                part(
                    "old_total",
                    what="the total of the order that is replaced; one sees which is the old and which the new one",
                    sources=["checkOrder.existing_order"],
                    modes=["change"],
                    missing="not there in mode new",
                    **A("SCR-003.special.4"),
                ),
            ],
            actions=[
                send,
                small(
                    "sign_in",
                    "Sign in to order",
                    "leads to the phone number, with the way back here",
                    "SCR-004",
                    stands="in place of Send order when the person is not signed in",
                    changes="Afterwards the check runs again. When this person already sent an order for this morning from another phone, the mode becomes change and the screen says: “This takes the place of your order for {day}.”",
                    back_from_there=S,
                    **A("SCR-003.action.3", "RUL-030"),
                ),
                small(
                    "choose_sliced",
                    "Sliced or whole",
                    "changes only this loaf in the basket",
                    "",
                    changes="basket.lines; the total stays the same (open, RUL-054)",
                    no_internet="works",
                    **A("SCR-003.action.1", "RUL-053", "RUL-054"),
                ),
                small(
                    "choose_other",
                    "Choose other breads",
                    "leads to the breads",
                    "SCR-001",
                    stands="only when nothing is left",
                    **D("without it the screen would be a dead end"),
                ),
            ],
            moments=[
                moment(
                    "opening",
                    moment="opening",
                    happens="Breads, numbers and the last known prices stand there at once from the phone; the total says that it is being checked; Send order waits for the check.",
                    **D("nobody waits for what the phone already knows"),
                ),
                moment(
                    "opening_offline",
                    moment="opening without internet",
                    happens="the same with “as of 19:42”; Send order says why it does not work",
                    **A("OFFLINE.way.1", mark="guess"),
                ),
                moment(
                    "check_fails",
                    moment="the check fails",
                    happens="the breads stay",
                    can_do="Try again",
                    **D("a way out"),
                ),
                moment(
                    "nothing_left",
                    moment="nothing is left",
                    happens="“All your breads are sold out for {day}.”",
                    can_do="Choose other breads",
                    **D("the package has no case for it"),
                ),
                moment(
                    "closing_time",
                    moment="closing time passes while the screen is open",
                    happens="at closes_at the check runs again by itself; no waiting for a failed sending",
                    **D("one should not find out by failing", "RUL-001"),
                ),
                moment(
                    "reopened",
                    moment="the app was closed and opened again",
                    happens="same breads, new check",
                    **A("RUL-031"),
                ),
                moment(
                    "other_phone",
                    moment="signed in on another phone meanwhile",
                    happens="this phone is signed out (RUL-030): the breads stay chosen, Sign in to order stands there again",
                    **A("RUL-030"),
                ),
            ],
            rules=[r.id for r in book.rules],
            handover=[Line(id=f"{S}.h.1", text="to SCR-007: the morning", **A("SCR-003.action.2"))],
            reader_order=[
                "morning",
                "each bread with number, choice and price in one sentence",
                "total",
                "name",
                "button",
            ],
            for_everybody=[
                Line(
                    id=f"{S}.e.1",
                    text="No text under 18 points, buttons at least 48 points high, text grows with the setting of the phone. A change of the total is spoken.",
                    **SAID("RUL-026", "WRD-012"),
                ),
            ],
            tests=[
                test(
                    1,
                    "2 rye loaves and one is sold meanwhile",
                    "the order is sent",
                    "nothing is stored, the bread is marked and the total is 26.80",
                ),
                test(
                    2,
                    "the connection breaks after Send order and the order has arrived",
                    "the app asks again",
                    "My order opens and there is one order and one message",
                ),
                test(
                    3,
                    "an order from another phone",
                    "the person signs in here",
                    "both totals are shown before anything is replaced",
                    "RUL-005",
                ),
                test(
                    4,
                    "it is 19:59:58 on the phone and 20:00:01 at the bakery",
                    "the order is sent",
                    "ordering is closed",
                    "RUL-001",
                    "RUL-040",
                ),
            ],
        )
    ]
    book.decisions = [
        wk.Decision(
            id="DEC-001",
            kind="cannot_work",
            question="What is said when the answer to Send order got lost?",
            decision="The app asks once more and only then says whether something is ordered.",
            reason="“Nothing is ordered yet” can be wrong, and then somebody orders twice by phone.",
            was="“Your order did not arrive. Nothing is ordered yet.”",
            about=[S, "SCR-003.special.3"],
            show=True,
            origin="decided",
            from_lines=["SCR-003.special.3"],
        ),
        wk.Decision(
            id="DEC-002",
            kind="gap",
            question="What if this person already ordered from another phone?",
            decision="After the sign-in the mode becomes change, and both totals are shown.",
            reason="The package has the sentence for a change, but not for this case.",
            about=[S, "RUL-030"],
            origin="decided",
            from_lines=["RUL-030", "SCR-003.special.4"],
        ),
    ]


def _looks(book: Book) -> None:
    def c(role, light, dark, use="", said=False):
        return lk.ColourUse(role=role, light=light, dark=dark, used_for=use, said=said)

    fu = lk.FontUse
    book.looks = [
        lk.Look(
            number=1,
            name="Behind the glass",
            idea="The shop at six in the morning: warm light on the shelf, everything else calm; the door is green.",
            relation="inside",
            recommended=True,
            colours=[
                c("ground", "#FAF5EC", "#1B1510"),
                c("card", "#FFFFFF", "#272019"),
                c("text", "#2B2018", "#F6EDE0"),
                c("quiet_text", "#67574A", "#C3B29F"),
                c(
                    "main",
                    "#134925",
                    "#8FCB9F",
                    "only for what one can touch now; one filled area per screen",
                    True,
                ),
                c("text_on_main", "#FFFFFF", "#0C2A15"),
                c("second", "#874619", "#E0A36F", "numbers, first letters, never a button"),
                c("text_on_second", "#FFFFFF", "#2B1507"),
                c("warning", "#FBE7C6", "#3E2C12", "something is missing"),
                c("text_on_warning", "#6B3A05", "#F7CF8E"),
            ],
            shares="ground and card about 85% of every screen",
            fonts=[
                lk.FontPair(
                    name="Shop sign and price list",
                    why="titles with the voice of a sign, everything else for people who see badly",
                    uses=[
                        fu(
                            role="title",
                            family="Young Serif",
                            points=30,
                            note="only its one weight",
                        ),
                        fu(role="body", family="Atkinson Hyperlegible Next", points=20),
                        fu(
                            role="number",
                            family="Atkinson Hyperlegible Next",
                            points=20,
                            weight=600,
                            note="numbers in one width",
                        ),
                    ],
                ),
                lk.FontPair(
                    name="The phone's own",
                    uses=[
                        fu(role="title", family="Young Serif", points=30),
                        fu(role="body", family="system", points=20),
                    ],
                ),
            ],
            shapes="corners 6 points, like a loaf tin",
            corner_points=6,
            depth="lines instead of shadows; one card per screen at most",
            pictures="the owner's own photos on the ground colour; no drawn ears of wheat",
            motion=[
                lk.LookMotion(
                    what="things settle",
                    why="short and heavy, like putting a loaf down",
                    how_fast="180 to 240 milliseconds",
                    without_motion="they stand there at once",
                )
            ],
            spoilers=[
                lk.Spoiler(
                    would_spoil="chalk lettering and craft paper",
                    better="every bakery has that; the green door is only here",
                ),
                lk.Spoiler(
                    would_spoil="a card around every bread",
                    better="rows with a line are calmer and larger",
                ),
                lk.Spoiler(
                    would_spoil="the green on titles and icons too",
                    better="keep it for the button, or nobody finds it",
                ),
            ],
        )
    ]
    names = (
        ("BackArrow", "goes back"),
        ("ScreenTitle", "says where one is"),
        ("BreadLine", "one bread with number, choice and price"),
        ("TwoPartSwitch", "chooses one of two"),
        ("TotalLine", "the total with what it means"),
        ("NameTag", "the name on the bag"),
        ("MainButton", "the one thing to do here"),
        ("BreadPicture", "a bread as a picture with its number"),
        ("CounterSheet", "changes how many are sliced"),
        ("SpokenOrder", "the order as one sentence"),
        ("TextButton", "a quiet way to something else"),
    )
    book.components = [
        lk.Component(id=f"CMP-{n:02d}", name=x, job=j, used_on=[S])
        for n, (x, j) in enumerate(names, 1)
    ]


def P(
    key: str,
    component: str,
    place: str,
    width: int,
    *,
    high: int = 0,
    text: str = "",
    colour: str = "",
    content: str = "",
    touch: str = "",
) -> sc.Placed:
    return sc.Placed(
        part=f"{S}.{key}" if key else "",
        component=component,
        place=place,
        width_percent=width,
        height_points=high,
        text_role=text,
        colour_role=colour,
        content=content,
        touch=touch,
    )


def _layouts(book: Book) -> None:
    def z(name, a, b, parts, stays=False):
        return sc.Zone(name=name, from_percent=a, to_percent=b, stays=stays, parts=parts)

    button = P(
        "send_order",
        "MainButton",
        "centre",
        90,
        high=56,
        text="label",
        colour="main",
        content="Send order",
    )
    others = [
        P(
            "sign_in",
            "MainButton",
            "in place of Send order",
            90,
            high=56,
            text="label",
            colour="main",
            content="Sign in to order",
        ),
        P(
            "choose_other",
            "MainButton",
            "in place of Send order",
            90,
            high=56,
            text="label",
            colour="main",
            content="Choose other breads",
        ),
    ]
    old = P(
        "old_total",
        "TotalLine",
        "above the new total, struck through",
        90,
        text="body",
        colour="quiet_text",
        content="26.40",
    )
    back = P("", "BackArrow", "left", 12, high=48, colour="text")
    book.screen_looks = [
        sc.ScreenLooks(
            id=S,
            came_for="to be sure; the eye must find the morning, then the total",
            layouts=[
                sc.Layout(
                    id=f"{S}.layout.A",
                    name="The receipt",
                    recommended=True,
                    idea="The order as a slip of paper that one checks from top to bottom with the finger.",
                    leads="the list of breads",
                    grouping="one sheet, a line per loaf",
                    action_place="fixed at the foot",
                    open_or_folded="everything open",
                    zones=[
                        z(
                            "head",
                            0,
                            14,
                            [
                                back,
                                P(
                                    "morning",
                                    "ScreenTitle",
                                    "left edge at 5%",
                                    90,
                                    text="title",
                                    colour="text",
                                    content="For Saturday morning",
                                ),
                            ],
                            True,
                        ),
                        z(
                            "sheet",
                            14,
                            70,
                            [
                                P(
                                    "breads",
                                    "BreadLine",
                                    "one below the other",
                                    90,
                                    text="body",
                                    colour="text",
                                    content="2 rye loaves 4.80 9.60; 40 rolls 0.55 22.00",
                                ),
                                P(
                                    "choose_sliced",
                                    "TwoPartSwitch",
                                    "under the loaf, left",
                                    56,
                                    high=48,
                                    text="label",
                                    colour="second",
                                    content="Whole / Sliced",
                                ),
                                old,
                                P(
                                    "total",
                                    "TotalLine",
                                    "last on the sheet, amount right",
                                    90,
                                    text="display",
                                    colour="text",
                                    content="Total 31.60, You pay when you collect it",
                                ),
                            ],
                        ),
                        z(
                            "tag",
                            70,
                            80,
                            [
                                P(
                                    "bag_name",
                                    "NameTag",
                                    "left",
                                    50,
                                    text="label",
                                    colour="text",
                                    content="On the bag: Anna",
                                )
                            ],
                            True,
                        ),
                        z("foot", 80, 100, [button, *others], True),
                    ],
                    moves=[
                        sc.Motion(
                            what="after sending, the sheet folds once and slips down",
                            why="one sees that it has gone",
                            without_motion="a tick stands in its place",
                        )
                    ],
                    moments=[
                        sc.LayoutMoment(
                            moment="bread gone",
                            looks="its line is struck through, below it “1 of your 2 is left” on the warning ground; the total counts down once",
                        ),
                        sc.LayoutMoment(
                            moment="checking",
                            looks="the amount is a quiet grey bar of the same width",
                        ),
                        sc.LayoutMoment(
                            moment="change",
                            looks="the old total in quiet text, struck through, above the new one",
                        ),
                    ],
                    large_text="price goes below the name",
                    good_when="1 to 10 breads, people who check with care",
                    weak_when="many loaves to slice: then B or C",
                    remembered_for="the torn edge",
                ),
                sc.Layout(
                    id=f"{S}.layout.B",
                    name="On the counter",
                    idea="One sees the bread, not a list.",
                    leads="the pictures of the breads",
                    grouping="two columns of pictures",
                    action_place="fixed at the foot, total beside the name",
                    open_or_folded="slices are chosen in a sheet from below",
                    zones=[
                        z(
                            "head",
                            0,
                            12,
                            [
                                back,
                                P(
                                    "morning",
                                    "ScreenTitle",
                                    "centre",
                                    70,
                                    text="heading",
                                    colour="text",
                                    content="For Saturday morning",
                                ),
                            ],
                            True,
                        ),
                        z(
                            "counter",
                            12,
                            74,
                            [
                                P(
                                    "breads",
                                    "BreadPicture",
                                    "two columns",
                                    43,
                                    text="body",
                                    colour="text",
                                    content="rye loaf, 2, 9.60",
                                    touch="opens the sheet with the counter",
                                ),
                                P(
                                    "choose_sliced",
                                    "CounterSheet",
                                    "sheet from below, 45% high",
                                    100,
                                    high=48,
                                    text="label",
                                    colour="second",
                                    content="Sliced: 1 of 2",
                                ),
                            ],
                        ),
                        z(
                            "sum",
                            74,
                            84,
                            [
                                P(
                                    "bag_name",
                                    "NameTag",
                                    "left",
                                    45,
                                    text="label",
                                    colour="text",
                                    content="On the bag: Anna",
                                ),
                                old,
                                P(
                                    "total",
                                    "TotalLine",
                                    "right",
                                    45,
                                    text="title",
                                    colour="text",
                                    content="31.60, You pay when you collect it",
                                ),
                            ],
                            True,
                        ),
                        z("foot", 84, 100, [button, *others], True),
                    ],
                    moves=[
                        sc.Motion(
                            what="the picture grows a little into its sheet and goes back",
                            why="one keeps sight of which bread it is",
                            without_motion="the sheet stands there at once",
                        )
                    ],
                    moments=[
                        sc.LayoutMoment(
                            moment="bread gone",
                            looks="the picture turns grey, the number shows what is left",
                        )
                    ],
                    good_when="few breads and good photos",
                    weak_when="without photos and with more than 8 kinds",
                    remembered_for="the bread itself",
                ),
                sc.Layout(
                    id=f"{S}.layout.C",
                    name="One sentence",
                    idea="The order is read like something said at the counter.",
                    leads="one sentence in large type",
                    grouping="running text",
                    action_place="fixed at the foot",
                    open_or_folded="single prices open on a touch",
                    zones=[
                        z("head", 0, 10, [back], True),
                        z(
                            "sentence",
                            10,
                            72,
                            [
                                P(
                                    "morning",
                                    "SpokenOrder",
                                    "in the sentence",
                                    88,
                                    text="display",
                                    colour="text",
                                    content="For Saturday morning",
                                ),
                                P(
                                    "breads",
                                    "SpokenOrder",
                                    "in the sentence",
                                    88,
                                    text="display",
                                    colour="text",
                                    content="Anna takes 2 rye loaves, 1 of them sliced, and 40 rolls.",
                                ),
                                P(
                                    "choose_sliced",
                                    "CounterSheet",
                                    "right under the line",
                                    88,
                                    high=48,
                                    text="label",
                                    colour="main",
                                    content="1 of them sliced",
                                    touch="opens a counter under the line",
                                ),
                                old,
                                P(
                                    "total",
                                    "SpokenOrder",
                                    "in the sentence",
                                    88,
                                    text="display",
                                    colour="text",
                                    content="That makes 31.60, and she pays when she collects it.",
                                ),
                                P(
                                    "bag_name",
                                    "SpokenOrder",
                                    "in the sentence",
                                    30,
                                    text="display",
                                    colour="text",
                                    content="Anna",
                                ),
                            ],
                        ),
                        z(
                            "list",
                            72,
                            82,
                            [
                                P(
                                    "breads",
                                    "TextButton",
                                    "left",
                                    60,
                                    high=48,
                                    text="label",
                                    colour="main",
                                    content="Show as a list",
                                    touch="opens in place",
                                )
                            ],
                            True,
                        ),
                        z("foot", 82, 100, [button, *others], True),
                    ],
                    moments=[
                        sc.LayoutMoment(
                            moment="bread gone",
                            looks="the words are struck through and the new ones stand behind them",
                        )
                    ],
                    large_text="the best of the three",
                    good_when="up to 5 breads and older people",
                    weak_when="more breads: then A",
                    remembered_for="no other shop speaks like this",
                ),
            ],
            same_in_all=[
                "Sign in to order and Choose other breads stand in the place of Send order.",
                "Without a sign-in there is no name; C says “you take”.",
                "In a change, the old total stands struck through before or above the new one, with the words “takes the place of your order for Saturday”.",
                "The question after closing slides up over the lower third with Yes and No side by side, each 43% wide; the breads stay visible above it.",
                "Failures stand directly above the button, in warning colours, until the next touch; “Try again” stands beside them, 48 points high.",
                "“As of 19:42” stands in quiet text under the morning.",
            ],
            touches=[
                sc.Touch(
                    id=f"{S}.touch.1",
                    idea="a short tick under the finger when a loaf changes to sliced",
                    without="nothing",
                    needs="nothing special; switched off with the phone's setting",
                ),
                sc.Touch(
                    id=f"{S}.touch.2",
                    idea="in the last ten minutes before closing the time stands beside the button, quietly, without a countdown",
                ),
            ],
        )
    ]


def book() -> Book:
    b = _base()
    _data(b)
    _routes(b)
    _screen(b)
    _looks(b)
    _layouts(b)
    _names(b)
    return b


if __name__ == "__main__":
    FIXTURE.write_text(dumps(book()), encoding="utf-8")
