"""Agent 4 in a book run (D-494 to D-496): it runs between the family check and the words, and alone on a copy."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from mde_spec_agent.calls.base import RunResult
from mde_spec_agent.lanes.book import STEPS, step_verify
from mde_spec_agent.lanes.book.screen_keep import VERIFIED
from mde_spec_agent.lanes.book.screen_works.mock import handle
from mde_spec_agent.lanes.book.screen_works.spec import CALL as WORKS
from mde_spec_agent.lanes.book.step_verify import BEFORE, REPORT
from mde_spec_agent.run.pipeline import BOOK_LAYOUT
from mde_spec_core.book import dumps
from mde_spec_core.book.screens import Action
from mde_spec_core.book.trace import read_trace
from mde_spec_core.verify_port import BookNote, BookReview

VERIFY_CALLS = {"ver.book.same", "ver.book.clash", "ver.book.thin", "ver.book.enrich"}


def test_the_step_stands_before_the_words_the_checks_and_the_printing() -> None:
    names = [n for stage in BOOK_LAYOUT for n in stage]
    at = names.index("book_verify")
    assert names[at - 1] == "book_family" and names[at + 1 :] == ["book_words", "book_check", "book_page", "book_print"]  # fmt: skip
    assert "book_verify" in STEPS


def test_a_run_asks_verify_and_writes_what_is_left_open(small, whole_run) -> None:
    folder: Path = whole_run(small)
    asked = {x.name for x in read_trace(folder) if x.kind == "call"}
    assert asked >= VERIFY_CALLS
    report = json.loads((folder / REPORT).read_text(encoding="utf-8"))
    assert report["schema"] == "spec.verify.v1" and "verify" in report["checked_by"]
    assert not [f for f in report["findings"] if f["severity"] == "blocker"]
    assert (folder / VERIFIED).is_file() and (folder / BEFORE).is_file()


def _go(run: Any, *names: str) -> None:
    async def go() -> None:
        for name in names:
            await STEPS[name](run.ctx)

    asyncio.run(go())


class _Finds:
    """A verifier that finds one thing on the first screen, or what the test gives it."""

    calls: tuple[Any, ...] = ()

    def __init__(self, review: Callable[[Any], BookReview]) -> None:
        self.make = review

    async def review(self, book: Any, ask: Any) -> BookReview:
        return self.make(book)


def _written(open_book, small, **answers: Any):
    run = open_book(small, answers=answers)
    _go(run, "book_loosen", "book_backbone", "book_looks", "book_freeze")
    _go(run, "book_anchors", "book_screens", "book_deepen", "book_family")
    return run


def _one_note(book: Any) -> BookReview:
    screen = book.works[0].id
    note = BookNote(
        screen=screen, half="works", source="thin", question="Say what the list shows when empty."
    )
    return BookReview(notes=[note])


def _verify(run: Any, monkeypatch: pytest.MonkeyPatch, find: Callable[[Any], BookReview]) -> dict[str, Any]:  # fmt: skip
    monkeypatch.setattr(step_verify, "load_book_verifier", lambda: _Finds(find))
    run.ctx.runner.asked.clear()
    _go(run, "book_verify")
    store, run_id = run.ctx.store, run.ctx.run_id
    return {
        "report": json.loads(store.read_text(run_id, REPORT)),
        "state": json.loads(store.read_text(run_id, VERIFIED)),
    }


def test_the_writer_is_asked_what_was_found_and_what_it_closes_is_not_left(open_book, small, monkeypatch) -> None:  # fmt: skip
    run = _written(open_book, small)
    out = _verify(run, monkeypatch, _one_note)
    writers = [node for call, node in run.ctx.runner.asked if call.endswith(".screen_works")]
    assert writers and run.book.works[0].id in writers[0]
    assert out["state"]["found"][0]["screen"] == run.book.works[0].id
    assert not [f for f in out["report"]["findings"] if "writer failed" in f["reason"]]


def test_a_writer_that_fails_is_said_and_stops_nothing(open_book, small, monkeypatch) -> None:
    run = _written(open_book, small)
    works = run.ctx.runner.answers
    flags = len(run.book.flags)

    def fails(given: Any) -> RunResult:
        return RunResult(output=handle(given), flagged=True, reason="no answer")

    works[WORKS.id] = fails
    out = _verify(run, monkeypatch, _one_note)
    assert [f for f in out["report"]["findings"] if "writer failed" in f["reason"]]
    assert len([f for f in run.book.flags if f.code == "fallback"]) == 0 and len(run.book.flags) <= flags + 1  # fmt: skip


def test_nothing_found_asks_no_writer_and_changes_no_sheet(open_book, small, monkeypatch) -> None:
    run = _written(open_book, small)
    before = dumps(run.book)
    out = _verify(run, monkeypatch, lambda book: BookReview())
    assert not run.ctx.runner.asked and dumps(run.book) == before
    assert out["report"]["findings"] == [] and out["state"]["rewrote"] == []


def test_a_check_that_did_not_run_is_said(open_book, small, monkeypatch) -> None:
    run = _written(open_book, small)
    out = _verify(run, monkeypatch, lambda book: BookReview(not_checked=["ver.book.same"]))
    assert out["report"]["findings"][0]["reason"].startswith("Verify did not check ver.book.same")


def test_what_waits_for_the_person_is_not_closed_by_a_writer(open_book, small) -> None:
    run = _written(open_book, small)
    screen = run.book.works[0].id
    one, two = run.book.work(screen).parts[:2]
    for line, words in ((one, "Hello"), (two, "Bye")):
        line.origin, line.stand_in, line.says = "open", f"until you decide: {words}", words
    was = {screen: run.book.work(screen).model_copy(deep=True)}
    now = run.book.work(
        screen
    )  # as a writer might leave it: one line closed and reworded, one left out
    now.parts[0].origin, now.parts[0].stand_in, now.parts[0].says = "decided", "", "App name"
    del now.parts[1]
    assert step_verify._keep_open(run.book, was) == [one.id, two.id]
    after = {p.id: (p.origin, p.stand_in, p.says) for p in run.book.work(screen).parts}
    assert after[one.id] == ("open", "until you decide: Hello", "Hello")
    assert after[two.id] == ("open", "until you decide: Bye", "Bye")
    assert step_verify._keep_open(run.book, was) == []


def test_a_new_line_of_a_rewrite_gets_an_id_of_its_own(open_book, small) -> None:
    run = _written(open_book, small)
    screen = run.book.works[0].id
    was = {screen: run.book.work(screen).model_copy(deep=True)}
    now = run.book.work(screen)
    part = now.parts[0].id
    now.actions.append(Action(id=part, label="Tick", does="sets the tick"))
    assert step_verify._one_id_each(run.book, was) == [f"{part}_action"]
    ids = [x.id for rows in (now.parts, now.actions) for x in rows]
    assert ids.count(part) == 1 and f"{part}_action" in ids
    assert step_verify._one_id_each(run.book, {screen: now.model_copy(deep=True)}) == []
