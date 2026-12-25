"""A sentence that a decision fixes word for word must stand somewhere in the book."""

from __future__ import annotations

from pathlib import Path

import pytest

from mde_spec_core.book.book import Book, load
from mde_spec_core.book.checking import CheckInput
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.works import Decision

S = "SCR-003"


@pytest.fixture
def book() -> Book:
    return load(Path(__file__).parents[1] / "fixtures/book/appendix-a.json")


def _with(book: Book, decision: str, *about: str) -> list[str]:
    book.decisions = [
        Decision(id="DEC-900", question="What stands there?", decision=decision, about=list(about or (S,)), reason="r", origin="decided")
    ]  # fmt: skip
    return [f.what for f in run_checks(CheckInput(book=book), [6]) if "DEC-900" in f.what]


def test_a_decided_sentence_that_no_sheet_holds_is_a_hole(book: Book):
    told = _with(
        book,
        "After signing in the screen says “Nothing is on its way yet. Please touch the last button.”",
    )
    assert len(told) == 2 and "Nothing is on its way yet." in told[0]


def test_it_may_stand_there_with_other_words_around_it_and_with_values(book: Book):
    book.work(S).parts[0].says = "Nothing is on its way yet for {day}."
    assert _with(book, 'It says "Nothing is on its way yet."') == []


def test_what_must_not_be_said_and_short_words_are_no_hole(book: Book):
    assert _with(book, "It never says “Your parcel has been lost for good.”") == []
    assert _with(book, "It says “Try again.”") == []


def test_a_screen_without_a_sheet_may_still_get_it(book: Book):
    assert _with(book, "It says “Nothing is on its way yet for you.”", S, "SCR-099") == []
