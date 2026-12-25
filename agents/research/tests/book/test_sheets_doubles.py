"""Doubles for the tests of the writing half: a model that answers by call id, and the example run with its orders.

It holds no test of its own but one: that the double itself works. The name keeps it beside the tests that use it.
"""

from __future__ import annotations

import importlib
from collections.abc import Callable
from pathlib import Path
from typing import Any

from pydantic import BaseModel
from support.book_example import example_run

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.orders import make_orders
from mde_research_agent.calls.base import ResearchCallSpec, RunResult
from mde_research_agent.domain.book_run import BookState

Answer = Callable[[Any], Any]


def mock_of(cs: ResearchCallSpec[Any, Any]) -> Callable[[Any], BaseModel]:
    module, _, name = str(cs.spec.mock_handler).partition(":")
    return getattr(importlib.import_module(module), name)  # type: ignore[no-any-return]


class Scripted:
    """``ctx.runner``: the made-up model of each call, or the scripted answer for its id. ``None`` as an answer means that
    the call failed and its fallback was used. A list is used up one by one; the last answer stays."""

    def __init__(self, **answers: Any) -> None:
        self.answers = {k.replace("__", "."): v for k, v in answers.items()}
        self.asked: list[tuple[str, Any]] = []

    def inputs(self, call: str) -> list[Any]:
        return [inp for name, inp in self.asked if name == f"rsch.book.{call}"]

    async def run(self, cs: ResearchCallSpec[Any, Any], inp: Any) -> RunResult[Any]:
        self.asked.append((cs.id, inp))
        short = cs.id.removeprefix("rsch.book.")
        answer = self.answers.get(short, mock_of(cs))
        if isinstance(answer, list):
            answer = answer.pop(0) if len(answer) > 1 else answer[0]
        if answer is None:
            return RunResult(output=cs.fallback(inp), used_fallback=True, reason="scripted")
        out = answer(inp) if callable(answer) else answer
        return RunResult(output=cs.spec.output_model.model_validate(out.model_dump()))  # type: ignore[union-attr]


async def run_with(
    folder: Path, runner: Scripted | None = None, **more: Any
) -> tuple[BookContext, BookState]:
    """The example run, its orders made from the package, answered by the script (or by the mock model)."""
    ctx, state = await example_run(folder, **more)
    if runner is not None:
        ctx.runner = runner  # type: ignore[assignment]
    state.orders, state.stop = make_orders(ctx)
    return ctx, state


async def test_the_scripted_model_uses_up_its_answers(tmp_path: Path) -> None:
    from mde_research_agent.calls.book import builder_check as c

    one = c.BuilderOut(questions=[c.QuestionOut(sheet="S01", question="?", answer_by="user")])
    runner = Scripted(builder_check=[one, None])
    ctx, _ = await run_with(tmp_path, runner)
    sheet = c.SheetIn(number="S01", name="x", kind="screen", sheet="")
    inp = c.BuilderIn(app="", sheets=[sheet])
    assert (await ctx.call(c.SPEC, inp)).output == one
    other = inp.model_copy(update={"most": 2})
    assert (await ctx.call(c.SPEC, other)).used_fallback
    assert len(runner.inputs("builder_check")) == 2
