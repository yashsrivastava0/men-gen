"""The hand-written screen of Appendix A as an answer of the two calls: the flat tables can hold all of it, the prompt names
every number it rests on, and code builds the same records from it."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from mde_spec_agent.lanes import book as lane
from mde_spec_agent.lanes.book import screen_layout_write
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.screen_build import build
from mde_spec_agent.lanes.book.screen_layout_build import build_looks
from mde_spec_agent.lanes.book.screen_layouts import schema as ls
from mde_spec_agent.lanes.book.screen_layouts.spec import CALL as LAYOUTS
from mde_spec_agent.lanes.book.screen_works import schema as ws
from mde_spec_agent.lanes.book.screen_works.spec import CALL as WORKS
from mde_spec_agent.lanes.book.screen_write import Writer
from mde_spec_core.book import Book, load
from mde_spec_core.book.screens import ScreenLooks, ScreenWorks

ROOT = Path(__file__).resolve().parents[4]
S = "SCR-003"
SOURCE = ("from_lines", "origin", "reason", "stand_in")


@pytest.fixture
def appendix() -> Book:
    return load(ROOT / "packages/spec-core/tests/fixtures/book/appendix-a.json")


@pytest.fixture
def run(open_book: Callable[..., BookRun]) -> BookRun:
    text = (ROOT / "docs/compass/outputs/stand-in-package-medium-bakery.json").read_text("utf-8")
    run = open_book(json.loads(text), sort=False)

    async def go() -> None:
        for name in ("book_sort", "book_loosen", "book_backbone", "book_looks", "book_freeze"):
            await lane.STEPS[name](run.ctx)

    asyncio.run(go())
    return run


def _take(row: Any, record: Any, **more: Any) -> Any:
    """A row of the answer from a record: the fields both have."""
    both = set(row.model_fields) & set(type(record).model_fields) - {"id"}
    return row(screen=S, **{**{f: getattr(record, f) for f in both}, **more})


def _key(number: str) -> str:
    return number.removeprefix(f"{S}.").removeprefix("m.")


def works_as_answer(w: ScreenWorks) -> ws.ScreenWorksOut:
    out = ws.ScreenWorksOut(
        screens=[ws.ScreenRow(screen=S, job=w.job, first_question=w.first_question, reader_order=w.reader_order)],
        modes=[ws.ModeRow(screen=S, name=m.name, when=m.when) for m in w.modes],
        parts=[_take(ws.PartRow, p, key=_key(p.id)) for p in w.parts],
        inputs=[_take(ws.InputRow, i, key=_key(i.id)) for i in w.inputs],
        moments=[_take(ws.MomentRow, m, key=_key(m.id)) for m in w.moments],
        lines=[_take(ws.LineRow, x, topic="handover") for x in w.handover],
        tests=[_take(ws.TestRow, t) for t in w.tests],
    )  # fmt: skip
    out.lines += [_take(ws.LineRow, x, topic="everybody") for x in w.for_everybody]
    for a in w.actions:
        key = _key(a.id)
        out.actions.append(_take(ws.ActionRow, a, key=key))
        out.checks += [ws.CheckRow(screen=S, action=key, condition=c.condition, says_otherwise=c.says_otherwise) for c in a.works_when]  # fmt: skip
        out.sends += [ws.SendRow(screen=S, action=key, name=x.name, comes_from=x.comes_from) for x in a.sends]  # fmt: skip
        out.failures += [_take(ws.FailureRow, f, action=key) for f in a.failures]
        out.not_needed += [ws.NotNeededRow(screen=S, what=f"{key}.{n.what}", because=n.because) for n in a.not_needed]  # fmt: skip
    return out


def looks_as_answer(looks: ScreenLooks) -> ls.ScreenLayoutsOut:
    out = ls.ScreenLayoutsOut(
        screens=[ls.ScreenRow(screen=S, came_for=looks.came_for)],
        same_in_all=[ls.SameRow(screen=S, text=t) for t in looks.same_in_all],
        touches=[_take(ls.TouchRow, t) for t in looks.touches],
    )
    for x in looks.layouts:
        letter = x.id[-1]
        out.layouts.append(_take(ls.LayoutRow, x, layout=letter))
        out.motions += [_take(ls.MotionRow, m, layout=letter) for m in x.moves]
        out.moments += [_take(ls.MomentRow, m, layout=letter) for m in x.moments]
        for z in x.zones:
            out.zones.append(_take(ls.ZoneRow, z, layout=letter))
            out.places += [_take(ls.PlaceRow, p, layout=letter, zone=z.name, piece=p.part) for p in z.parts]  # fmt: skip
    return out


def _without_marks(rec: Any) -> Any:
    """``mark`` and whether a line is said or approved follow from the package lines, ``answered`` is worked out by code: no
    part of an answer."""
    if isinstance(rec, dict):
        drop = ("mark", "answered", "still_open", "drawing", "rejected", "written", "rules")
        by_package = ("said", "approved")
        return {
            k: _without_marks(v) for k, v in rec.items() if k not in drop and v not in by_package
        }
    return [_without_marks(x) for x in rec] if isinstance(rec, list) else rec


def test_the_fixed_half_of_the_appendix_fits_the_answer_and_the_prompt(
    run: BookRun, appendix: Book
):
    wanted = appendix.work(S)
    given = Writer(run)._given([S], {}, later=False)  # pyright: ignore[reportPrivateUsage]
    out = works_as_answer(wanted)
    assert [
        e for v in WORKS.validators for e in v(given, out)
    ] == []  # every number it rests on was given
    got = build(run, run.book.brief(S), out)
    a, b = _without_marks(got.model_dump()), _without_marks(wanted.model_dump())
    for name in ("parts", "inputs", "modes", "moments", "tests", "actions", "job"):
        assert a[name] == b[name], name
    assert [_key(x) for x in a["reader_order"]] == b["reader_order"]
    assert [x["text"] for x in a["for_everybody"]] == [x["text"] for x in b["for_everybody"]]


def test_the_free_half_of_the_appendix_fits_the_answer(run: BookRun, appendix: Book):
    run.book.works = [appendix.work(S)]
    writer = Writer(run)
    given = screen_layout_write._given(writer, [S], {})  # pyright: ignore[reportPrivateUsage]
    out = looks_as_answer(appendix.looks_of(S))
    assert [e for v in LAYOUTS.validators for e in v(given, out)] == []
    got = build_looks(run, S, out)
    assert _without_marks(got.model_dump()) == _without_marks(appendix.looks_of(S).model_dump())
