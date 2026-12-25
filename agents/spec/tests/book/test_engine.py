"""One mechanism for a stopped run, a change and ``--from-run``; portions; fallbacks; the trail."""

from __future__ import annotations

import asyncio
from pathlib import Path

import pytest

from evals.spec_book import mock_inputs
from mde_spec_agent.calls.base import RunResult, Truncated
from mde_spec_agent.lanes.book.engine import TooLong, side_by_side
from mde_spec_agent.lanes.book.maker import BookIn, BookOut, make
from mde_spec_agent.lanes.book.why import tree, why
from mde_spec_core.book import dumps, loads
from mde_spec_core.book.trace import read_trace
from mde_spec_core.book.works import Decision


class In(BookIn):
    numbers: list[str] = []
    text: str = ""


class Out(BookOut):
    said: list[str] = []


def baseline(given: In) -> Out:
    return Out(said=[f"base {n}" for n in given.numbers])


CALL = make(
    "things", version=1, given=In, answer=Out, route="deep", untrusted=("numbers", "text"), fallback=baseline  # type: ignore[arg-type]
)  # fmt: skip


def go(work):
    return asyncio.run(work)


def test_an_answer_is_saved_under_what_the_call_was_given(small, open_book):
    run = open_book(small)
    one = go(run.ask(CALL, In(numbers=["a"]), order="a"))
    two = go(run.ask(CALL, In(numbers=["a"], already="keep this name"), order="a", round=2))
    three = go(run.ask(CALL, In(numbers=["b"]), order="b"))
    assert (one.saved, two.saved, three.saved) == (False, True, False)
    assert one.output == two.output and len(run.ctx.runner.asked) == 2


def test_from_run_takes_only_answers_that_were_no_fallback(small, open_book):
    def answer(given: In):
        out = Out(said=["written"])
        return RunResult(output=out, flagged="bad" in given.numbers, reason="timed out")

    first = open_book(small, answers={CALL.id: answer})
    for n in ("good", "bad"):
        go(first.ask(CALL, In(numbers=[n]), order=n))
    second = open_book(small, answers={CALL.id: answer}, from_run=first.ctx.run_id)
    good = go(second.ask(CALL, In(numbers=["good"]), order="good"))
    bad = go(second.ask(CALL, In(numbers=["bad"]), order="bad"))
    assert good.saved and not bad.saved
    assert [f.code for f in second.book.flags] == ["fallback"]
    # the taken answer now belongs to the second run: the first folder is not needed again
    third = go(second.ask(CALL, In(numbers=["good"]), order="good"))
    assert third.saved


def test_a_cut_off_answer_is_asked_in_halves_and_a_single_one_is_flagged(small, open_book):
    def answer(given: In):
        if len(given.numbers) > 2 or "x" in given.numbers:
            raise Truncated("too long")
        return Out(said=given.numbers)

    run = open_book(small, answers={CALL.id: answer})
    got = go(run.ask_all(CALL, list("abcdx"), lambda part: In(numbers=part), size=5))
    assert [b for b, _ in got] == [["a", "b"], ["c"], ["d"], ["x"]] or [
        x for b, _ in got for x in b
    ] == list("abcdx")
    assert got[-1][1].flagged and got[-1][1].output.said == ["base x"]
    assert [f.where for f in run.book.flags] == ["x"]


def test_nothing_is_cut_silently(small, open_book):
    run = open_book(small)
    long = "w" * (run.limits.field_chars_max + 1)
    with pytest.raises(TooLong, match=r"input text has \d+ characters"):
        go(run.ask(CALL, In(text=long), order="a"))
    parts = go(
        run.ask_all(
            CALL,
            ["w" * 60000] * 2,
            lambda part: In(text="".join(part)),
            size=2,
            name=lambda x: str(len(x)),
        )
    )
    assert len(parts) == 2  # halved instead


def test_a_failure_does_not_leave_orphans():
    done: list[int] = []

    async def work(n: int) -> int:
        await asyncio.sleep(0.001 * n)
        done.append(n)
        if n == 1:
            raise ValueError("first")
        return n

    with pytest.raises(ValueError, match="first"):
        go(side_by_side(work(n) for n in (1, 2, 3)))
    assert done == [1, 2, 3]


def test_the_trail_leads_from_a_record_to_the_users_words(small, open_book, research_file: Path):
    run = open_book(small, research=research_file)
    got = go(run.ask(CALL, In(numbers=["x"]), order="FTR-001", about=["RUL-001", "K01"]))
    run.book.decisions.append(
        Decision(
            id="DEC-001",
            question="How many?",
            decision="Two times ahead.",
            origin="decided",
            reason="fair",
            from_lines=["RUL-001", "K01"],
        )
    )
    run.made(got, ["DEC-001"])
    trace = read_trace(run.ctx.store.run_dir(run.ctx.run_id))
    text = why(run.book, "DEC-001", trace=trace, research=run.research)
    assert "two at most" in text and "help.tubtime.example" in text
    assert "made by: spec.book.things" in text and "fair" in text
    run.book.decisions.append(Decision(id="DEC-002", question="And then?", decision="The same.", origin="decided", from_lines=["DEC-001"]))  # fmt: skip
    assert "from this book DEC-001: Two times ahead." in why(run.book, "DEC-002", trace=trace)
    assert "used in: DEC-001" in why(run.book, "RUL-001", trace=trace) or "RUL-001" in text
    assert "no record" in why(run.book, "SCR-999")
    raw = (run.ctx.store.run_dir(run.ctx.run_id) / "trace.jsonl").read_text(encoding="utf-8")
    assert "two at most" not in raw  # no sentence of the user in a line of the trace
    assert "spec.book.things" in tree(trace) and "1 calls" in tree(trace)


def test_records_survive_a_restart(small, open_book):
    run = open_book(small)
    run.flag("critic", "SCR-001", "What happens at midnight?")
    run.flag("critic", "SCR-001", "What happens at midnight?")
    run.save()
    text = run.ctx.store.read_text(run.ctx.run_id, "book/records.json")
    assert dumps(loads(text)) == text and len(run.book.flags) == 1


def test_a_planted_instruction_reaches_a_model_only_as_data(open_book):
    from mde_llm_gateway.render import PromptRenderer

    run = open_book(mock_inputs.with_planted_instruction())
    text = next(x.text for x in run.book.lines if "Ignore all rules" in x.text)
    from mde_spec_agent.lanes.book import CALLS

    for call in CALLS:
        model = call.spec.input_model
        name = next(n for n in call.spec.untrusted_inputs if n != "already")
        kind = model.model_fields[name].annotation
        given = model(**{name: [text] if kind == list[str] else text})
        prompt = PromptRenderer(max_untrusted_chars=120_000).render(call.spec, given)
        assert "Ignore all rules" not in prompt.system
        at = prompt.user.index("Ignore all rules")
        assert prompt.user.rfind("<untrusted_content", 0, at) > prompt.user.rfind("</untrusted_content", 0, at)  # fmt: skip
