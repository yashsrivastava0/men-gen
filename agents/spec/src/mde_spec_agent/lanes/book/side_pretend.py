"""Pretend data: there is no server yet. Code recalculates every sum."""

from __future__ import annotations

import json
from collections.abc import Collection, Mapping, Sequence
from typing import Any

from mde_spec_agent.lanes.book.blocks import app_text, refused_text, thing_text
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.pretend_data.schema import PretendDataIn, PretendDataOut
from mde_spec_agent.lanes.book.pretend_data.spec import CALL as PRETEND
from mde_spec_core.book.languages import language
from mde_spec_core.book.pretend import worked_out
from mde_spec_core.book.works import PretendRecipe, PretendRow, Thing


def _with_sums(t: Thing) -> str:
    """The fields of a thing, and which of them must come out of others."""
    sums = [f"  {t.name}.{f.name} is worked out: {f.formula}" for f in t.fields if f.formula]
    return "\n".join([thing_text(t), *sums])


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
        things="\n\n".join(_with_sums(t) for t in things)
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
    if not only:
        kept = [t for t in things if _as_before(run, t)]
        for t in kept:
            _put(run, t, *_before(run, t))
            run.note("kept", "nothing it rests on has changed", [t.id])
        things = [t for t in things if t not in kept]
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


def _before(run: BookRun, t: Thing) -> tuple[list[PretendRow], list[PretendRecipe]]:
    old = run.final
    if old is None:
        return [], []
    return [r for r in old.pretend if r.thing == t.name], [
        r for r in old.recipes if r.thing == t.name
    ]


def _as_before(run: BookRun, t: Thing) -> bool:
    """Its records fit it still: the same values and states as in the earlier book."""
    old = next((x for x in run.final.things if x.id == t.id), None) if run.final else None
    if old is None or not _before(run, t)[0] or not run.stays([t.id], call=PRETEND.id):
        return False
    return _shape(old) == _shape(t)


def _shape(t: Thing) -> tuple[Any, ...]:
    """What a record has to fit: name, fields and states, in whatever order they stand."""
    return t.name, {f.name: f for f in t.fields}, {s.name: s for s in t.states}


def _put(
    run: BookRun, t: Thing, rows: Sequence[PretendRow], recipes: Sequence[PretendRecipe]
) -> None:
    book = run.book
    book.pretend = [r for r in book.pretend if r.thing != t.name] + [
        r.model_copy(deep=True) for r in rows
    ]
    book.recipes = [r for r in book.recipes if r.thing != t.name] + list(recipes[:1])
    book.pretend.sort(key=lambda r: (r.thing, ("typical", "full", "broken").index(r.set)))
    book.recipes.sort(key=lambda r: r.thing)


def _apply(run: BookRun, batch: list[Thing], got: Answer[PretendDataOut], *, keep: bool) -> None:
    out = got.output
    made: list[str] = []
    for t in batch:
        rows, recipes = _before(run, t)
        if not (keep and rows and run.stays([t.id], got, call=PRETEND.id)):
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
        _put(run, t, rows, recipes)
        made.append(t.id)
    run.made(got, made)
