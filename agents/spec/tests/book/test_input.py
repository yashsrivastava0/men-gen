"""Step 1: every sentence of the package gets a number, main or ordinary, changes as lines, the research book's one reader."""

from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

import pytest

from evals.spec_book import mock_inputs
from mde_compass_intake.book_package import package_of_export, read_book_package
from mde_spec_agent.lanes.book.package_lines import package_lines
from mde_spec_agent.lanes.book.research_in import ResearchIn, UnreadableResearch, short_number
from mde_spec_agent.lanes.book.sorting import (
    families,
    fill_from_package,
    main_screen,
    whole_figure,
)
from mde_spec_core.book import Book, dumps
from mde_spec_core.book.works import Offer

OUTPUTS = Path(__file__).resolve().parents[4] / "evals" / "spec_book" / "packages"


def package(name: str):
    raw = json.loads((OUTPUTS / f"{name}.json").read_text(encoding="utf-8"))
    got = read_book_package(raw["brief"])
    assert got is not None
    return got


@pytest.mark.parametrize(("name", "least"), [("small-moving", 1000), ("medium-bakery", 1250)])
def test_every_sentence_of_a_real_package_gets_one_number(name: str, least: int):
    p = package(name)
    lines = package_lines(p)
    assert len(lines) >= least
    assert max(Counter(x.id for x in lines).values()) == 1
    texts = " ".join(f"{x.case} {x.text}" for x in lines)
    for s in p.screens:
        for x in s.lines:
            assert x.text in texts and x.case in texts
    for t in p.things:
        assert all(d in texts for d in t.details)
        assert all(st.how in texts and st.then in texts for st in t.states)
    assert {w.id for w in p.user_words} <= {x.id for x in lines}


@pytest.mark.parametrize(("name", "low", "high"), [("small-moving", 30, 50), ("medium-bakery", 30, 55)])  # fmt: skip
def test_main_or_ordinary_comes_from_data(name: str, low: int, high: int):
    p = package(name)
    book = Book()
    fill_from_package(book, p)
    share = 100 * sum(b.main for b in book.briefs) / len(book.briefs)
    assert low <= share <= high
    assert all(bool(b.main_because) == b.main for b in book.briefs)
    if (
        name == "medium-bakery"
    ):  # "Send order" makes an order: a review before sending is a main screen
        assert "Send order" in book.brief("SCR-003").main_because


def test_getting_in_is_not_main_by_a_button_alone(small):
    p = read_book_package(small["brief"])
    assert p is not None
    by_id = {s.id: main_screen(p, s)[0] for s in p.screens}
    assert by_id["SCR-001"] and by_id["SCR-005"]  # a main place; the first screen of a person
    assert by_id["SCR-002"]  # "Book it" makes a booking
    assert not by_id["SCR-004"]


def test_the_records_of_the_package_are_copied_word_for_word(small):
    p = read_book_package(small["brief"])
    assert p is not None
    book = Book()
    fill_from_package(book, p)
    rule = next(r for r in book.rules if r.id == "RUL-001")
    assert (rule.origin, rule.text) == ("said", "One flat has at most 2 booked times ahead.")
    assert next(r for r in book.rules if r.id == "RUL-003").origin == "approved"
    assert book.people[0].main_places == ["SCR-001", "SCR-003"]
    assert book.people[1].main_places == ["SCR-005"]
    assert book.open_points[0].stand_in and [o.text for o in book.open_points[0].options]
    assert book.refused[0].what == "Chat between neighbours"
    assert book.briefs[0].rules == ["RUL-001", "RUL-002"]
    again = Book()
    fill_from_package(again, p)
    assert dumps(again) == dumps(book)
    assert list(families(book.briefs)) == ["other"]


def test_what_the_user_answers_and_takes_becomes_a_line_said_by_the_user(small, open_book):
    first = open_book(small)
    first.book.offers = [
        Offer(id="OFF-01", title="Swap a time", what="Two people swap.", about=["SCR-003"]),
        Offer(id="OFF-02", title="A second house", what="More houses.", about=["SCR-001"]),
    ]
    run = open_book(
        small,
        previous=dumps(first.book),
        changes={"answers": {"CHK-001": "A week"}, "offers": {"OFF-01": True, "OFF-02": False}},
    )
    point = run.book.open_points[0]
    assert point.answer == "A week"
    assert run.book.line("CHK-001").mark == "said" and "A week" in run.book.line("CHK-001").text
    assert "OFF-01" in run.book.brief("SCR-003").lines
    assert [o.taken for o in run.book.offers] == [True, False]
    assert "OFF-02" not in {x.id for x in run.book.lines}
    # only what the change touches differs
    assert run.same_lines(["SCR-001"]) and not run.same_lines(["CHK-001"])


def test_research_is_read_in_one_place(research_file: Path):
    r = ResearchIn.load(research_file)
    assert r.mode == "book"
    assert (short_number("SCR-003"), short_number("RR-001"), short_number("FLW-002")) == ("S03", "L1", "P2")  # fmt: skip
    assert "Tubtime" in r.sheet("SCR-001") and r.sheet("SCR-005") == ""
    assert [y["id"] for y in r.layouts("SCR-001")] == ["Y01"]
    assert r.look()["directions"][0]["id"] == "D01"
    assert [o["id"] for o in r.offers()] == ["E01", "E02"]
    assert r.against()[0]["finds"] == "K03"
    assert "help.tubtime.example" in r.source_of("K01")
    assert r.look_ups()[0]["from"] == "L01"


def test_without_a_research_book_every_question_has_an_empty_answer(tmp_path: Path):
    for r in (ResearchIn(), ResearchIn.load(None)):
        assert r.mode == "none"
        assert not (r.sheet("SCR-001") or r.layouts("SCR-001") or r.look() or r.offers() or r.against() or r.look_ups())  # fmt: skip
    (tmp_path / "torn.json").write_text('{"items": [', encoding="utf-8")
    (tmp_path / "other.json").write_text('{"name": "no research"}', encoding="utf-8")
    for name in (
        "nothing.json",
        "torn.json",
        "other.json",
    ):  # a named file that cannot be used stops the run
        with pytest.raises(UnreadableResearch):
            ResearchIn.load(tmp_path / name)
    facts = ResearchIn({"items": [{"id": "RES-1", "statement": "A wash takes 90 minutes."}]})
    assert facts.mode == "facts" and facts.look_ups()[0]["answer"].startswith("A wash")
    assert facts.offers() == []


def test_the_big_package_is_made_by_code_and_holds_together():
    p = read_book_package(mock_inputs.big()["brief"])
    assert p is not None and len(p.screens) == 60
    known = {s.id for s in p.screens}
    assert all(t in known for s in p.screens for x in s.lines for t in (x.to, *x.or_to) if t)
    assert all(screen in known for path in p.paths for screen, _ in path.steps)
    assert len({s.name for s in p.screens}) == 60


@pytest.mark.parametrize(
    ("text", "want"),
    [
        ("Georgian first, English for guests from abroad.", ["ka", "en"]),
        ("Norwegian.", ["no"]),
        ("Portuguese (Brazil) and Spanish", ["pt", "es"]),
        ("whatever the phone says", ["de"]),  # nothing is named: the language of the talk
    ],
)
def test_the_languages_of_the_app_come_from_its_own_line(small, text: str, want: list[str]):
    package = small["brief"]["package"]
    package["language"] = "de"
    package["app"]["lines"] = [mock_inputs.line("languages", text)]
    p = read_book_package(small["brief"])
    assert p is not None
    book = Book()
    fill_from_package(book, p)
    assert (book.meta.language, book.meta.languages) == (want[0], want)


@pytest.mark.parametrize(
    ("given", "kept"),
    [
        ("8 in the", "8"),
        ("2 3 and", "2"),
        ("8 o'clock in the evening", "8 o'clock in the evening"),
        ("90 days", "90 days"),
        ("40", "40"),
        ("1 piece at least", "1 piece at least"),
    ],
)
def test_a_figure_whose_unit_was_cut_off_keeps_only_its_number(given: str, kept: str) -> None:
    assert whole_figure(given) == kept


def test_a_book_written_by_the_code_of_agent_2_is_read_whole() -> None:
    """The example book of agent 2, printed by its own code on its branch (2026-12-25): the shape both sides agreed on."""
    path = Path(__file__).parents[1] / "fixtures" / "book" / "research-book-by-agent-2.json"
    r = ResearchIn.load(path)
    assert r.mode == "book"
    assert "first question: Is the tool there" in r.sheet("SCR-001")
    assert r.in_short("SCR-001").startswith("S01 Shelf")
    assert len(r.layouts("SCR-001")) == 2 and len(r.layouts("SCR-002")) == 1
    assert r.look()["directions"][0]["name"] == "Shadow board"
    assert r.content(["SCR-001"])[0]["entries"] and r.offers()[0]["id"] == "E01"
    assert r.hints(["FTR-003"])[0]["id"] == "H01"
    assert "7 days" in r.look_ups()[0]["answer"]
    [two] = r.disagree()
    assert two["numbers"] == ["R02"] and "7 days [K10, 2026-06-12] or 14 days [K14" in two["text"]
    for number in ("K01", "Y01", "J01", "H01", "E01"):
        assert r.source_of(number).startswith(number)


def test_a_package_and_a_research_book_with_short_numbers_speak_of_the_same_records() -> None:
    """Both as the other agent 1 and agent 2 write them (D-411). The book also maps still older numbers, where FTR-014 may
    be a refused thing and not the feature F14; that map is never used."""
    tools = Path(__file__).parents[4] / "packages/compass-intake/tests/fixtures/package"
    p = package_of_export(json.loads((tools / "toolshelf-export.json").read_text("utf-8")))
    assert p is not None
    path = Path(__file__).parents[1] / "fixtures" / "book" / "research-book-by-agent-2.json"
    data = json.loads(path.read_text("utf-8")) | {"refs": {"SCR-001": "S02"}}
    r = ResearchIn(data, numbers=[x.id for x in package_lines(p)])
    assert r.in_short("SCR-001").startswith("SCR-001 Shelf")
    assert not re.search(r"\b[SFPRW]0\d\b", r.sheet("SCR-001").split("finds:")[0])
    [two] = r.disagree()
    assert two["numbers"] == ["RUL-002"]
    data["finds"][0]["quote"] = "Works on the S02 phone"
    r = ResearchIn(data, numbers=["SCR-002"])
    assert "Works on the S02 phone" in json.dumps(r.data["finds"][0])
