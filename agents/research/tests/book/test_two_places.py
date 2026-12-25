"""The same package in two countries: other searches where the answer depends on the place, the same ones everywhere else."""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

import pytest
from support.book_run import export, open_world

from mde_research_agent.book.compose import make_book
from mde_research_agent.book.order_app import countries_in
from mde_research_agent.book.tracing import read_trace

HOLIDAYS = {
    "id": "L02",
    "question": "On which public holidays is a shed usually closed?",
    "helps": ["R01"],
    "here": "[country]",
    "mark": "guess",
}


def _in(place: str) -> dict[str, Any]:
    raw = export()
    package = raw["brief"]["package"]
    package["app"]["place"] = {"text": place, "mark": "said", "words": [], "reason": ""}
    package["look_ups"].append(HOLIDAYS)
    return raw


def _searches(folder: Path, place: str) -> dict[str, tuple[str, str]]:
    """Every web search of a whole run without a model: its words, its country, and what it was for."""
    world = open_world(folder, raw=_in(place), model=False)
    asyncio.run(make_book(world.run))
    assert read_trace(world.ctx.folder)
    return {r.query: (r.country or "", r.query) for r in world.web.web.requests}


def test_only_what_depends_on_the_place_is_searched_differently(tmp_path: Path) -> None:
    here = _searches(tmp_path / "a", "A village near Porto, Portugal")
    there = _searches(tmp_path / "b", "A village near Nagoya, Japan")
    only_here, only_there = set(here) - set(there), set(there) - set(here)
    assert only_here and len(only_here) == len(only_there)
    assert all("portugal" in q.casefold() and here[q][0] == "pt" for q in only_here)
    assert all("japan" in q.casefold() and there[q][0] == "jp" for q in only_there)
    assert all("holiday" in q.casefold() for q in only_here | only_there)
    same = set(here) & set(there)
    assert len(same) > 5 * len(only_here), "most of the app is the same everywhere"
    assert not any(w in q.casefold() for q in same for w in ("portugal", "japan"))
    assert all(here[q][0] == there[q][0] == "" for q in same)


@pytest.mark.parametrize(
    ("text", "codes"),
    [
        ("Porto, Portugal", ["pt"]),
        ("Θεσσαλονίκη, Ελλάδα.", ["gr"]),
        ("in der Schweiz und Österreich", ["ch", "at"]),
        ("日本の会社", ["jp"]),
        ("القاهرة، مصر", ["eg"]),
        ("عمان، الأردن", ["jo"]),  # a capital, not the country of the same name
        ("One house, no country named", []),
    ],
)
def test_a_country_is_known_by_the_name_its_people_use(text: str, codes: list[str]) -> None:
    assert countries_in(text) == codes
