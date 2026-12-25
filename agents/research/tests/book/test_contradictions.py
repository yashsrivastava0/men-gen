"""Sheets that are used together must fit together: what does not is repaired once, or stands on the sheet as an open point."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from support.book_writing import IN_EXAMPLE, context, evidence, example, work_list

from mde_research_agent.book.checks import Problem, repair_book
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.contradictions import RULE, contradictions, first_words
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.book.sheets import PLACES
from mde_research_agent.calls.book.builder_check import BuilderIn, BuilderOut, BuilderRec
from mde_research_agent.domain.book import ResearchBook, Sheet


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


async def test_a_path_is_read_together_with_its_screens_and_features(tmp_path: Path) -> None:
    ctx, _, book, gateway = _world(tmp_path)
    assert await contradictions(ctx, _sheets(book)) == []
    asked: list[BuilderIn] = [i for c, i in gateway.calls if c == "rsch.book.builder_check"]
    assert asked and all(i.together for i in asked)
    ways = ctx.work.of("path")
    for way in ways:
        there = [{s.id for s in i.sheets} for i in asked]
        near = {n for n in way.neighbours if n in _sheets(book) and n[0] in "FS"}
        assert any({way.id, *near} <= ids for ids in there)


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
    ctx, ev, book, _ = _world(tmp_path)
    way = ctx.work.of("path")[0].id
    before = _sheets(book)[way]
    note = _says(way, _a_line(before)).question
    fixed = await repair_book(ctx, ev, book, [Problem(way, RULE, note)])
    after = _sheets(fixed)[way]
    stands = first_words(note) in " ".join(sheet_text(after).split()).casefold()
    assert (note in [p.question for p in after.open_points]) is stands


async def test_without_a_model_nobody_compares(tmp_path: Path) -> None:
    ctx, _, book, _ = _world(tmp_path, model=False)
    assert await contradictions(ctx, _sheets(book)) == []
