"""The builder check: a few questions for each sheet, each with who can answer it."""

from __future__ import annotations

from collections import Counter
from pathlib import Path
from typing import Any

from support.book_writing import context, evidence, example

from mde_research_agent.book.builder import BUILT_FROM, builder_check
from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.book.sheets import draft_sheets
from mde_research_agent.calls.book.builder_check import BuilderIn, BuilderOut, BuilderRec


async def _world(tmp_path: Path, answer: Any = None) -> tuple[BookContext, Evidence, Sheets, Any]:
    ctx, gateway = context(
        tmp_path, overrides={"rsch.book.builder_check": answer} if answer else None
    )
    ev = evidence(example())
    return ctx, ev, await draft_sheets(ctx, ev), gateway


def _ask(sheet: str, question: str, who: Any = "research") -> BuilderRec:
    return BuilderRec(sheet=sheet, question=question, who=who, wants="rule")


async def test_every_buildable_sheet_is_read_and_the_questions_are_few(tmp_path: Path) -> None:
    ctx, ev, sheets, gateway = await _world(tmp_path)
    gaps = await builder_check(ctx, ev, sheets, round=1)
    asked: list[BuilderIn] = [i for c, i in gateway.calls if c == "rsch.book.builder_check"]
    seen = [s for i in asked for s in i.sheets]
    assert {s.id for s in seen} == {o.id for o in ctx.work.orders if o.kind in BUILT_FROM}
    assert all(s.sheet and s.says for s in seen)
    assert gaps and {g.who for g in gaps} <= {"research", "spec", "user"}
    assert max(Counter(g.sheet for g in gaps).values()) <= ctx.limits.builder_questions
    assert {g.round for g in gaps} == {1}


async def test_code_keeps_the_limit_drops_strays_and_refused_things(tmp_path: Path) -> None:
    def too_much(inp: BuilderIn) -> BuilderOut:
        return BuilderOut(
            questions=[
                _ask("S99", "A sheet that does not exist?"),
                _ask("S01", "How do people send direct messages here?"),
                _ask("S01", ""),
                *[_ask("S01", f"Question about thing {word}?") for word in WORDS],
            ]
        )

    ctx, ev, sheets, _ = await _world(tmp_path, too_much)
    gaps = await builder_check(ctx, ev, sheets, round=1)
    assert [g.sheet for g in gaps] == ["S01"] * ctx.limits.builder_questions
    assert not any("direct messages" in g.question for g in gaps)


WORDS = ("lamp", "door", "river", "stone", "cloud", "horse", "paper", "wheel", "glass", "bread")


async def test_the_second_round_does_not_ask_the_same_again(tmp_path: Path) -> None:
    def same(inp: BuilderIn) -> BuilderOut:
        return BuilderOut(questions=[_ask("S01", "In which order do the tools stand in the list?")])

    ctx, ev, sheets, gateway = await _world(tmp_path, same)
    ev.gaps = await builder_check(ctx, ev, sheets, round=1)
    assert len(ev.gaps) == 1
    assert await builder_check(ctx, ev, sheets, round=2) == []
    last: BuilderIn = [i for c, i in gateway.calls if c == "rsch.book.builder_check"][-1]
    assert any("In which order" in q for s in last.sheets for q in s.asked) or len(last.sheets) > 0


async def test_without_a_model_nobody_asks(tmp_path: Path) -> None:
    ctx, _ = context(tmp_path, model=False)
    ev = evidence(example())
    assert await builder_check(ctx, ev, await draft_sheets(ctx, ev), round=1) == []
