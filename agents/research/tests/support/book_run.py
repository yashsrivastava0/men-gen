"""The made-up package and web behind the steps of a book run: one place for the tests of the searching half."""

from __future__ import annotations

import json
from collections.abc import Callable, Collection, Mapping
from copy import deepcopy
from dataclasses import dataclass
from pathlib import Path
from typing import Any, cast

from mde_research_agent.book.compose import BookRun, open_run
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.calls.base import CallRunner
from mde_research_agent.calls.book import book_specs
from mde_research_agent.domain.book import AppKind
from mde_research_agent.domain.book_work import CastApp, PageNote, Question
from mde_research_agent.ids import CounterIds
from support.book_world import PACKAGE, TODAY, BookWorld
from support.testing import OverrideGateway, make_client


def export() -> dict[str, Any]:
    """Agent 1's export of the tool shed, fresh for every test."""
    return deepcopy(json.loads(PACKAGE.read_text(encoding="utf-8")))


@dataclass
class World:
    """One run in a folder: its context, the web behind it, and every model call it made."""

    run: BookRun
    web: BookWorld
    gateway: OverrideGateway

    @property
    def ctx(self) -> BookContext:
        return self.run.ctx

    @property
    def searches(self) -> list[str]:
        """Every query that left, web and store."""
        return [r.query for r in (*self.web.web.requests, *self.web.store.requests)]


def open_world(
    folder: Path,
    *,
    web: BookWorld | None = None,
    raw: dict[str, Any] | None = None,
    overrides: Mapping[str, Callable[[Any], Any]] | None = None,
    model: bool = True,
    only: Collection[str] = (),
) -> World:
    """Open a run (or go on with one) on the made-up web. ``model=False`` is a run that only searches."""
    web = web or BookWorld()
    gateway = OverrideGateway(make_client(book_specs()), dict(overrides or {}))
    run = open_run(
        raw or export(),
        folder=folder,
        run_id="rrn_test",
        ports=web.ports(),
        runner=CallRunner(cast(Any, gateway), run_id="rrn_test", ids=CounterIds())
        if model
        else None,
        label="mock" if model else "search-only",
        today=TODAY,
        search_only=not model,
        only=only,
    )
    return World(run, web, gateway)


def cast_app(web: BookWorld, name: str, number: str, kind: AppKind = "rival") -> CastApp:
    """An app of the made-up store as a member of the cast."""
    row = next(a for a in web.raw["stores"] if a["name"] == name)
    return CastApp(
        id=number,
        name=name,
        kind=kind,
        why="chosen by hand",
        home=row["site"],
        store=web.store_facts(row),
    )


def with_cast(world: World, *names: str) -> Evidence:
    return Evidence(cast=[cast_app(world.web, n, f"X{i:02d}") for i, n in enumerate(names, 1)])


def question(number: str, orders: list[str], text: str, **more: Any) -> Question:
    return Question(id=number, orders=orders, text=text, **more)


def titles(pages: list[PageNote]) -> list[str]:
    return [p.title for p in pages]
