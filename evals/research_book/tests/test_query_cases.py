"""The query cases are well formed, and the runner works on the made-up web. No real search here."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "agents/research/tests"))

from support.book_world import BookWorld  # noqa: E402  # pyright: ignore[reportMissingImports]

from evals.research_book import queries  # noqa: E402


def test_the_cases_cover_many_kinds_places_and_languages() -> None:
    cases = queries.load_cases()
    assert len(cases) >= 20 and len({c.id for c in cases}) == len(cases)
    assert len({c.language for c in cases}) >= 6 and len({c.country for c in cases}) >= 8
    assert all(c.need and c.query and c.good_hit for c in cases)


async def test_the_runner_prints_the_hits() -> None:
    world = BookWorld()
    cases = [
        queries.Case(id="x", need="find a tool", query="find a tool", poor="tool", good_hit="help")
    ]
    text = await queries.run(world.web, cases, poor=True, top=3)
    assert "x: find a tool" in text and "1. " in text and "the poor wording:" in text
    assert world.web.requests[0].objective == "find a tool"
