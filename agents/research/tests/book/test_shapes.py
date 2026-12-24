"""The fixed shapes of the research book: the example book, addresses, and the made-up web it rests on."""

import json

import jsonschema
import pytest
from support.book_world import EXAMPLE_BOOK, PACKAGE, BookWorld

from mde_research_agent.core.quotes import normalize_text
from mde_research_agent.domain.book import MUST_STATES, ResearchBook
from mde_research_agent.domain.book_lines import all_lines, at, records
from mde_research_agent.ports.search import SearchRequest
from mde_research_agent.schemas import BOOK_FILE, CONTRACTS_DIR


@pytest.fixture(scope="module")
def book() -> ResearchBook:
    return ResearchBook.model_validate_json(EXAMPLE_BOOK.read_text(encoding="utf-8"))


def test_the_example_is_valid_against_the_committed_schema(book: ResearchBook) -> None:
    schema = json.loads((CONTRACTS_DIR / BOOK_FILE).read_text(encoding="utf-8"))
    raw = json.loads(EXAMPLE_BOOK.read_text(encoding="utf-8"))
    jsonschema.Draft202012Validator(schema).validate(raw)
    assert book.model_dump(mode="json", by_alias=True) == raw


def test_every_address_leads_back_to_its_line(book: ResearchBook) -> None:
    lines = list(all_lines(book))
    assert len(lines) > 80
    assert len({address for address, _ in lines}) == len(lines)
    for address, line in lines:
        assert at(book, address) == line
    assert at(book, "S01.states.4").state == "offline"


@pytest.mark.parametrize("address", ["", "F99", "F01.states.9", "F01.nothing", "F01.states.0"])
def test_a_wrong_address_says_what_is_wrong(book: ResearchBook, address: str) -> None:
    with pytest.raises(KeyError):
        at(book, address)


def test_every_line_rests_on_something_that_is_there(book: ResearchBook) -> None:
    package = PACKAGE.read_text(encoding="utf-8")
    known = set(records(book))
    for address, line in all_lines(book):
        assert bool(line.rests_on) == (line.mark != "usual"), address
        for number in line.rests_on:
            assert number in known or f'"{number}"' in package, f"{address} rests on {number}"


async def test_every_quote_of_the_example_stands_on_its_page(book: ResearchBook) -> None:
    fetch = BookWorld().fetcher
    pages = {q.id: (await fetch.fetch(q.url)).text for q in book.sources}
    for find in book.finds:
        assert normalize_text(find.quote) in normalize_text(pages[find.source]), find.id


def test_a_main_screen_says_something_about_every_must_state(book: ResearchBook) -> None:
    main = next(s for s in book.screens if s.main)
    assert {*MUST_STATES} <= {s.state for s in main.states}


async def test_the_made_up_web_answers_through_the_normal_ports() -> None:
    world = BookWorld()
    hits = (await world.web.search(SearchRequest(query="borrow a tool from the shed"))).hits
    assert any("toolnest" in h.url for h in hits)
    apps = (await world.store.search(SearchRequest(query="borrow tools neighbours"))).hits
    assert apps[0].store is not None and apps[0].store.name == "Toolnest"
    reviews = await world.fetcher.fetch(apps[0].store.review_urls[0])
    assert reviews.text.startswith("1. 5/5 | 2026-11-20 | ")
    shot = await world.fetcher.fetch(apps[0].store.screenshots[0])
    assert shot.ok and shot.picture is not None and shot.picture.startswith(b"\x89PNG")
    only = SearchRequest(query="borrow", domains=("help.toolnest.example",), domain_mode="restrict")
    assert all("help.toolnest" in h.url for h in (await world.web.search(only)).hits)
