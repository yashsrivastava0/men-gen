"""The reader of the later agents (compass-intake) stays in step with the real model of the book, through the example."""

import json

from support.book_world import EXAMPLE_BOOK

from mde_compass_intake import ideas_for, is_book, sheet_for, sheet_numbers
from mde_research_agent.domain.book import SCHEMA, ResearchBook
from mde_research_agent.domain.book_lines import lines_of

RAW = json.loads(EXAMPLE_BOOK.read_text(encoding="utf-8"))
BOOK = ResearchBook.model_validate(RAW)
PARTS = (
    BOOK.features,
    BOOK.paths,
    BOOK.screens,
    BOOK.content,
    BOOK.build_hints,
    BOOK.answers,
    BOOK.figure_checks,
)


def test_the_reader_knows_the_schema_and_every_sheet() -> None:
    assert is_book(RAW) and RAW["schema"] == SCHEMA
    assert sheet_numbers(RAW) == [s.id for part in PARTS for s in part]


def test_every_line_of_every_sheet_is_in_its_text_with_its_finds() -> None:
    known = {f.id for f in BOOK.finds}
    for part in PARTS:
        for record in part:
            sheet = sheet_for(RAW, record.id)
            assert sheet is not None and sheet.name == record.name
            lines = [x for _, x in lines_of(record, record.id)]
            for line in lines:
                assert " ".join(line.text.split()) in sheet.text, f"{record.id}: {line.text}"
            rests = {n for x in lines for n in x.rests_on if n in known}
            assert {f.id for f in sheet.finds} == rests and sheet.left_out == 0
            assert len(sheet.text) <= 18_000
            assert all(f.url.startswith("https://") and f.quote for f in sheet.finds)


def test_the_ideas_are_the_records_of_the_book_unchanged() -> None:
    screen = BOOK.screens[0]
    ideas = ideas_for(RAW, [screen.id])
    assert ideas.layouts == [
        y for y in RAW["layouts"] if y["id"] in screen.layout_refs or screen.id in y["helps"]
    ]
    assert ideas.components == RAW["screens"][0]["components"]
    assert ideas.look == RAW["look"]
    for y in ideas.layouts:
        for zone in y["zones"]:
            assert zone["name"] in ideas.text
