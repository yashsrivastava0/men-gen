"""The trace as a tree and the way back from a line of the book to its search, also when parts of the run folder are gone."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest
from support.book_example import PAGES, QUESTIONS, example_book, example_run

from mde_research_agent.book.printer import print_book
from mde_research_agent.book.steps import NAMES, StepStore
from mde_research_agent.book.why import show_trace, why
from mde_research_agent.domain import book_run as r
from mde_research_agent.domain.book import BOOK_FILE
from mde_research_agent.ports.search import SearchRequest

QUERY = "share tools with neighbours app"


async def make_run(folder: Path, *, book: bool = True) -> None:
    ctx, state = await example_run(folder)
    ctx.trace.line("note", "services", came_out="search: world")
    with ctx.trace.step("cast") as out:
        await ctx.pool.search(
            SearchRequest(query=QUERY, max_results=5), family="names", orders=["S02"]
        )
        out["came_out"] = "3 apps"
    q = QUESTIONS[1].model_copy(update={"id": "q002"})
    await ctx.pool.search(
        SearchRequest(query=q.searches[0].query, max_results=5), family="experience", question=q.id
    )
    state.orders = [
        r.Order(id=i, kind="screen", name=f"name of {i}")
        for i in ("S01", "S02", "S03", "P02", "F02")
    ]
    store = StepStore(folder)
    for name in NAMES:
        store.save(name, state)
    if book:
        (folder / BOOK_FILE).write_text(json.dumps(example_book().to_json_dict()), encoding="utf-8")


@pytest.mark.asyncio
async def test_the_trace_is_a_tree_with_counts_and_wasted_searches(tmp_path: Path) -> None:
    await make_run(tmp_path)
    text = show_trace(tmp_path)
    assert "step cast" in text and "3 apps" in text
    assert 'search s0001 names  "share tools with neighbours app"' in text
    assert "per step:" in text and "cast: searches 1" in text and "in total: searches 2" in text
    assert "(a step that did not finish)" in text
    assert "where searches were wasted:" in text
    assert "pages without a find:" in text
    assert "searches of which no page led to a kept find:" in text


@pytest.mark.asyncio
async def test_why_goes_from_a_line_over_find_page_and_search(tmp_path: Path) -> None:
    await make_run(tmp_path)
    printed = print_book(example_book())
    number = printed.addresses.index("S02 states[1]") + 1
    for what in (str(number), "S02 states[1]"):
        text = why(tmp_path, what)
        assert "Bring one back first." in text, what
        assert "find K02" in text and PAGES[1][0] in text and "page Q02" in text
        assert f'found by search s0001 "{QUERY}"' in text
        assert "order S02 name of S02" in text
    by_words = why(tmp_path, "Active as soon as a day is chosen")
    assert "(S02 buttons[0]" not in by_words and "find K01" in by_words and "Q02" in by_words


@pytest.mark.asyncio
async def test_why_knows_the_records_by_number(tmp_path: Path) -> None:
    await make_run(tmp_path)
    assert "quote: " in why(tmp_path, "K10") and "question q002" in why(tmp_path, "K10")
    assert "find K02" in why(tmp_path, "Q02")
    assert "layout Y01: Shedshare One tool (seen)" in why(tmp_path, "Y01")
    missing = why(tmp_path, "Z01")
    assert 'tried "tool library overdue tool no answer after reminders": no record' in missing
    assert "app X01 Shedshare" in why(tmp_path, "X01")
    assert "find K01" in why(tmp_path, "S02") and "F02" in why(tmp_path, "F02")
    assert "Usual" in why(tmp_path, "S01 states[0]")


@pytest.mark.asyncio
async def test_why_lists_ten_matches_and_says_when_there_is_nothing(tmp_path: Path) -> None:
    await make_run(tmp_path)
    many = why(tmp_path, "tool")
    assert "lines have these words; the first 10:" in many
    assert len(many.split("\n")) == 11
    assert "nothing found" in why(tmp_path, "zzz qqq")
    assert "lines, not 99999" in why(tmp_path, "99999")
    assert "is a heading or a gap" in why(tmp_path, "1")


@pytest.mark.asyncio
async def test_why_and_trace_stay_helpful_when_parts_are_missing(tmp_path: Path) -> None:
    await make_run(tmp_path, book=False)
    text = why(tmp_path, "K02")
    assert f"no readable {BOOK_FILE}" in text and "find K02" in text and "page Q02" in text
    assert "find K02" in why(tmp_path, "S02 states[1]")

    shutil.rmtree(tmp_path / "steps")
    (tmp_path / BOOK_FILE).write_text(json.dumps(example_book().to_json_dict()), encoding="utf-8")
    text = why(tmp_path, "K02")
    assert "no saved steps" in text and "page Q02" in text and "not in the saved steps" in text

    shutil.rmtree(tmp_path / "pool")
    (tmp_path / "trace.jsonl").unlink()
    assert "no search is saved under it" not in why(tmp_path, "nothing at all zz")
    assert "page Q02" in why(tmp_path, "K02") and "no trace.jsonl" in show_trace(tmp_path)


def test_an_empty_folder(tmp_path: Path) -> None:
    assert "note:" in show_trace(tmp_path)
    assert "nothing found" in why(tmp_path, "S02")


def test_a_page_that_a_link_led_to_goes_back_to_a_search() -> None:
    from mde_research_agent.book.why import _page_lines
    from mde_research_agent.book.why_sources import Sources

    def page(id_: str, url: str, search: str = "") -> r.PageRecord:
        return r.PageRecord.model_validate(
            {"id": id_, "url": url, "title": f"title {id_}", "search": search, "read": "2026-12-25"}
        )

    search = r.SearchRecord(
        id="s0004", query="Shelfie help", urls=["https://help.shelfie.example/en/a"]
    )
    shelf = page("Q02", "https://help.shelfie.example/en/shelf", "Q01")
    pages = {
        "Q01": page("Q01", "https://help.shelfie.example/", "Q02"),  # a circle must end
        "Q02": shelf,
        "Q03": page("Q03", "https://help.shelfie.example/en/b", "Q02"),
        "Q04": page("Q04", "https://help.shelfie.example/en/a", "Q01"),
        "Q05": page("Q05", "https://nobody.example/", ""),
    }
    src = Sources(pages=pages, searches={"s0004": search})
    way = "\n".join(_page_lines(src, "Q03", ""))
    assert "link on page Q02" in way and "link on page Q01" in way
    assert 'found by search s0004 "Shelfie help"' in way
    straight = "\n".join(_page_lines(src, "Q04", ""))
    assert "s0004" in straight and "by a link" not in straight
    assert "no search is saved" in "\n".join(_page_lines(src, "Q05", ""))
