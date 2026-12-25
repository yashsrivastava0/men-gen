"""A wrong line is put right by a change of its words; whatever is right on the sheet stays letter by letter."""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pytest
from support.book_writing import IN_EXAMPLE, context, evidence, example, work_list

from mde_research_agent.book.check_known import Known
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.mend import apply, mend
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.calls.book.mend import ChangeRec, MendIn, MendOut
from mde_research_agent.domain.book import FeatureSheet, ResearchBook, Sheet


def _world(
    tmp_path: Path, *changes: ChangeRec
) -> tuple[BookContext, Evidence, ResearchBook, Known, Any]:
    answer = {"rsch.book.mend": lambda _: MendOut(changes=list(changes))} if changes else None
    book = example()
    ctx, gateway = context(tmp_path, work_list(IN_EXAMPLE), overrides=answer)
    return ctx, evidence(book), book, Known.of_book(ctx, book), gateway


def _different(a: Sheet, b: Sheet) -> list[tuple[str, str]]:
    rows = zip(sheet_text(a).splitlines(), sheet_text(b).splitlines(), strict=True)
    return [(x, y) for x, y in rows if x != y]


def _first(sheet: FeatureSheet) -> tuple[str, str]:
    """The address of a step, and three words that stand in it."""
    return f"{sheet.id}.steps.1", " ".join(sheet.steps[0].text.split()[1:4])


async def test_only_the_named_words_of_the_named_line_change(tmp_path: Path) -> None:
    sheet = example().features[0]
    line, old = _first(sheet)
    ctx, ev, _, known, gateway = _world(tmp_path, ChangeRec(line=line, old=old, new="the shed"))
    out = await mend(ctx, ev, known, {sheet.id: sheet}, {sheet.id: ["F01: “a” does not fit."]})
    [(before, after)] = _different(sheet, out[sheet.id])
    assert before.startswith(f"{line} ") and before.replace(old, "the shed") == after
    asked: list[MendIn] = [i for c, i in gateway.calls if c == "rsch.book.mend"]
    assert "WRONG on F01" in asked[0].text and before in asked[0].text
    assert [t.name for t in read_trace(ctx.folder) if t.kind == "note"] == ["changed"]


CHANGES: dict[str, tuple[ChangeRec, str]] = {
    "words that do not stand there": (
        ChangeRec(line="F01.steps.1", old="nobody wrote this", new="x"),
        "do not stand in this line",
    ),
    "a line that is not there": (
        ChangeRec(line="F01.steps.99", old="a", new="b"),
        "no such line",
    ),
    "a part instead of a line": (ChangeRec(line="F01.steps", old="", new="b"), "no such line"),
    "the opening line goes": (ChangeRec(line="F01.in_short", old="", new=""), "cannot be without"),
    "a number out of nowhere": (
        ChangeRec(line="F01.steps.1", old="", new="A household keeps a tool for 4711 days."),
        "break a rule: number",
    ),
    "something the user refused": (
        ChangeRec(
            line="F01.steps.1", old="", new="A chat between households opens.", mark="advice"
        ),
        "break a rule: refused",
    ),
    "a find that is not there": (
        ChangeRec(line="F01.steps.1", old="", new="Tools stand in a list.", rests_on=["K999"]),
        "break a rule",
    ),
}


@pytest.mark.parametrize(("change", "why"), CHANGES.values(), ids=CHANGES.keys())
def test_a_change_that_does_not_hold_leaves_the_sheet_as_it_was(
    tmp_path: Path, change: ChangeRec, why: str
) -> None:
    _, _, book, known, _ = _world(tmp_path)
    sheet = book.features[0]
    new, said = apply(known, sheet, change)
    assert new is sheet and why in said


def test_words_on_a_button_and_in_a_state_change_too_but_never_the_marks(tmp_path: Path) -> None:
    _, _, book, known, _ = _world(tmp_path)
    screen = next(s for s in book.screens if s.buttons)
    button = screen.buttons[0]
    change = ChangeRec(line=f"{screen.id}.buttons.1", old=button.name, new="Fetch it")
    new, said = apply(known, screen, change)
    assert not said and new.buttons[0].name == "Fetch it"
    assert (new.buttons[0].mark, new.buttons[0].rests_on) == (button.mark, button.rests_on)


def test_words_may_go_over_the_border_of_two_entries_of_a_list(tmp_path: Path) -> None:
    _, _, book, known, _ = _world(tmp_path)
    screen = next(s for s in book.screens if any(len(b.states) > 1 for b in s.buttons))
    n, button = next((n, b) for n, b in enumerate(screen.buttons, 1) if len(b.states) > 1)
    both = f"{button.states[0]}; {button.states[1]}"
    change = ChangeRec(line=f"{screen.id}.buttons.{n}", old=both, new="ready: a full circle")
    new, said = apply(known, screen, change)
    assert not said
    assert new.buttons[n - 1].states == ["ready: a full circle", *button.states[2:]]


def test_a_space_at_the_edge_of_the_words_stays(tmp_path: Path) -> None:
    _, _, book, known, _ = _world(tmp_path)
    sheet = book.features[0]
    first, second, rest = sheet.steps[0].text.split(" ", 2)
    change = ChangeRec(line="F01.steps.1", old=f" {second} ", new=" really ")
    new, said = apply(known, sheet, change)
    assert not said and new.steps[0].text == f"{first} really {rest}"


async def test_lines_that_go_do_not_move_the_others_away_under_a_change(tmp_path: Path) -> None:
    sheet = example().features[0]
    n = len(sheet.steps)
    assert n >= 3
    gone = [ChangeRec(line=f"F01.steps.{i}", old="", new="") for i in (1, 2)]
    last = " ".join(sheet.steps[-1].text.split()[1:3])
    ctx, ev, _, known, _ = _world(
        tmp_path, *gone, ChangeRec(line=f"F01.steps.{n}", old=last, new="the shed")
    )
    out = await mend(ctx, ev, known, {"F01": sheet}, {"F01": ["F01: wrong"]})
    new = out["F01"]
    assert isinstance(new, FeatureSheet)
    assert [x.text for x in new.steps] == [
        *(x.text for x in sheet.steps[2:-1]),
        sheet.steps[-1].text.replace(last, "the shed"),
    ]


def test_an_open_question_can_be_added(tmp_path: Path) -> None:
    _, _, book, known, _ = _world(tmp_path)
    sheet = book.features[0]
    words = "Who opens the shed when a household has lost its key?"
    new, said = apply(known, sheet, ChangeRec(line="F01.left_open", old="", new=words))
    assert not said and new.left_open[-1].text == words
    assert new.left_open[:-1] == sheet.left_open


async def test_sheets_share_a_call_as_far_as_they_fit(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    ctx, ev, book, known, gateway = _world(tmp_path)
    sheets: dict[str, Sheet] = {s.id: s for s in book.features}
    wrong = {i: [f"{i}: “x” does not fit."] for i in sheets}

    def groups() -> Sequence[int]:
        return [len(i.sheets) for c, i in gateway.calls if c == "rsch.book.mend"]

    same = await mend(ctx, ev, known, sheets, wrong)
    assert groups() == [len(sheets)] and same == sheets
    gateway.calls.clear()
    small = writing().model_copy(update={"mend_chars": 10})
    monkeypatch.setattr("mde_research_agent.book.mend.writing", lambda: small)
    await mend(ctx, ev, known, sheets, {i: [f"{i}: “y” does not fit."] for i in sheets})
    assert groups() == [1] * len(sheets)


async def test_a_line_that_two_notes_send_away_goes_once(tmp_path: Path) -> None:
    """The second removal would hit the innocent line that moved up into its place."""
    sheet = example().features[0]
    twice = [ChangeRec(line="F01.steps.1", old="", new="")] * 2
    ctx, ev, _, known, _ = _world(tmp_path, *twice)
    out = await mend(ctx, ev, known, {"F01": sheet}, {"F01": ["F01: wrong"]})
    new = out["F01"]
    assert isinstance(new, FeatureSheet) and new.steps == sheet.steps[1:]


def test_what_everybody_does_rests_on_nothing(tmp_path: Path) -> None:
    _, _, book, known, _ = _world(tmp_path)
    sheet = book.features[0]
    assert sheet.steps[0].rests_on
    words = "A household touches a tool in the list, and the page of this tool opens."
    change = ChangeRec(line="F01.steps.1", old="", new=words, mark="usual")
    new, said = apply(known, sheet, change)
    assert not said, said
    assert (new.steps[0].text, new.steps[0].mark, new.steps[0].rests_on) == (words, "usual", [])


def test_a_word_is_a_whole_word_and_a_number_a_whole_number(tmp_path: Path) -> None:
    _, _, book, known, _ = _world(tmp_path)
    sheet = book.features[0]
    line = sheet.steps[0].model_copy(
        update={"text": "The unread rows stand first; read rows sink."}
    )
    sheet = sheet.model_copy(update={"steps": [line, *sheet.steps[1:]]})
    new, said = apply(known, sheet, ChangeRec(line="F01.steps.1", old="read", new="old"))
    assert not said and new.steps[0].text == "The unread rows stand first; old rows sink."
    new, said = apply(known, sheet, ChangeRec(line="F01.steps.1", old="sin", new="shrin"))
    assert not said and "shrink" in new.steps[0].text, "a part of a word only when no word fits"
    line = line.model_copy(update={"text": "Page 24 of the list opens."})
    sheet = sheet.model_copy(update={"steps": [line, *sheet.steps[1:]]})
    assert apply(known, sheet, ChangeRec(line="F01.steps.1", old="4 ", new="5 "))[1]
