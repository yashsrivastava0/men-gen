"""Sheets that are used together must fit together: what does not is repaired once, or stands on the sheet as an open point."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from support.book_writing import IN_EXAMPLE, context, evidence, example, work_list

from mde_research_agent.book.builder import BUILT_FROM
from mde_research_agent.book.checks import Problem, repair_book
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.contradictions import (
    FOR_THE_USER,
    RULE,
    contradictions,
    first_words,
    still_open,
)
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.book.sheets import PLACES
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.calls.book.builder_check import BuilderIn, BuilderOut, BuilderRec
from mde_research_agent.calls.book.mend import ChangeRec, MendOut
from mde_research_agent.domain.book import OpenPoint, ResearchBook, Sheet


def _sheets(book: ResearchBook) -> dict[str, Sheet]:
    return {s.id: s for place in PLACES.values() for s in getattr(book, place)}


def _world(
    tmp_path: Path, answer: Any = None, **more: Any
) -> tuple[BookContext, Evidence, ResearchBook, Any]:
    book = example()
    overrides = {"rsch.book.builder_check": answer} if answer else None
    ctx, gateway = context(tmp_path, work_list(IN_EXAMPLE), overrides=overrides, **more)
    return ctx, evidence(book), book, gateway


def _says(sheet: str, words: str) -> BuilderRec:
    note = f"“{words}” stands here, but the path says something else. It should follow the path."
    return BuilderRec(sheet=sheet, question=note, who="spec", wants="rule")


def _a_line(sheet: Sheet) -> str:
    """Some words that really stand on the sheet."""
    line = next(x for x in sheet_text(sheet).splitlines() if "] " in x)
    return " ".join(line.partition("] ")[2].split()[:6])


def _pairs(ctx: BookContext, there: dict[str, Sheet]) -> set[frozenset[str]]:
    orders = [o for o in ctx.work.orders if o.kind in BUILT_FROM and o.id in there]
    known = {o.id for o in orders}
    return {frozenset((o.id, n)) for o in orders for n in o.neighbours if n in known}


async def test_sheets_that_touch_each_other_are_read_together(tmp_path: Path) -> None:
    ctx, _, book, gateway = _world(tmp_path)
    assert await contradictions(ctx, _sheets(book)) == []
    asked: list[BuilderIn] = [i for c, i in gateway.calls if c == "rsch.book.builder_check"]
    assert asked and all(i.together for i in asked)
    groups = [{s.id for s in i.sheets} for i in asked]
    pairs = _pairs(ctx, _sheets(book))
    assert pairs and all(any(p <= g for g in groups) for p in pairs)
    shown = "\n".join(s.sheet for i in asked for s in i.sheets)
    assert shown and ".app_ways" not in shown and "[found" not in shown, "only our own app"


async def test_the_calls_are_limited_and_the_rest_is_told(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    ctx, _, book, gateway = _world(tmp_path)
    small = writing().model_copy(update={"together_chars": 1_500, "together_calls": 1})
    monkeypatch.setattr("mde_research_agent.book.contradictions.writing", lambda: small)
    await contradictions(ctx, _sheets(book))
    asked: list[BuilderIn] = [i for c, i in gateway.calls if c == "rsch.book.builder_check"]
    assert len(asked) == 1
    assert all(sum(len(s.says) + len(s.sheet) for s in i.sheets) <= 1_500 for i in asked)
    assert any(t.name == "not read together" for t in read_trace(ctx.folder))


async def test_only_words_that_stand_on_the_sheet_count(tmp_path: Path) -> None:
    book = example()
    way = context(tmp_path / "x", work_list(IN_EXAMPLE))[0].work.of("path")[0].id
    real = _a_line(_sheets(book)[way])

    def answer(inp: BuilderIn) -> BuilderOut:
        given = [_says(way, real), _says(way, real), _says(way, "words nobody wrote here")]
        return BuilderOut(questions=[*given, _says("S99", "a sheet that does not exist")])

    ctx, _, book, _ = _world(tmp_path, answer)
    found = await contradictions(ctx, _sheets(book))
    assert [(p.address, p.rule) for p in found] == [(way, RULE)]
    assert first_words(found[0].note) == real.casefold().strip(" .,;:")


async def test_what_the_repair_does_not_solve_stays_as_an_open_point(tmp_path: Path) -> None:
    """Solved is a contradiction when its line is another one now, also when the words quoted first still stand in it."""

    def mended(change: ChangeRec) -> Any:
        return {"rsch.book.mend": lambda _: MendOut(changes=[change])}

    book = example()
    way = context(tmp_path / "x", work_list(IN_EXAMPLE))[0].work.of("path")[0].id
    sheet = _sheets(book)[way]
    address, _, text = next(
        x for x in sheet_text(sheet).splitlines() if ".steps." in x and not x.startswith(" ")
    ).partition(" ")
    words = " ".join(text.partition("] ")[2].split()[:4])
    note = _says(way, words).question
    more = ChangeRec(line=address, old=words, new=f"{words} today")
    for n, (change, solved) in enumerate(
        ((more, True), (more.model_copy(update={"old": "not there"}), False))
    ):
        ctx, _ = context(tmp_path / str(n), work_list(IN_EXAMPLE), overrides=mended(change))
        fixed = await repair_book(ctx, evidence(book), book, [Problem(way, RULE, note)])
        after = _sheets(fixed)[way]
        assert (note not in [p.question for p in after.open_points]) is solved


async def test_what_our_package_itself_says_twice_is_for_the_user(tmp_path: Path) -> None:
    """No sheet is changed for it: the question stands on the sheet, and the user can answer it."""
    book = example()
    way = context(tmp_path / "x", work_list(IN_EXAMPLE))[0].work.of("path")[0].id
    asked = _says(way, _a_line(_sheets(book)[way])).model_copy(update={"who": "user"})
    ctx, ev, book, gateway = _world(tmp_path, lambda _: BuilderOut(questions=[asked]))
    problems = await contradictions(ctx, _sheets(book))
    assert [p.rule for p in problems] == [FOR_THE_USER]
    fixed = await repair_book(ctx, ev, book, problems)
    before, after = _sheets(book)[way], _sheets(fixed)[way]
    assert sheet_text(after) == sheet_text(before)
    assert [(p.question, p.who) for p in after.open_points[len(before.open_points) :]] == [
        (asked.question, "user")
    ]
    assert not [c for c, _ in gateway.calls if c == "rsch.book.mend"]


async def test_without_a_model_nobody_compares(tmp_path: Path) -> None:
    ctx, _, book, _ = _world(tmp_path, model=False)
    assert await contradictions(ctx, _sheets(book)) == []


def test_a_question_about_words_that_were_changed_goes_away() -> None:
    before = next(iter(_sheets(example()).values()))
    line = next(x for x in sheet_text(before).splitlines() if len(x.partition("] ")[2].split()) > 6)
    words = " ".join(line.partition("] ")[2].split()[:5])
    asked = [
        OpenPoint(question=f"Does \u201c{words}\u201d hold for everybody?", who="spec"),
        OpenPoint(question=f"Does \u201c{words}\u201d hold for everybody, dear user?", who="user"),
        OpenPoint(question="What stands in the \u201cempty corner\u201d of the page?", who="spec"),
    ]
    old = before.model_copy(update={"open_points": asked})
    assert still_open(old, old, []).open_points == asked, "nothing has changed"
    new = (
        type(old)
        .model_validate(
            json.loads(old.model_dump_json().replace(json.dumps(words)[1:-1], "Something else"))
        )
        .model_copy(update={"open_points": asked})
    )
    assert still_open(new, old, []).open_points == asked[1:]
