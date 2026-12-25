"""Texts, the test list, pretend data and checks 14, 15, 16 and 18, on Appendix A and small made-up records."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from mde_spec_core.book import Book, CheckInput, Finding, loads, testlist
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.pretend import pretend_json, row_problems, worked_out
from mde_spec_core.book.screens import Input
from mde_spec_core.book.texts import (
    figures,
    page_points,
    placeholders,
    texts_of,
    with_words,
    words_json,
)
from mde_spec_core.book.works import (
    Branch,
    DataField,
    OpenPoint,
    PathSheet,
    PathStep,
    PretendRow,
    Thing,
    Word,
)

FIXTURE = Path(__file__).parents[1] / "fixtures" / "book" / "appendix-a.json"


@pytest.fixture
def book() -> Book:
    return loads(FIXTURE.read_text(encoding="utf-8"))


def found(book: Book, check: int) -> list[Finding]:
    return run_checks(CheckInput(book=book), [check])


def test_the_checks_stay_quiet_on_appendix_a(book):
    assert [f for n in (14, 15, 16, 18) for f in found(book, n)] == []


def test_every_text_gets_a_key_of_its_record(book):
    keys = {w.key: w for w in texts_of(book)}
    assert keys["order_check.send_order"].text == "Send order"
    assert keys["order_check.send_order.closed_new"].where == "SCR-003.send_order.closed_new"
    assert keys["order_check.title"].text == "Check my order"
    assert "order.state.ordered" in keys and "message.msg_005" in keys
    assert len(keys) == len(texts_of(book))


def test_figures_and_placeholders_ignore_digits_and_separators():
    assert figures("4,80 und {count} mal 2") == ["2", "480"]
    assert figures("٤٫٨٠") == figures("480")
    assert placeholders("{day}: {next_day}") == ["day", "next_day"]


def _translated(book: Book, **change: str) -> Book:
    book.meta.languages = ["en", "ar"]
    drafts = texts_of(book)
    book.words = list(drafts)
    for w in drafts:
        text = change.get(w.key, "نص " + " ".join(f"{{{p}}}" for p in placeholders(w.text)))
        if w.key not in change:
            text += " " + " ".join(figures(w.text))
        book.words.append(Word(key=w.key, language="ar", text=text, where=w.where))
    return book


def test_a_missing_text_wrong_placeholder_or_figure_is_found(book):
    assert found(_translated(book), 14) == []
    key = "order_check.send_order.closed_new"
    wrong = found(_translated(book, **{key: "{day} فقط"}), 14)
    assert [f.order for f in wrong] == [f"words:{key}"] and "placeholders" in wrong[0].what
    gone = _translated(book)
    gone.words = [w for w in gone.words if not (w.key == key and w.language == "ar")]
    assert "missing in ar" in found(gone, 14)[0].what
    number = found(_translated(book, **{"order_check.title": "3 طلبات"}), 14)
    assert "other figures" in number[0].what
    invented = _translated(book)
    invented.words[0] = invented.words[0].model_copy(update={"text": "Only 37 left"})
    assert any("37" in f.what for f in found(invented, 14))
    assert json.loads(words_json(invented, "ar"))["order_check.title"]


def test_without_words_only_the_missing_language_is_said(book):
    book.meta.languages = ["en", "ar"]
    assert [f.what for f in found(book, 14)] == ["No text stands in the language ar."]


@pytest.mark.parametrize(
    "text",
    [
        "Call us on +49 30 1234567 today",
        "Write to anna@bakery-shop.de",
        "Visit us at Harbour Street 12",
        "That costs €93.70",
    ],
)
def test_invented_facts_are_found(book, text):
    book.page.in_short = text
    assert [f.check for f in found(book, 15)] == [15]


@pytest.mark.parametrize(
    "text",
    [
        "Call +1 202 555 0142",
        "Write to anna@example.com",
        "482 916 is your code",  # stands in the package
        "Ordered on 2027-01-05",
        "Paid at {time}",
        "b3f8d210-5a6c-4e19-8d27-000000000001",  # the number of a record
        "12345678-1234-4000-8000-000000000001",
    ],
)
def test_examples_package_facts_and_dates_are_not_invented(book, text):
    book.page.in_short = text
    assert found(book, 15) == []


THING = Thing(
    id="ENT-009",
    name="ShelfItem",
    label="item",
    means="a thing on the shelf",
    screens=["SCR-003"],
    fields=[
        DataField(id="ENT-009.id", name="id", type="id", means="number"),
        DataField(
            id="ENT-009.title", name="title", type="text", means="name", limits="1 to 20 characters"
        ),  # fmt: skip
        DataField(id="ENT-009.photo", name="photo", type="picture", means="a picture"),
        DataField(id="ENT-009.lines", name="lines", type="list", many=True, means="parts"),
        DataField(
            id="ENT-009.total",
            name="total",
            type="money",
            means="sum",
            formula="sum(lines.quantity * lines.price)",
        ),  # fmt: skip
        DataField(
            id="ENT-009.owner", name="owner", type="reference", refers_to="Person", means="who"
        ),  # fmt: skip
    ],
)


def _row(**more):
    values = {
        "id": "shelf_item-1",
        "title": "Blue boots",
        "photo": "boots",
        "lines": [{"quantity": 2, "price": 480}, {"quantity": 40, "price": 55}],
        "total": 3160,
        "owner": "person-1",
    }
    return PretendRow(thing="ShelfItem", values={**values, **more})


def test_pretend_data_that_fits_is_quiet_and_every_misfit_is_said(book):
    book.things.append(THING)
    person = PretendRow(thing="Person", values={"id": "person-1"})
    book.things.append(Thing(id="ENT-010", name="Person", label="person", means="who"))
    book.pretend = [_row(), person]
    assert found(book, 16) == [f for f in found(book, 16) if "Order" in f.what]
    book.pretend = [_row(total=3161, title="x" * 30, owner="person-9", colour="red"), person]
    text = " ".join(f.what for f in found(book, 16))
    for part in ("3160", "30 characters", "person-9", "no such field"):
        assert part in text
    broken = _row()
    del broken.values["photo"]
    broken.set = "broken"
    assert row_problems(THING, broken.values, {}, broken=True) == []
    assert row_problems(THING, broken.values, {}) == ["photo: is needed and missing"]
    running = THING.model_copy(update={"fields": [DataField(id="THG-001.number", name="number", type="whole_number", means="x", formula="max(number) + 1")]})  # fmt: skip
    assert row_problems(running, {"number": 7}, {}) == []  # one row does not know those before it
    assert worked_out("sum(lines.quantity * lines.price)", _row().values) == 3160
    assert worked_out("__import__('os')", {}) is None
    # orders another thing points at can be counted, a list of numbers is still added up
    assert worked_out("count(missed)", {"missed": ["order-1", "order-2"]}) == 2
    assert worked_out("count(missed)", {"missed": []}) == 0
    assert worked_out("sum(steps)", {"steps": [2, 5]}) == 7
    exported = json.loads(pretend_json(book))
    assert exported["typical"]["ShelfItem"][0]["id"] == "shelf_item-1"


def test_empty_praise_is_found_in_several_languages(book):
    book.page.in_short = "A user-friendly app."
    book.page.will_be_built = ["Ein intuitives Erlebnis für alle."]
    assert sorted(f.check for f in found(book, 18)) == [18, 18]


def test_the_test_list_covers_screens_paths_and_rules(book):
    text = testlist.tests_md(book)
    assert "SCR-003.t1" in text and "FLW-002" in text and "- Given" in text
    assert text.count("**T-001**") == 1 and "RUL-061" in text
    assert testlist.tests_md(Book()) == "# Tests\n"


def test_the_page_asks_expensive_points_first(book):
    book.open_points = [
        OpenPoint(id="CHK-001", question="a", stand_in="x"),
        OpenPoint(id="CHK-002", question="b", stand_in="y", expensive=True),
        OpenPoint(id="CHK-003", question="c", stand_in="z", answer="done"),
    ]
    assert [p.id for p in page_points(book, 5)] == ["CHK-002", "CHK-001"]
    assert [p.id for p in page_points(book, 1)] == ["CHK-002"]


def test_a_sentence_inside_a_note_has_a_key_and_gets_its_wording(book):
    """A question before something is lost, or "we do not know yet", stood only in notes: no other language had them."""
    works = book.work("SCR-003")
    a = next(x for x in works.actions if x.id == "SCR-003.send_order")
    a.danger = "“Send it now? It cannot be taken back.” “Yes, send it” / “No”. The label “Send order” stays."
    a.answer_lost = "The row stays: “We do not know yet. Please touch “Look again”.” Then as before … “half a …”"
    works.inputs.append(
        Input(id="SCR-003.note", what="A free text, called “My note”, such as “14 June”.", when_wrong="While typing: “100 letters at most.”", origin="usual", reason="x")
    )  # fmt: skip
    works.parts[0].says, works.parts[0].format = "Order for {day}", "“Order for Friday”; later “Too late now.”; “It costs 4.80.”"  # fmt: skip
    keys = {w.key: w.text for w in texts_of(book)}
    assert keys["order_check.send_order.asks"] == "Send it now? It cannot be taken back."
    assert [keys[f"order_check.send_order.asks_{n}"] for n in (2, 3)] == ["Yes, send it", "No"]
    assert "Send order" not in [t for k, t in keys.items() if ".asks" in k]
    assert (
        keys["order_check.send_order.answer_lost"]
        == "We do not know yet. Please touch “Look again”."
    )
    assert keys["order_check.note.label"] == "My note"
    assert keys["order_check.note.wrong"] == "100 letters at most."
    part = works.parts[0].id.partition(".")[2]
    assert [t for k, t in keys.items() if k.startswith(f"order_check.{part}.reads")] == ["Too late now."]  # fmt: skip

    book.words = [w.model_copy(update={"text": "Send now? There is no way back."}) if w.key == "order_check.send_order.asks" else w for w in texts_of(book)]  # fmt: skip
    shown = next(x for x in with_words(book).work("SCR-003").actions if x.id == a.id)
    assert shown.danger.startswith("“Send now? There is no way back.” “Yes, send it”")


def _worded(book: Book) -> dict[str, str]:
    """Word every text as its writer would: another wording, and the sentence it was made from."""
    book.words = [
        w.model_copy(update={"text": f"{w.text} ·", "draft": w.text}) for w in texts_of(book)
    ]
    return {w.key: w.draft for w in book.words}


def test_a_text_keeps_its_key_when_another_comes_in_before_it(book):
    """Keys were counted by position: with one more reason in front, every grey button after it gave the wrong reason."""
    a = next(x for x in book.work("SCR-003").actions if x.id == "SCR-003.send_order")
    a.danger = "“Send it now? It is final.” “Yes, send it”"
    before = _worded(book)
    first = a.works_when[0]
    a.works_when.insert(0, first.model_copy(update={"id": "x", "says_otherwise": "Please wait a moment."}))  # fmt: skip
    a.danger = "“You are not signed in.” Then: “Send it now? It is final.” “Yes, send it”"
    now = {w.key: w.text for w in texts_of(book)}
    assert {k: now[k] for k in before} == before  # not one key means something else now
    assert {now[k] for k in set(now) - set(before)} == {
        "Please wait a moment.",
        "You are not signed in.",
    }
    shown = next(x for x in with_words(book).work("SCR-003").actions if x.id == a.id)
    assert shown.works_when[0].says_otherwise == "Please wait a moment."  # has no words yet
    assert shown.works_when[1].says_otherwise == f"{first.says_otherwise} ·"
    assert (
        shown.danger
        == "“You are not signed in.” Then: “Send it now? It is final. ·” “Yes, send it ·”"
    )
    a.works_when[
        0
    ].says_otherwise = (
        "One moment, please."  # said in other words: the place is the same, so is the key
    )
    assert {w.key for w in texts_of(book)} == set(now)


def test_words_made_from_another_sentence_do_not_count(book):
    a = next(x for x in book.work("SCR-003").actions if x.id == "SCR-003.send_order")
    _worded(book)
    a.says = "Something quite different."
    shown = next(x for x in with_words(book).work("SCR-003").actions if x.id == a.id)
    assert shown.says == "Something quite different."
    assert [f.what for f in found(book, 14) if "another sentence" in f.what]


def test_two_texts_that_change_places_are_not_put_into_each_other(book):
    a = next(x for x in book.work("SCR-003").actions if x.id == "SCR-003.send_order")
    a.danger = "“Is it right?” or “Is it so?”"
    book.words = [w.model_copy(update={"draft": w.text}) for w in texts_of(book)]
    turned = {"Is it right?": "Is it so?", "Is it so?": "Is that all?"}
    for w in book.words:
        w.text = turned.get(w.text, w.text)
    shown = next(x for x in with_words(book).work("SCR-003").actions if x.id == a.id)
    assert shown.danger == "“Is it so?” or “Is that all?”"


def test_a_wording_reaches_its_examples_in_layouts_paths_and_tests(book):
    """Builders found two sentences for one thing: the sheet in its final words, the layout with the example of the draft."""
    works, looks = book.work("SCR-003"), book.looks_of("SCR-003")
    part, piece = works.parts[0], next(p for x in looks.layouts for z in x.zones for p in z.parts if p.part)  # fmt: skip
    part.says = "{count} are in your order."
    piece.content = "Rye loaf; 2 are in your order.; 2.40"
    works.tests[0].then = "It says “2 are in your order.”, not “2 are in your bag.”"
    book.paths = [PathSheet(id="FLW-1", name="x", origin="usual", steps=[PathStep(screen="SCR-003", does="Reads “2 are in your order.”")])]  # fmt: skip
    _worded(book)
    word = next(w for w in book.words if w.draft == part.says)
    word.text = "In your order: {count}"
    shown = with_words(book)
    first = next(p for x in shown.looks_of("SCR-003").layouts for z in x.zones for p in z.parts if p.part)  # fmt: skip
    assert first.content == "Rye loaf; In your order: 2; 2.40"
    assert shown.work("SCR-003").tests[0].then == "It says “In your order: 2”, not “2 are in your bag.”"  # fmt: skip
    assert shown.paths[0].steps[0].does == "Reads “In your order: 2”"
    assert with_words(shown) == shown


def test_a_path_quotes_only_what_a_screen_says(book):
    says = next(a for a in book.work("SCR-003").actions if a.id == "SCR-003.send_order").works_when[0].says_otherwise  # fmt: skip
    book.paths = [
        PathSheet(
            id="FLW-1",
            name="x",
            origin="usual",
            steps=[PathStep(screen="SCR-003", does=f"Sees “{says}”")],
            branches=[
                Branch(id="FLW-1.b1", at=1, case="closed", way_out="It says “Ordering for Saturday has closed.”", origin="usual"),
                Branch(id="FLW-1.b2", case="x", way_out="“Nobody wrote this one.”", leads_to="SCR-999", origin="usual"),
            ],
        )
    ]  # fmt: skip
    holes = [f for f in found(book, 14) if f.order == "paths:FLW-1"]
    assert [f.where for f in holes] == ["FLW-1.b1"]  # SCR-999 is not written: nobody can know
    assert "SCR-003 says “Ordering for {day} has just closed." in holes[0].fix


def test_an_invented_price_is_found_in_a_sentence_that_was_not_worded_yet(book):
    _worded(book)
    assert not found(book, 15)
    book.work("SCR-003").parts[0].says = "Today only €7.90"
    assert ["€7.90" in f.what for f in found(book, 15)] == [True]
