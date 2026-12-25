"""How long an answer may be: the words count, not the names; too long goes back with the number."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import short_enough, told
from mde_spec_agent.lanes.book.screen_works.schema import MomentRow, ScreenWorksIn, ScreenWorksOut


def answer(words: str) -> ScreenWorksOut:
    row = MomentRow(screen="SCR-001", key="opening", question="opening", moment="It opens", happens=words, from_lines=["SCR-001.shows.1"])  # fmt: skip
    return ScreenWorksOut(moments=[row])


def test_names_and_numbers_do_not_count() -> None:
    assert told(answer("Two words")) == len("It opens") + len("Two words")
    assert told(answer("one_name")) == len("It opens")


def test_too_long_goes_back_and_a_little_more_does_not() -> None:
    given = ScreenWorksIn(screens=["SCR-001"], most=100)
    assert short_enough(given, answer("a " * 48)) == []
    (error,) = short_enough(given, answer("a " * 60))
    assert "128 characters" in error and "at most 100" in error
    assert short_enough(given.model_copy(update={"most": 0}), answer("a " * 900)) == []
