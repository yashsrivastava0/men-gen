"""The model calls of the research book, one module each. A module lists its call specs in ``SPECS``.

| Module | Route | Job |
| --- | --- | --- |
| ``cast`` | standard | choose the apps from the candidates, with reasons |
| ``profile`` | standard | one app, from the finds and reviews about it |
| ``features`` | standard | group the features of all apps |
| ``questions`` | standard | questions and searches for a group of orders |
| ``read_page`` | fast | one page, several open questions: finds with quotes |
| ``see_screen`` | standard | one picture (or the words about a screen): a layout reference |
| ``check_finds`` | standard | right kind of app? right question? |
| ``write_sheet`` | deep | one sheet, or a group of ordinary ones (one spec per kind of sheet) |
| ``builder_check`` | standard | what would I have to make up? |
| ``enhance_sheet`` | deep | the final sheet (one spec per kind of sheet) |
| ``mend`` | standard | put single lines of a finished sheet right |
| ``look`` | deep | the directions |
| ``summary`` | standard | the first page and the offers |
"""

from __future__ import annotations

from typing import Any

from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book import (
    builder_check,
    cast,
    check_finds,
    enhance_sheet,
    features,
    look,
    mend,
    profile,
    questions,
    read_page,
    see_screen,
    summary,
    write_sheet,
)

MODULES = (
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
    mend,
    look,
    summary,
)


def book_specs() -> list[ResearchCallSpec[Any, Any]]:
    return [spec for module in MODULES for spec in module.SPECS]
