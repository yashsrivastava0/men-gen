"""The records of the build book: closed shapes, stable bytes, numbers that lead to them; checks 1, 8 and 20."""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError

from mde_spec_core.book import (
    Book,
    CheckInput,
    Line,
    NotNeeded,
    PackageLine,
    Refused,
    dumps,
    limits,
    load,
    loads,
    put,
)
from mde_spec_core.book.checks import NAMES, numbers, run_checks
from mde_spec_core.book.keys import book_key
from mde_spec_core.book.names import collect, doubles
from mde_spec_core.book.works import Message, Rule

APPENDIX = Path(__file__).parents[1] / "fixtures/book/appendix-a.json"


@pytest.fixture(scope="module")
def appendix() -> Book:
    return load(APPENDIX)


def test_the_same_records_give_the_same_bytes(appendix: Book):
    assert dumps(appendix) == APPENDIX.read_text(encoding="utf-8")
    assert loads(dumps(appendix)) == appendix
    assert run_checks(CheckInput(book=appendix), [20]) == []


def test_the_depth_the_owner_expects_fits_into_the_records(appendix: Book):
    works = appendix.work("SCR-003")
    send = next(a for a in works.actions if a.id == "SCR-003.send_order")
    assert len(send.failures) >= 6 and send.never and send.answer_lost and send.second_press
    assert {m.name for m in works.modes} == {"new", "change"}
    looks = appendix.looks_of("SCR-003")
    assert [x.name for x in looks.layouts] == ["The receipt", "On the counter", "One sentence"]
    for layout in looks.layouts:
        assert (layout.zones[0].from_percent, layout.zones[-1].to_percent) == (0, 100)
    ids = appendix.ids()
    assert "SCR-003.send_order.price_changed" in ids and "SCR-003.layout.A" in ids


def test_a_shape_is_closed():
    with pytest.raises(ValidationError):
        Line.model_validate({"id": "x", "text": "y", "colour": "red"})


def test_put_replaces_and_keeps_the_order():
    rows = [Rule(id="RUL-002", text="two"), Rule(id="RUL-001", text="one")]
    put(rows, Rule(id="RUL-002", text="new"))
    assert [(r.id, r.text) for r in rows] == [("RUL-001", "one"), ("RUL-002", "new")]


def test_the_key_of_an_answer_is_its_own_input():
    base = {"call": "c", "prompt": "1", "schema": "s", "route": "deep", "offline": True}
    given = {"lines": ["a"], "reask": [], "already": "", "examples": "", "other_calls": ""}
    key = book_key(**base, given=given)
    same = {
        "lines": ["a"],
        "reask": ["fix"],
        "already": "names",
        "examples": "a sheet",
        "other_calls": "x",
    }
    assert book_key(**base, given=same) == key
    assert book_key(**base, given={**given, "lines": ["b"]}) != key
    assert book_key(**{**base, "offline": False}, given=given) != key


def test_the_limits_are_read_from_data():
    lim = limits()
    assert (lim.screens_max, lim.portion_tokens_max) == (60, 28000)
    assert (lim.looks.layouts_main, lim.looks.layouts_ordinary) == (3, 2)


def _book() -> Book:
    book = Book()
    book.lines = [
        PackageLine(id="RUL-001", record="RUL-001", kind="rule", text="Two at most.", mark="said", words=["WRD-001"]),
        PackageLine(id="SCR-001.shows.1", record="SCR-001", kind="shows", text="The free times."),
        PackageLine(id="WRD-001", record="WRD-001", kind="words", text="two at most", mark="said"),
    ]  # fmt: skip
    book.rules = [Rule(id="RUL-001", text="Two at most.", origin="said", from_lines=["RUL-001"])]
    return book


def test_check_1_finds_a_line_nobody_used():
    book = _book()
    found = run_checks(CheckInput(book=book), [1])
    assert [(f.where, f.order) for f in found] == [("SCR-001.shows.1", "screen_works:SCR-001")]
    book.not_needed = [NotNeeded(what="SCR-001.shows.1", because="it is the same as the job")]
    assert run_checks(CheckInput(book=book), [1]) == []
    book.not_needed = []
    book.meta.only = ["SCR-002"]  # a partial book answers only for its own screens
    assert run_checks(CheckInput(book=book), [1]) == []


def test_check_8_finds_a_refused_thing_under_its_other_name_and_not_when_it_is_said_to_be_absent():
    book = _book()
    book.refused = [Refused(id="NIN-001", what="Chat between neighbours", also_called=["send a message to a neighbour"])]  # fmt: skip
    book.messages = [Message(id="MSG-001", when="now", text="Send a message to a neighbour")]
    found = run_checks(CheckInput(book=book), [8])
    assert [(f.where, f.order) for f in found] == [("MSG-001", "messages:MSG-001")]
    book.messages = [Message(id="MSG-001", when="now", text="There is no chat between neighbours.")]
    assert run_checks(CheckInput(book=book), [8]) == []
    files = {"looks/look-1.md": "A chat between neighbours opens from the left.\n"}
    assert [f.where for f in run_checks(CheckInput(book=book, files=files), [8])] == ["looks/look-1.md"]  # fmt: skip
    # a printed line says nothing new when its record has the finding, and code's own words are no sentences
    book.messages = [Message(id="MSG-001", when="now", text="Send a message to a neighbour, now!")]
    files = {
        "a.md": "| `m.1` | **Send a message** to a neighbour, now! | (D) |",
        "b.md": "- The user does not want “Chat between neighbours”, but it stands here: “x”.",
        "c.md": "- **Kind:** main screen, chat between neighbours",
        "d.md": "| `send_a_message` To a neighbour: come in |",
    }
    assert [f.where for f in run_checks(CheckInput(book=book, files=files), [8])] == ["MSG-001"]


def test_a_refused_name_that_was_approved_with_another_meaning_is_not_searched():
    book = _book()
    book.refused = [Refused(id="NIN-001", what="Stop somebody", also_called=["block"])]
    book.lines.append(PackageLine(id="RUL-002", record="RUL-002", kind="rule", text="Nobody blocks a time without using it."))  # fmt: skip
    book.rules.append(Rule(id="RUL-002", text="Nobody blocks a time without using it."))
    assert run_checks(CheckInput(book=book), [8]) == []


def test_the_name_book_is_read_off_the_records(appendix: Book):
    names = {(n.kind, n.name) for n in collect(appendix)}
    assert {
        ("operation", "sendOrder"),
        ("route", "order_check"),
        ("error", "price_changed"),
    } <= names
    assert ("action", "SCR-003.send_order") in names
    assert doubles(collect(appendix)) == []


def test_every_check_has_a_name():
    assert sorted(NAMES) == list(range(1, 21))
    assert set(numbers([])) <= {str(n) for n in NAMES}
