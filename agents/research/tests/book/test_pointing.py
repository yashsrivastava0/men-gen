"""Open points name an entry by its kind and its words, never by a place in the file."""

from __future__ import annotations

from pathlib import Path

from book.test_sheets_doubles import run_with

from mde_research_agent.book.checks import finish
from mde_research_agent.book.pointing import in_words
from mde_research_agent.domain import book as b
from mde_research_agent.domain.book_run import BuilderQuestion


def _sheets() -> dict[str, b.SheetBase]:
    f = b.FeatureSheet(
        number="F01",
        name="Lend",
        states=[
            b.StateNote(state="Loading", text="Grey rows.", mark="usual"),
            b.StateNote(state="The server says “no”.", text="A line.", mark="usual"),
        ],
        steps=[b.Line(text="A touch on the row " + "and so on " * 30, mark="usual")],
    )
    p = b.JourneySheet(
        number="P01",
        name="First time",
        messages=[b.MessageNote(when="The tool is back", text="Thanks.", mark="usual")],
        ways=[b.AppWay(app="X01", steps=[b.Line(text="One touches the shelf.", mark="usual")])],
    )
    return {"F01": f, "P01": p}


def test_a_place_becomes_the_name_of_its_entry() -> None:
    s = _sheets()
    assert in_words("F01 states[1] holds.", s, "P01") == "F01 state “The server says no” holds."
    assert in_words("What if states[0] stays?", s, "F01") == "What if state “Loading” stays?"
    said = in_words("messages[0] of P01 differs.", s, "F01")
    assert said == "message “The tool is back” of P01 differs."
    said = in_words("F01 (states[0], states[1]) and P01 say", s, "P01")
    assert said == "F01 (state “Loading”, state “The server says no”) and P01 say"
    assert in_words("ways[0].steps[0].text", s, "P01") == "step “One touches the shelf”"
    long = in_words("By steps[0] it opens.", s, "F01")
    assert long.startswith("By step “A touch on the row and so on") and " …” it opens." in long


def test_what_is_no_place_stays_and_what_does_not_exist_loses_its_number() -> None:
    s = _sheets()
    text = "“[14 May]. Machine [1] is free.” The reports are closed. [2] flats know."
    assert in_words(text, s, "F01") == text
    assert in_words("F09 states[4] and F01 limits[7]", s, "F01") == "F09 state and F01 limit"


async def test_an_open_point_keeps_its_words_through_the_last_check(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path)
    sheet = state.sheets.features[0]
    sheet.states[0].text = "The line stays for 4 seconds in the record of S01."
    ctx.pack.index()
    state.builder_last = [
        BuilderQuestion(
            order=sheet.number,
            text=f"How long does it stay: {sheet.number} states[0] says 4 seconds?",
            answer_by="spec",
            safe_answer=f"4 seconds, as {sheet.number} states[0] says. It goes after 77 days.",
        )
    ]
    sheet.states[0].mark = "advice"
    book = await finish(ctx, state)
    out = next(x for x in book.features if x.number == sheet.number).open_points[-1]
    assert out.question.endswith("says 4 seconds?") and "[0]" not in out.question
    assert sheet.states[0].state in out.question
    assert "77" not in out.until_then  # a figure no sheet, no find and no package holds
