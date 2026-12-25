"""Every Research call spec in one place (for the gateway registry, docs and tests)."""

from __future__ import annotations

from typing import Any

from mde_research_agent.calls import assemble, check, eval_probe, gaps, judge, plan, queries
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book import (
    builder_check,
    cast,
    check_finds,
    enhance_sheet,
    features,
    look,
    profile,
    questions,
    read_page,
    see_screen,
    summary,
    write_sheet,
)
from mde_research_agent.calls.extract import SPECS as EXTRACT_SPECS

BOOK_PREFIX = "rsch.book."
# The twelve calls of the research book, in the order a run makes them. A call that writes several kinds of sheet has one
# spec for each kind (``rsch.book.write_sheet.screen``), because each kind has its own answer schema.
BOOK_CALLS = (
    cast,
    profile,
    features,
    questions,
    read_page,
    see_screen,
    check_finds,
    write_sheet,
    builder_check,
    enhance_sheet,
    look,
    summary,
)


def engine_specs() -> list[ResearchCallSpec[Any, Any]]:
    """The calls of the older engine, for exports without a package."""
    return [
        plan.SPEC,
        queries.SPEC,
        gaps.SPEC,
        *EXTRACT_SPECS.values(),
        assemble.SPEC,
        check.SPEC,
        judge.SPEC,
        eval_probe.PROBE_SPEC,
        eval_probe.JUDGE_SPEC,
    ]


def book_specs() -> list[ResearchCallSpec[Any, Any]]:
    return [spec for call in BOOK_CALLS for spec in call.SPECS]


def all_specs() -> list[ResearchCallSpec[Any, Any]]:
    return [*engine_specs(), *book_specs()]
