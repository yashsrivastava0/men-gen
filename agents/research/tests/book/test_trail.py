"""The run as a tree and the way back from a line of the book, on a hand-made run folder around the example book."""

import shutil
from pathlib import Path

import pytest
from support.book_world import EXAMPLE_BOOK

from mde_research_agent.book import trail
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.book.tracing import Trace
from mde_research_agent.book.trail_notes import load_notes
from mde_research_agent.book.trail_tree import waste


def make_run(root: Path) -> Path:
    """The example book with the notes and the trace a run would have left."""
    folder = RunFolder(root)
    shutil.copy(EXAMPLE_BOOK, root / "research_book.json")
    searches = [
        {
            "id": "s001",
            "query": "tool library app find a tool help",
            "family": "help",
            "service": "world",
            "questions": ["q001"],
            "orders": ["S01"],
            "finds": 1,
            "hits": [{"url": "https://help.toolnest.example/find", "used": True, "page": "Q001"}],
        },
        {
            "id": "s002",
            "query": "tool library nothing",
            "family": "help",
            "service": "world",
            "orders": ["S01"],
            "hits": [{"url": "https://help.toolnest.example/find"}],
        },
    ]
    question = {"id": "q001", "orders": ["S01"], "text": "How does a person see if it is there?"}
    note = {
        "find": {"id": "K005", "fact": "x", "quote": "y", "source": "Q001", "about": ["S01"]},
        "question": "q001",
        "search": "s001",
        "page": "Q001",
    }
    folder.write_json({"items": searches}, "steps", "05-any-name.json")
    folder.write_json([note], "steps", "06-other.json")
    folder.write_json([question], "steps", "07-q.json")
    (root / "steps" / "08-broken.json").write_text("{", encoding="utf-8")
    trace = Trace(folder)
    with trace.span("step", "search"):
        with trace.span("search", "world", orders=["S01"]):
            pass
        with trace.span("search", "world") as line:
            line.note(saved=True, error="timeout")
        with trace.span("call", "rsch.cast") as line:
            line.note(tokens_in=100, tokens_out=20, cost_micros=2500)
        trace.note("limit", "no more searches")
    return root


@pytest.fixture
def run(tmp_path: Path) -> Path:
    return make_run(tmp_path / "run")


def test_the_tree_shows_steps_counts_and_wasted_searches(run: Path) -> None:
    text = trail.tree(run)
    assert "2 searches" in text and "1 call" in text and "120 tokens" in text and "$0.0025" in text
    assert "1 from the folder" in text and "1 errors" in text
    assert "note limit: no more searches" in text
    assert "ERROR in search world: timeout" in text
    assert "help: 2 searches, 1 with no page used" in text
    assert waste(load_notes(run))["help"]["same_pages"] == 1


def test_why_goes_from_a_line_to_page_search_question_and_order(run: Path) -> None:
    text = trail.why(run, "S01.states.4")
    for part in (
        "S01.states.4: The last list with its time above it.",
        "rests on K005",
        "Without a connection you see the list",
        "https://help.toolnest.example/find",
        "search s001: tool library app find a tool help [world]",
        "question q001: How does a person see if it is there?",
        "S01 Tools",
    ):
        assert part in text, part


@pytest.mark.parametrize(
    "address",
    [
        "S01",
        "Y01",
        "K001",
        "Q001",
        "q001",
        "s001",
        "F01",
        "E01",
        "Z01",
        "X01",
        "D01",
        "summary.1",
        "look.all_do.1",
        "J01",
    ],
)
def test_every_kind_of_number_has_a_way_back(run: Path, address: str) -> None:
    text = trail.why(run, address)
    assert not text.startswith("the book has no") and address in text


def test_a_usual_line_says_that_no_page_stands_behind_it(run: Path) -> None:
    assert "No page stands behind this" in trail.why(run, "S01.states.1")


@pytest.mark.parametrize(("address", "near"), [("S99", "S01"), ("F01.states.9", "F01.states.3")])
def test_a_wrong_address_names_near_ones(run: Path, address: str, near: str) -> None:
    text = trail.why(run, address)
    assert "Near:" in text and near in text


def test_reading_an_empty_folder_says_so_and_writes_nothing(tmp_path: Path) -> None:
    empty = tmp_path / "nothing"
    empty.mkdir()
    assert trail.tree(empty).startswith("no trace")
    assert "there is no research_book.json" in trail.why(empty, "S01")
    assert list(empty.iterdir()) == []
