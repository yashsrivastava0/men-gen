"""The route table can be imported and the contract is valid OpenAPI 3.1, for a whole book and for a part of one."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator

from mde_spec_core.book import Book, load
from mde_spec_core.book.contract import openapi, openapi_yaml, routes_json
from mde_spec_core.book.print_cut import render
from mde_spec_core.book.standard_calls import common_errors, standard_calls
from mde_spec_core.book.works import (
    DataField,
    FieldType,
    Message,
    Operation,
    OpError,
    Person,
    Route,
    RouteParam,
    Rule,
    Thing,
    Value,
)
from mde_spec_core.contract import validate_openapi

APPENDIX = Path(__file__).parents[1] / "fixtures" / "book" / "appendix-a.json"
TYPES: tuple[FieldType, ...] = (
    "id", "text", "whole_number", "decimal", "money", "yes_no", "choice", "date", "time", "moment",
    "phone_number", "email", "picture", "file", "place", "link", "reference", "list",
)  # fmt: skip


def shelf() -> Book:
    every = [DataField(id=f"ENT-101.{t}", name=f"a_{t}", type=t, means=f"a {t}") for t in TYPES]
    item = [
        DataField(id="ENT-101.id", name="id", type="id", means="its number", written_by="server"),
        DataField(id="ENT-101.kind", name="kind", type="choice", choices=["tool", "game"], means="what it is"),
        DataField(id="ENT-101.holder", name="holder", type="reference", refers_to="Neighbour", means="who has it", required=False),
        DataField(id="ENT-101.parts", name="parts", type="list", many=True, refers_to="Part", means="its parts"),
        DataField(id="ENT-101.tags", name="tags", type="text", many=True, means="words"),
        DataField(id="ENT-101.price", name="price", type="money", means="for one day", formula="sum(parts.price)"),
        *every,
    ]  # fmt: skip
    ready = {n: standard_calls()[n] for n in ("verifyCode", "uploadFile", "signOut")}
    return Book.model_validate(
        {
            "people": [Person(id="ROL-101", name="Neighbour", first_screen="SCR-101", main_places=["SCR-101"])],
            "things": [
                Thing(id="ENT-101", name="Item", label="thing", means="something to borrow", fields=item),
                Thing(id="ENT-102", name="Part", label="part", means="a part", fields=[DataField(id="ENT-102.price", name="price", type="money", means="price")]),
            ],
            "routes": [Route(id="SCR-101", name="item", path="/items/:item_id", needs=[RouteParam(name="item_id")], back="leaves the app", who=["ROL-101"])],
            "rules": [Rule(id="RUL-101", text="Three at most.", operations=["takeItem"])],
            "messages": [Message(id="MSG-101", when="it is late", opens="SCR-101", with_values=["item_id=Item.id"])],
            "operations": [
                Operation(
                    id="OP-01", name="listItems", method="GET", path="/items", does="all things", sign_in=False,
                    ins=[Value(name="after", type="id", required=False, means="the last one seen"), Value(name="kinds", type="choice", many=True, ref="Item.kind")],
                    outs=[Value(name="items", type="list", many=True, ref="Item.id"), Value(name="free", type="yes_no", of="items"), Value(name="days", type="list", many=True), Value(name="day", type="date", of="days"), Value(name="slots", type="list", many=True, of="days"), Value(name="begins", type="time", of="slots")],
                ),
                Operation(
                    id="OP-02", name="takeItem", method="POST", path="/items/{item_id}/take", does="takes it", who=["ROL-101"], reloads=["listItems"], screens=["SCR-101"],
                    ins=[Value(name="item_id", type="id", ref="Item.id"), Value(name="days", type="whole_number")],
                    outs=[Value(name="item", type="reference", ref="Item.id"), Value(name="holder", type="reference", ref="Item.holder"), Value(name="parts", type="list", many=True, ref="Item.parts"), Value(name="back_by", type="moment", with_error="already_taken")],
                    errors=[OpError(code="already_taken", when="somebody was faster"), OpError(code="too_many", when="three already"), common_errors()["not_found"]],
                ),
                *(o.model_copy(update={"id": f"OP-1{n}"}) for n, o in enumerate(ready.values())),
            ],
        }
    )  # fmt: skip


def test_the_contract_is_valid_and_says_everything() -> None:
    book = shelf()
    text = openapi_yaml(book)
    doc: dict[str, Any] = yaml.safe_load(text)
    assert validate_openapi(doc) is None and text == openapi_yaml(book)
    calls = {c["operationId"]: c for p in doc["paths"].values() for c in p.values()}
    assert set(calls) == {o.name for o in book.operations}
    take = calls["takeItem"]
    assert take["security"] == [{"session": []}] and calls["listItems"]["security"] == []
    assert [p["name"] for p in take["parameters"]] == ["item_id"]
    assert list(take["requestBody"]["content"]["application/json"]["schema"]["properties"]) == ["days"]  # fmt: skip
    assert sorted(take["responses"]) == ["200", "404", "409"]
    late = take["responses"]["409"]
    assert "already_taken: somebody was faster" in late["description"]
    assert late["content"]["application/json"]["schema"]["allOf"][1]["properties"]["code"]["enum"] == ["already_taken", "too_many"]  # fmt: skip
    brought = late["content"]["application/json"]["schema"]["allOf"][1]["properties"]["details"]
    assert list(brought["properties"]) == ["back_by"]
    assert "Rules: RUL-101" in take["description"] and "Old afterwards: listItems" in take["description"]  # fmt: skip
    back = take["responses"]["200"]["content"]["application/json"]["schema"]["properties"]
    assert "back_by" not in back and back["item"] == {"$ref": "#/components/schemas/Item"}
    assert back["holder"]["x-refers-to"] == "Neighbour" and back["parts"]["type"] == "array"
    assert [p["name"] for p in calls["listItems"]["parameters"]] == ["after", "kinds"]
    assert "multipart/form-data" in calls["uploadFile"]["requestBody"]["content"]
    assert list(calls["signOut"]["responses"]) == ["204"]
    assert "already_taken" in doc["components"]["schemas"]["CallError"]["properties"]["code"]["enum"]  # fmt: skip


def test_lists_hold_records_and_real_answers_fit() -> None:
    doc = openapi(shelf())
    answer = doc["paths"]["/items"]["get"]["responses"]["200"]["content"]["application/json"]
    schema = {**answer["schema"], "components": doc["components"]}
    check = Draft202012Validator(schema)
    item: dict[str, Any] = {
        "id": "i1", "kind": "tool", "parts": [{"price": 50}], "tags": ["red"], "price": 50, "free": True,
        "a_id": "x", "a_text": "x", "a_whole_number": 1, "a_decimal": 1.5, "a_money": 100, "a_yes_no": True, "a_choice": "x",
        "a_date": "2027-01-05", "a_time": "19:59", "a_moment": "2027-01-05T19:59:00+01:00", "a_phone_number": "+4915112345678",
        "a_email": "a@example.org", "a_picture": "p1", "a_file": "f1", "a_place": {"latitude": 1, "longitude": 2},
        "a_link": "https://example.org", "a_reference": "r1", "a_list": [1],
    }  # fmt: skip
    good = {"items": [item], "days": [{"day": "2027-01-05", "slots": [{"begins": "08:00"}]}]}
    assert list(check.iter_errors(good)) == []
    assert "whole" not in json.dumps(doc["components"]["schemas"]["Item"]["properties"]["price"])
    item["price"] = 0.5
    del item["free"]
    assert len(list(check.iter_errors(good))) == 2


def test_a_part_of_a_book_is_valid_too() -> None:
    book = shelf()
    cut = yaml.safe_load(render(book, {}, "works/global/contract.yaml", ["takeItem"]))
    assert validate_openapi(cut) is None
    assert list(cut["components"]["schemas"]) == ["CallError", "Item"]
    assert cut["components"]["schemas"]["Item"]["properties"]["parts"]["items"] == {}
    assert validate_openapi(openapi(load(APPENDIX))) is None
    assert validate_openapi(openapi(Book())) is None


def test_the_route_table_can_be_imported() -> None:
    table = json.loads(routes_json(shelf()))
    assert table["people"][0]["main_places"] == ["SCR-101"]
    row = table["routes"][0]
    assert (row["name"], row["path"], row["sign_in"], row["who"]) == ("item", "/items/:item_id", "needed", ["ROL-101"])  # fmt: skip
    assert row["params"][0]["type"] == "id"
    assert row["opened_by_messages"] == [{"message": "MSG-101", "values": {"item_id": "Item.id"}}]
    assert json.loads(routes_json(load(APPENDIX)))["routes"][2]["works_on"] == ["basket"]
