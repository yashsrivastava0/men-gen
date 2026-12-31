"""A live run never passes a stand-in off as the book: tried again, told, redone on resume, never approvable."""

from __future__ import annotations

import asyncio

import pytest

from mde_spec_agent.calls.base import FailedParts, NothingAnswers, RunResult
from mde_spec_agent.lanes.book.engine import book_step, open_run
from mde_spec_agent.lanes.book.maker import BookIn, BookOut, make


class In(BookIn):
    numbers: list[str] = []
    research: str = ""


class Out(BookOut):
    said: list[str] = []


CALL = make("things", version=1, given=In, answer=Out, route="deep", untrusted=("numbers", "research"), fallback=lambda g: Out(said=["stand-in"]))  # fmt: skip


def go(work):
    return asyncio.run(work)


def answer(given: In):
    bad = "bad" in given.numbers
    return RunResult(output=Out(said=["written"]), flagged=bad, reason="timed out" if bad else "")


def live(open_book, small):
    run = open_book(small, answers={CALL.id: answer})
    run.ctx.offline = False
    return run


def test_a_failed_live_call_is_tried_once_more_and_is_redone_by_a_resume(small, open_book):
    run = live(open_book, small)
    go(run.ask(CALL, In(numbers=["good"]), order="good"))
    got = go(run.ask(CALL, In(numbers=["bad"]), order="bad"))
    nodes = [node for _, node in run.ctx.runner.asked]
    assert got.flagged and nodes[-2:] == [f"{CALL.id}:bad:1", f"{CALL.id}:bad:1:again"]
    assert run.broken() == ["things (bad)"] and run.broken(("look",)) == []
    # within the same run the stand-in is remembered; after a resume it is asked again
    assert go(run.ask(CALL, In(numbers=["bad"]), order="bad")).saved
    run.ctx.book = None
    again = open_run(run.ctx)
    assert go(again.ask(CALL, In(numbers=["good"]), order="good")).saved
    assert not go(again.ask(CALL, In(numbers=["bad"]), order="bad")).saved


def test_a_live_run_whose_first_calls_all_fail_stops(small, open_book):
    run = live(open_book, small)
    go(run.ask(CALL, In(numbers=["bad", "a"]), order="a"))
    with pytest.raises(NothingAnswers, match="all failed"):
        go(run.ask(CALL, In(numbers=["bad", "b"]), order="b"))


def test_a_stand_in_in_the_foundation_stops_the_live_run_at_its_step(small, open_book):
    run = live(open_book, small)
    go(run.ask(CALL, In(numbers=["good"]), order="good"))

    @book_step("book_backbone")
    async def step(book) -> None:
        await book.ask(CALL, In(numbers=["bad"]), order="whole app")

    run.ctx.stage_steps = ("book_backbone",)
    with pytest.raises(FailedParts, match=r"things \(whole app\)"):
        go(step(run.ctx))


def test_research_too_long_for_one_item_is_shortened_and_said(small, open_book):
    run = open_book(small)
    cap = run.limits.field_chars_max
    sheet = "SHEET S01 " + "x" * 60_000 + "\nfinds:\n" + "q" * 20_000
    got = go(run.ask(CALL, In(research=f"{sheet}\n\nSHEET S02 " + "y" * 60_000), order="S01"))
    assert not got.flagged
    sent = run.ctx.runner.given[-1].research
    assert len(sent) <= cap and sent.startswith("SHEET S01") and "finds:" not in sent


def test_an_offline_run_is_never_stopped_by_its_stand_ins(small, open_book):
    run = open_book(small, answers={CALL.id: answer})
    for n in ("a", "b", "c"):
        assert go(run.ask(CALL, In(numbers=["bad", n]), order=n)).flagged
    assert [node for _, node in run.ctx.runner.asked if node.endswith(":again")] == []
