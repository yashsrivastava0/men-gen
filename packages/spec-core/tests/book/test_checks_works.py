"""Checks 4 to 7: each finds its fault, names an order that can close it, and stays quiet on a book that is right."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from mde_spec_core.book import Book, CheckInput, Finding, PackageLine, load
from mde_spec_core.book.base import Line
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.looks import Component
from mde_spec_core.book.print_screens import _button
from mde_spec_core.book.screens import (
    Action,
    Input,
    Layout,
    Moment,
    OtherWay,
    Placed,
    ScreenBrief,
    ScreenLooks,
    ScreenWorks,
    Zone,
)
from mde_spec_core.book.spelling import alike, shape_of, values_of
from mde_spec_core.book.works import (
    Branch,
    DataField,
    DataState,
    Message,
    Move,
    Operation,
    PathSheet,
    PathStep,
    Person,
    Route,
    RouteParam,
    Rule,
    RuleExample,
    SharedField,
    SharedState,
    Thing,
    Value,
)

APPENDIX = Path(__file__).parents[1] / "fixtures" / "book" / "appendix-a.json"
MINE = (4, 5, 6, 7)


def field(name: str, **more: Any) -> DataField:
    more.setdefault("type", "text")
    return DataField(id=f"ENT-101.{name}", name=name, means=name, **more)


def shelf() -> Book:
    """A shelf in a stairwell: two screens with a sheet, one without."""
    return Book(
        people=[Person(id="ROL-101", name="Neighbour", first_screen="SCR-101", main_places=["SCR-101"]), Person(id="ROL-102", name="Keeper")],
        briefs=[
            ScreenBrief(id="SCR-101", name="Shelf", people=["ROL-101", "ROL-102"], main_place=1),
            ScreenBrief(id="SCR-102", name="One thing", people=["ROL-101", "ROL-102"]),
            ScreenBrief(id="SCR-103", name="My things", people=["ROL-101"]),
        ],
        lines=[PackageLine(id="SCR-102.action.1", record="SCR-102", kind="action", case="Take it", text="Takes it.", to=["SCR-103"])],
        things=[
            Thing(
                id="ENT-101", name="Item", label="thing on the shelf", means="something to borrow", screens=["SCR-101", "SCR-102"],
                fields=[field("id", type="id"), field("days", type="whole_number"), field("per_day", type="money"), field("price", type="money", formula="days * per_day")],
                states=[DataState(id="ENT-101.on_shelf", name="on_shelf", means="free", start=True), DataState(id="ENT-101.taken", name="taken", means="with somebody"), DataState(id="ENT-101.gone", name="gone", means="for good", final=True)],
                moves=[
                    Move(id="ENT-101.move.1", to="on_shelf", by="outside: somebody puts it there"),
                    Move(id="ENT-101.move.2", frm="on_shelf", to="taken", who="a neighbour", by="SCR-102.take_it", message="MSG-101"),
                    Move(id="ENT-101.move.3", frm="taken", to="on_shelf", who="a neighbour", by="SCR-103: Bring it back"),
                    Move(id="ENT-101.move.4", frm="on_shelf", to="gone", by="operation: takeItem"),
                ],
            )
        ],
        routes=[
            Route(id="SCR-101", name="shelf", path="/shelf", who=["ROL-101", "ROL-102"], back="leaves the app", main_place=1, works_on=["search"], when_missing="Everything is shown."),
            Route(id="SCR-102", name="item", path="/items/:item_id", who=["ROL-101", "ROL-102"], needs=[RouteParam(name="item_id")], back="SCR-101", when_missing="SCR-101 opens.", opened_from=["SCR-101.open_item"]),
            Route(id="SCR-103", name="my_items", path="/my-items", who=["ROL-101"], back="the screen before", opened_from=["SCR-102.take_it"], not_allowed="SCR-101 opens."),
        ],
        shared=[SharedState(id="SHD-01", name="search", means="what was typed", fields=[SharedField(name="words", means="the words")])],
        operations=[
            Operation(id="OP-01", name="listItems", method="GET", path="/items", does="brings all", outs=[Value(name="items", many=True, ref="Item.id")]),
            Operation(id="OP-02", name="takeItem", method="POST", path="/items/{item_id}/take", does="takes one", reloads=["listItems"], from_lines=["RUL-102"]),
        ],
        rules=[
            Rule(id="RUL-101", text="Three days cost 1.50.", figures=["3"], screens=["SCR-102"], example=RuleExample(formula="days * per_day", inputs=["days=3", "per_day=50"], expected="150", text="3 days are 1.50.")),
            Rule(id="RUL-102", text="Only the holder brings it back.", screens=["SCR-103"]),
            Rule(id="RUL-103", text="Everything can be read aloud."),
        ],
        everywhere=[Line(id="EVW.screen_reader", text="Every button says what it does.", from_lines=["RUL-103"])],
        messages=[Message(id="MSG-101", when="it is taken", opens="SCR-102", with_values=["item_id=Item.id"])],
        paths=[PathSheet(id="FLW-101", name="Borrow", who=["ROL-101"], steps=[PathStep(screen="SCR-101", action="SCR-101.open_item", does="Touches it"), PathStep(screen="SCR-102", action="SCR-102.take_it", does="Takes it"), PathStep(screen="SCR-103", does="Reads until when")])],
        works=[
            ScreenWorks(id="SCR-101", job="find", first_question="what is there?", inputs=[Input(id="SCR-101.words", what="words", writes="search.words")], actions=[Action(id="SCR-101.open_item", label="Open", does="opens it", leads_to="SCR-102", hands_over=["item_id=listItems.items.id"])]),
            ScreenWorks(id="SCR-102", job="decide", first_question="do I want it?", rules=["RUL-101"], actions=[Action(id="SCR-102.take_it", label="Take it", does="takes it", operation="takeItem", leads_to="SCR-103", reloads=["listItems"], empties=["search"])]),
        ],
        components=[Component(id="CMP-01", name="ItemRow", job="one thing")],
        screen_looks=[ScreenLooks(id="SCR-101", layouts=[Layout(id="SCR-101.layout.A", name="A", idea="a list", zones=[Zone(name="list", from_percent=0, to_percent=100, parts=[Placed(component="ItemRow", place="full width")])])])],
    )  # fmt: skip


def found(book: Book, check: int) -> list[Finding]:
    return [f for f in run_checks(CheckInput(book=book), [check]) if f.severity == "hole"]


def test_a_book_that_is_right_has_no_finding() -> None:
    assert run_checks(CheckInput(book=shelf()), MINE) == []


def test_appendix_a_is_right_where_it_is_written() -> None:
    book = load(APPENDIX)
    book.meta.only = ["SCR-003"]
    assert [f for f in run_checks(CheckInput(book=book), MINE) if f.severity == "hole"] == []


Change = Callable[[Book], object]


def way(number: int, **values: Any) -> Change:
    return lambda b: [setattr(b.routes[number], k, v) for k, v in values.items()]


def no_way_on(book: Book) -> None:
    """The package does not ask for a button there either."""
    book.works[1].actions[0].leads_to = ""
    book.lines.clear()


FAULTS: list[tuple[int, Change, str, str]] = [
    # 4: ways
    (4, lambda b: b.routes.pop(2), "ways:SCR-103", "has no route"),
    (4, way(2, opened_from=[]), "ways:SCR-103", "Nothing opens SCR-103"),
    (4, way(1, back=""), "ways:SCR-102", "where back leads"),
    (4, way(1, back="SCR-199"), "ways:SCR-102", "SCR-199, which is no screen"),
    (4, way(1, when_missing=""), "ways:SCR-102", "needs item_id"),
    (4, way(2, not_allowed=""), "ways:SCR-103", "is not for Keeper"),
    (4, way(2, path="/shelf"), "ways:SCR-103", "same address"),
    (4, lambda b: setattr(b.people[0], "main_places", ["SCR-101"] * 6), "ways:", "6 main places"),
    (4, lambda b: setattr(b.works[0].actions[0], "leads_to", "SCR-199"), "screen_works:SCR-101", "SCR-199, which is no screen"),
    (4, lambda b: setattr(b.works[1].actions[0], "leads_to", ""), "screen_works:SCR-102", "no button of SCR-102 leads there"),
    (4, no_way_on, "paths:FLW-101", "no button of SCR-102 leads there"),
    (4, lambda b: setattr(b.paths[0].steps[0], "action", "SCR-101.buy"), "paths:FLW-101", "touches SCR-101.buy"),
    (4, lambda b: setattr(b.paths[0].steps[0], "screen", "SCR-199"), "paths:FLW-101", "stands on SCR-199"),
    (4, lambda b: b.paths[0].steps.clear(), "paths:FLW-101", "has no step"),
    # 5: states
    (5, lambda b: setattr(b.things[0].states[0], "start", False), "things:ENT-101", "0 first states"),
    (5, lambda b: b.things[0].moves.pop(1), "things:ENT-101", "gets into “taken”"),
    (5, lambda b: b.things[0].moves.pop(2), "things:ENT-101", "never leaves “taken”"),
    (5, lambda b: setattr(b.things[0].moves[1], "frm", "gone") or setattr(b.things[0].moves[3], "frm", "taken"), "things:ENT-101", "cannot be reached"),
    (5, lambda b: setattr(b.things[0].moves[1], "to", "lent"), "things:ENT-101", "the state “lent”"),
    (5, lambda b: setattr(b.things[0].moves[1], "who", ""), "things:ENT-101", "nobody says who"),
    (5, lambda b: setattr(b.things[0].moves[1], "by", "somebody takes it"), "things:ENT-101", "is no button of a screen"),
    (5, lambda b: setattr(b.things[0].moves[1], "by", "SCR-102: Buy it"), "things:ENT-101", "no such button"),
    (5, lambda b: b.works[1].actions.clear() or setattr(b.things[0].moves[1], "by", "SCR-102: Take it"), "screen_works:SCR-102", "no such button"),
    (5, lambda b: setattr(b.things[0].moves[3], "by", "operation: dropItem"), "things:ENT-101", "dropItem, which is no server call"),
    (5, lambda b: setattr(b.things[0].moves[1], "message", "MSG-199"), "things:ENT-101", "MSG-199"),
    # 6: rules
    (6, lambda b: b.works[1].rules.clear(), "screen_works:SCR-102", "stands on no screen"),
    (6, lambda b: b.everywhere.clear(), "ways:RUL-103", "stands on no screen"),
    (6, lambda b: setattr(b.rules[0].example, "expected", "160"), "things:RUL-101", "is not right"),
    # 7: names
    (7, lambda b: b.things.append(b.things[0].model_copy(update={"id": "ENT-102"})), "things:ENT-102", "stands for two things"),
    (7, lambda b: b.things.append(Thing(id="ENT-102", name="Items", label="other", means="x")), "things:ENT-102", "two spellings of one name"),
    (7, lambda b: b.things.append(Thing(id="ENT-102", name="Good", label="Thing on the shelf", means="x")), "things:ENT-102", "are both"),
    (7, lambda b: b.operations.append(Operation(id="OP-03", name="getAll", method="GET", path="/items/", does="x")), "operations:getAll", "one server call"),
    (7, lambda b: b.things[0].fields.append(field("holder", type="reference", refers_to="Person")), "things:ENT-101", "refers to Person"),
    (7, lambda b: b.things[0].fields.append(field("holder", type="reference")), "things:ENT-101", "nobody says to what"),
    (7, lambda b: setattr(b.things[0].fields[3], "formula", "days * rate"), "things:ENT-101", "worked out with rate"),
    (7, lambda b: b.operations[1].reloads.append("listAll"), "operations:takeItem", "makes listAll old"),
    (7, lambda b: setattr(b.operations[0].outs[0], "ref", "Item.colour"), "operations:listItems", "Item.colour, which is no field"),
    (7, way(0, works_on=["basket"]), "ways:SCR-101", "basket, which is no shared state"),
    (7, way(1, path="/items/:slot"), "ways:SCR-102", "holds slot"),
    (7, lambda b: setattr(b.works[0].actions[0], "hands_over", ["slot=listItems.items.id"]), "screen_works:SCR-101", "hands slot over"),
    (7, lambda b: setattr(b.works[0].actions[0], "hands_over", []), "screen_works:SCR-101", "needs item_id, but does not"),
    (7, lambda b: b.works[1].actions[0].reloads.append("search.colour"), "screen_works:SCR-102", "loads search.colour again"),
    (7, lambda b: b.works[1].actions[0].empties.append("basket"), "screen_works:SCR-102", "empties basket"),
    (7, lambda b: setattr(b.works[0].inputs[0], "writes", "me.name"), "screen_works:SCR-101", "goes to me.name"),
    (7, lambda b: b.works[1].rules.append("RUL-199"), "screen_works:SCR-102", "RUL-199, which is no rule"),
    (7, lambda b: setattr(b.messages[0], "opens", "SCR-199"), "messages:MSG-101", "SCR-199, which is no screen"),
    (7, lambda b: setattr(b.messages[0], "with_values", ["slot=Item.id"]), "messages:MSG-101", "hands slot over"),
    (7, lambda b: setattr(b.messages[0], "with_values", ["item_id=Item.number"]), "messages:MSG-101", "from Item.number"),
    (7, lambda b: setattr(b.messages[0], "with_values", []), "messages:MSG-101", "needs item_id"),
    (7, lambda b: b.paths[0].branches.append(Branch(id="FLW-101.b1", case="gone", way_out="back", leads_to="SCR-199")), "paths:FLW-101", "SCR-199, which is no screen"),
    (7, lambda b: b.components.clear(), "screen_layouts:SCR-101", "ItemRow, which is no component"),
    (7, lambda b: setattr(b.works[1].actions[0], "changes", "listItems.NEW-2 is there"), "screen_works:SCR-102", "NEW-2 stands in"),
]  # fmt: skip


@pytest.mark.parametrize(("check", "fault", "order", "says"), FAULTS, ids=[f"{c}-{s[:24]}" for c, _, _, s in FAULTS])  # fmt: skip
def test_the_fault_is_found_and_goes_to_who_can_close_it(check: int, fault: Change, order: str, says: str) -> None:  # fmt: skip
    book = shelf()
    fault(book)
    rows = [f for f in found(book, check) if says in f.what]
    assert rows, [f.what for f in found(book, check)]
    assert rows[0].order == order and rows[0].check == check and rows[0].fix


def test_a_partial_book_is_only_asked_for_its_own_screens() -> None:
    book = shelf()
    book.meta.only = ["SCR-101"]
    book.works = book.works[:1]
    for r in book.routes[1:]:
        r.back = r.when_missing = ""
    book.things[0].screens = ["SCR-102"]
    book.things[0].moves.clear()
    assert [f for f in run_checks(CheckInput(book=book), MINE) if f.severity == "hole"] == []


def test_before_the_first_sheet_only_the_backbone_is_asked() -> None:
    book = shelf()
    book.works = []
    book.things[0].moves[1].by = "SCR-102: Take it"
    book.paths[0].steps[0].action = ""
    assert [f for f in run_checks(CheckInput(book=book), MINE) if f.severity == "hole"] == []


def test_a_number_without_an_example_is_only_noted() -> None:
    book = shelf()
    book.rules[0].example = RuleExample()
    rows = run_checks(CheckInput(book=book), [6])
    assert [(f.severity, f.order) for f in rows] == [("note", "things:RUL-101")]


def test_a_button_that_leads_to_several_screens_says_when() -> None:
    """ "Come in" leads a new person and a returning one to different screens. One of them was lost without a word."""
    book = shelf()
    book.lines[0].to.append("SCR-101")
    (one,) = found(book, 4)
    assert one.order == "screen_works:SCR-102" and "SCR-101 “Shelf”" in one.what
    button = book.works[1].actions[0]
    button.other_ways = [OtherWay(leads_to="SCR-101", when="somebody was faster", hands_over=["words=search.words"])]  # fmt: skip
    assert found(book, 4) == []
    (wrong,) = found(book, 7)  # SCR-101 takes no such value
    assert "hands words over to SCR-101" in wrong.what
    button.other_ways[0].hands_over = []
    assert found(book, 7) == []
    assert button.targets == ["SCR-103", "SCR-101"]
    assert "Leads elsewhere: to SCR-101 when somebody was faster" in "\n".join(_button(button)).replace("**", "")  # fmt: skip


def test_other_ways_from_one_screen_to_the_next() -> None:
    """A path may go on by back, by the bottom row, by a message, or with another person."""
    book = shelf()
    book.works[1].actions[0].leads_to = ""
    book.works[1].moments.append(Moment(id="SCR-102.m.taken", moment="taken", happens="SCR-103 opens."))  # fmt: skip
    assert found(book, 4) == []
    book.works[1].moments.clear()
    book.briefs[1].people = ["ROL-102"]
    assert found(book, 4) == []
    book.briefs[1].people = ["ROL-101"]
    book.messages[0].opens = "SCR-103"
    assert found(book, 4) == []


def test_formulas_in_words_and_through_references_are_left_alone() -> None:
    book = shelf()
    item = book.things[0]
    item.fields[3].formula = "what the holder paid, minus the deposit"
    assert found(book, 7) == []
    book.things.append(Thing(id="ENT-102", name="Part", label="part", means="x", fields=[field("price", type="money")]))  # fmt: skip
    item.fields.append(field("parts", type="list", many=True, refers_to="Part"))
    item.fields[3].formula = "sum(parts.price) + Part.price"
    assert found(book, 7) == []
    item.fields[3].formula = "sum(parts.weight)"
    assert "parts.weight" in found(book, 7)[0].what


def test_spelling() -> None:
    assert alike("listItems") == alike("list_item") == alike("ListItem") != alike("listDays")
    assert shape_of("/items/:item_id/") == shape_of("/items/{id}") == "/items/:"
    assert values_of("/a/:day/{slot_id}") == ["day", "slot_id"]


def test_a_number_inside_a_sentence_leads_to_a_record() -> None:
    """Three decisions of the paths were lost in a second round of run B, and two sheets still said "settled in DEC-502"."""
    book = shelf()
    book.works[0].job += " As settled in DEC-502."
    found = run_checks(CheckInput(book=book), [7])
    assert [(f.where, f.order) for f in found] == [(book.works[0].id, f"screen_works:{book.works[0].id}")]  # fmt: skip
    assert "DEC-502" in found[0].what
    book.meta.only = ["SCR-101"]  # a cut-out leaves records out on purpose, but no decision
    assert len(run_checks(CheckInput(book=book), [7])) == 1
    book.works[0].job = "As in SCR-109."
    assert run_checks(CheckInput(book=book), [7]) == []
