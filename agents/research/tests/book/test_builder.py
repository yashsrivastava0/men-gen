"""The developer who must build it asks what they would still have to make up."""

from __future__ import annotations

from pathlib import Path

from book.test_sheets_doubles import Scripted, run_with

from mde_research_agent.book.sheets import ask_builder
from mde_research_agent.calls.book.builder_check import BuilderOut, QuestionOut


def _q(sheet: str, question: str, by: str = "research", *searches: str) -> QuestionOut:
    return QuestionOut.model_validate(
        {"sheet": sheet, "question": question, "answer_by": by, "searches": list(searches)}
    )


async def test_sheets_go_in_groups_and_every_question_is_marked(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    out = await ask_builder(ctx, state, state.sheets, state.orders)
    asked = runner.inputs("builder_check")
    assert [len(i.sheets) for i in asked] == [4, 4, 2]  # ten sheets, four to a call
    assert all(i.most == ctx.limits.builder_questions for i in asked)
    assert out and {q.answer_by for q in out} <= {"research", "spec", "user"}
    assert all(bool(q.searches) == (q.answer_by == "research") for q in out)
    text = "\n".join(asked[0].text)
    assert "states[0]" in text and "the record of the package" in text


async def test_the_limit_unknown_sheets_and_refused_things(tmp_path: Path) -> None:
    many = [_q("S01", f"What happens in case {'x' * i}?", "spec", "a search") for i in range(1, 12)]
    answer = BuilderOut(
        questions=[
            _q("S01", "How do Ratings of people look?"),
            *many,
            _q("S99", "Nobody asked for this sheet?"),
            _q("S01", "See https://bad.example?"),
        ]
    )
    ctx, state = await run_with(tmp_path, Scripted(builder_check=answer))
    order = [o for o in state.orders if o.id == "S01"]
    out = await ask_builder(ctx, state, state.sheets, order)
    assert len(out) == ctx.limits.builder_questions
    assert {q.order for q in out} == {"S01"}
    assert not any("Ratings" in q.text or "https" in q.text for q in out)
    assert all(q.searches == [] for q in out)  # a question for the specification needs no search


async def test_nothing_to_ask_without_sheets_or_without_an_answer(tmp_path: Path) -> None:
    runner = Scripted(builder_check=None)
    ctx, state = await run_with(tmp_path, runner)
    look = [o for o in state.orders if o.kind in ("look", "content", "look_up")]
    assert await ask_builder(ctx, state, state.sheets, look) == []
    assert runner.asked == []
    assert await ask_builder(ctx, state, state.sheets, state.orders) == []


async def test_the_safe_answer_comes_along_unless_it_brings_a_refused_thing(tmp_path: Path) -> None:
    good = _q("S01", "What stands there while it loads?", "spec")
    bad = _q("S01", "What stands there at the end?", "spec")
    good.safe_answer = "Three grey shapes in the place of the list."
    bad.safe_answer = "The Ratings of the people."
    ctx, state = await run_with(tmp_path, Scripted(builder_check=BuilderOut(questions=[good, bad])))
    order = [o for o in state.orders if o.id == "S01"]
    out = await ask_builder(ctx, state, state.sheets, order)
    assert [q.safe_answer for q in out] == [good.safe_answer, ""]
