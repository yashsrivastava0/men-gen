"""The printed book: the same text every time, every record in it, no empty heading, and page text cannot break it."""

import json
import re

import pytest
from support.book_world import EXAMPLE_BOOK

from mde_research_agent.book.print_md import esc, link
from mde_research_agent.book.printer import print_book
from mde_research_agent.domain.book import ResearchBook
from mde_research_agent.domain.book_lines import records


def raw() -> dict:
    return json.loads(EXAMPLE_BOOK.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def book() -> ResearchBook:
    return ResearchBook.model_validate(raw())


@pytest.fixture(scope="module")
def text(book: ResearchBook) -> str:
    return print_book(book)


def _headings_with_nothing_under(text: str) -> list[str]:
    lines = [x for x in text.splitlines() if x.strip()]
    empty = []
    for here, after in zip(lines, [*lines[1:], "## end"], strict=True):
        level = len(here) - len(here.lstrip("#"))
        next_level = len(after) - len(after.lstrip("#"))
        if level and next_level and next_level <= level:
            empty.append(here)
        if re.fullmatch(r"\*\*[^*]+\*\*( `[^`]+`)?", here) and after.startswith("#"):
            empty.append(here)
    return empty


def test_the_same_book_gives_the_same_text(book: ResearchBook, text: str) -> None:
    assert print_book(book) == text
    assert print_book(ResearchBook.model_validate(raw())) == text


def test_every_record_is_in_the_book(book: ResearchBook, text: str) -> None:
    for number in records(book):
        assert re.search(rf"(?<!\w){number}(?!\w)", text), number


def test_the_front_page_says_what_it_is_and_counts_the_sheets(text: str) -> None:
    head = text.split("## Contents")[0]
    assert head.startswith("# Research book")
    assert "MOCK:" in head.splitlines()[2]
    assert "Every line has an address" in head
    contents = text.split("## Contents")[1].split("## 1.")[0]
    assert "Feature sheets (sheets: 3)" in contents
    assert "Screen sheets (sheets: 1, layout references: 3)" in contents
    assert not _headings_with_nothing_under(text)


@pytest.mark.parametrize(
    ("label", "word"), [("stand-in", "STAND-IN:"), ("search-only", "SEARCH-ONLY:")]
)
def test_the_label_stands_at_the_top(label: str, word: str) -> None:
    data = raw()
    data["about"]["label"] = label
    assert word in print_book(ResearchBook.model_validate(data)).splitlines()[2]


def test_every_line_shows_its_mark_and_lists_are_numbered(text: str) -> None:
    assert "[Found K001, K003]" in text and "[Usual]" in text
    assert "[Our advice, rests on K003, S01]" in text
    states = text.split("### S01 ")[1].split("**States** `states`")[1]
    assert states.lstrip().startswith("1. Empty:")


def test_a_layout_is_printed_once_with_its_zones_as_bold_leads(text: str) -> None:
    assert text.count("#### Y01 ") == 1
    assert re.search(r"- \*\*Search, 0 to 15% of the height:\*\* search field", text)


def test_a_book_with_only_finds_has_no_empty_part() -> None:
    data = raw()
    data["about"].update(label="search-only", status="partial")
    for part in (
        "summary",
        "apps",
        "must_have",
        "features",
        "paths",
        "screens",
        "layouts",
        "content",
        "build_hints",
        "answers",
        "figure_checks",
        "offers",
        "not_found",
    ):
        data[part] = []
    data["look"] = {"all_do": [], "nobody_does": [], "directions": []}
    out = print_book(ResearchBook.model_validate(data))
    assert "PARTIAL:" in out
    assert [x for x in out.splitlines() if x.startswith("## ")][-2:] == [
        "## 1. Finds",
        "## 2. Sources",
    ]
    assert not _headings_with_nothing_under(out)


def test_page_text_cannot_change_the_shape_of_the_book() -> None:
    data = raw()
    nasty = "# Big\n\n| a | b |\n<script>x</script> [go](javascript:alert(1)) **bold** \x1b[31m"
    data["finds"][0].update(fact=nasty, quote=nasty)
    data["summary"][0]["text"] = "- not a list\n## not a heading"
    data["sources"][0].update(url="javascript:alert(1)", title="x](<y>)")
    out = print_book(ResearchBook.model_validate(data))
    assert "<script>" not in out and "\x1b" not in out
    assert not re.search(r"(?<!\\)\]\(<?javascript", out)  # only ever as text, never as a link
    assert "\n# Big" not in out and "\n## not a heading" not in out
    assert "1. \\- not a list" in out
    row = next(x for x in out.splitlines() if x.startswith("| K001 |"))
    assert len(re.findall(r"(?<!\\)\|", row)) == 7  # six cells, whatever the page holds


def test_escaping_leaves_ordinary_text_alone() -> None:
    assert esc("4.6 of 5, a file_name -5 degrees") == "4.6 of 5, a file_name -5 degrees"
    assert esc("3. then") == "3\\. then"
    assert link("https://a.example/x y)", "t") == "[t](<https://a.example/x%20y)>)"
