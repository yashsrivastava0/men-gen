"""Pretend data: there is no server yet. Code recalculates every sum."""

from __future__ import annotations

import json
from collections.abc import Collection, Mapping
from typing import Any

from mde_spec_agent.lanes.book.blocks import app_text, refused_text, thing_text
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.pretend_data.schema import PretendDataIn, PretendDataOut
from mde_spec_agent.lanes.book.pretend_data.spec import CALL as PRETEND
from mde_spec_core.book.languages import language
from mde_spec_core.book.pretend import worked_out
from mde_spec_core.book.works import PretendRecipe, PretendRow, Thing


def in_scope(run: BookRun) -> list[Thing]:
    return [t for t in run.book.things if not run.book.meta.only or any(run.book.in_scope(s) for s in t.screens)]  # fmt: skip


def _given(run: BookRun, things: list[Thing], questions: str) -> PretendDataIn:
    content = [
        f"{c.get('thing', '')}: "
        + "; ".join(
            str(e.get("text", "")) for e in [*c.get("entries", []), *c.get("longest", [])]
        )  # fmt: skip
        for c in run.research.content([x for t in things for x in (t.id, *t.screens)])
    ]
    code = run.book.meta.language
    others = sorted(t.name for t in run.book.things if t not in things)
    return PretendDataIn(
        things="\n\n".join(thing_text(t) for t in things)
        + (f"\n\nThe other things of the app: {', '.join(others)}" if others else ""),  # fmt: skip
        content="\n".join(content),
        app=app_text(run.book),
        first_language=f"{language(code).name} ({code})",
        refused=refused_text(run.book),
        questions=questions,
        shapes=[t.model_dump_json() for t in things],
        others=others,
    )


async def write(run: BookRun, only: Collection[str] = (), questions: Mapping[str, list[str]] | None = None, round: int = 1) -> None:  # fmt: skip
    things = [t for t in in_scope(run) if not only or t.id in only or t.name in only]
    asked = questions or {}

    def given(batch: list[Thing]) -> PretendDataIn:
        return _given(run, batch, "\n".join(q for t in batch for q in asked.get(t.id, []) + asked.get(t.name, [])))  # fmt: skip

    for batch, got in await run.ask_all(
        PRETEND,
        things,
        given,
        size=run.limits.portions.pretend_things,
        name=lambda t: t.id,
        round=round,  # fmt: skip
    ):
        _apply(run, batch, got, keep=not only)


def _sums(thing: Thing, values: dict[str, Any]) -> dict[str, Any]:
    for f in thing.fields:
        if f.formula and (got := worked_out(f.formula, values)) is not None:
            values[f.name] = int(got) if f.type in ("money", "whole_number") else got
    return values


def _apply(run: BookRun, batch: list[Thing], got: Answer[PretendDataOut], *, keep: bool) -> None:
    out, before = got.output, run.previous
    made: list[str] = []
    for t in batch:
        old = [r for r in before.pretend if r.thing == t.name] if before else []
        if keep and old and run.same_lines([t.id]):
            rows = old
            recipes = [r for r in before.recipes if r.thing == t.name] if before else []
        else:
            rows = []
            for row in out.rows:
                if row.thing != t.name:
                    continue
                try:
                    values = json.loads(row.values)
                except ValueError:
                    continue
                if isinstance(values, dict):
                    rows.append(PretendRow(thing=t.name, set=row.set, values=_sums(t, values)))
            recipes = [PretendRecipe(thing=t.name, more=r.more, empty=r.empty) for r in out.recipes if r.thing == t.name]  # fmt: skip
        run.book.pretend = [r for r in run.book.pretend if r.thing != t.name] + rows
        run.book.recipes = [r for r in run.book.recipes if r.thing != t.name] + recipes[:1]
        made.append(t.id)
    run.book.pretend.sort(key=lambda r: (r.thing, ("typical", "full", "broken").index(r.set)))
    run.book.recipes.sort(key=lambda r: r.thing)
    run.made(got, made)
