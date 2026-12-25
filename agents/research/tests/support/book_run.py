"""Opens a book run over the made-up package and the made-up web, with the mock model behind the real gateway."""

from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path
from typing import Any

from mde_core.clock import SystemClock
from mde_core.settings import load_settings
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.setup import open_book_run, read_book_input
from mde_research_agent.compose import build_gateway
from mde_research_agent.config import ResearchSettings
from support.book_world import AS_OF, BookWorld, tool_shelf_export


def open_run(
    folder: Path,
    *,
    world: BookWorld | None = None,
    export: dict[str, Any] | None = None,
    model: bool = True,
    limits: Mapping[str, Any] | None = None,
    **more: Any,
) -> BookContext:
    given = read_book_input(export or tool_shelf_export())
    assert given is not None
    gateway = (
        build_gateway(
            load_settings(llm_mode="mock"), ResearchSettings(), SystemClock(), offline=True
        )
        if model
        else None
    )
    return open_book_run(
        given,
        run_id="rrn_book",
        folder=folder,
        ports=(world or BookWorld.made_up()).ports(),
        gateway=gateway,
        label="MOCK" if model else "SEARCH-ONLY",
        as_of=AS_OF,
        limits=limits,
        **more,
    )
