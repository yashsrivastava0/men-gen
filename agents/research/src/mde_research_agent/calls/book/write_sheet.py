"""One sheet, or a group of ordinary ones. One spec per kind of sheet.

A main screen, a must-have feature and a main path stand alone in a call; ordinary sheets of one kind share one. The model
answers in flat records (``wire.py``); ``book/sheet_build.py`` puts the sheets together. Without a usable answer the finds
themselves are put in their places (``write_sheet_plain.py``): thinner, never made up.
"""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book import write_sheet_plain as plain
from mde_research_agent.calls.book.wire import (
    AnswersOut,
    BuildOut,
    ContentOut,
    FeaturesOut,
    JourneysOut,
    Kind,
    ScreensOut,
    SheetsIn,
)

TEMPLATES = Path(__file__).parent / "templates"
MOCKS = "mde_research_agent.calls.book.write_sheet_mock"
# What an answer may cost at most, reasoning included. A main screen with three layouts is the longest answer of a run.
ANSWER_TOKENS: dict[Kind, int] = {
    "feature": 14_000,
    "path": 14_000,
    "screen": 24_000,
    "content": 12_000,
    "build": 8_000,
    "answer": 8_000,
}


def _spec(kind: Kind, output: type[BaseModel], fallback: Callable[[SheetsIn], Any]) -> Any:
    return ResearchCallSpec(
        spec=CallSpec(
            id=f"rsch.book.write_sheet.{kind}",
            version=1,
            input_model=SheetsIn,
            output_model=output,
            system_template="write_sheet.system.jinja",
            user_template="write_sheet.user.jinja",
            template_root=TEMPLATES,
            route="deep",
            reasoning_effort="medium",
            max_output_tokens=ANSWER_TOKENS[kind],
            mock_handler=f"{MOCKS}:{fallback.__name__.replace('plain_', 'mock_')}",
            untrusted_inputs=("text",),
            cacheable=False,
            repair=True,
            fallback=f"research.book.write_sheet.{kind}",
        ),
        timeout_s=300.0,
        fallback=fallback,
    )


BY_KIND: dict[Kind, ResearchCallSpec[SheetsIn, Any]] = {
    "feature": _spec("feature", FeaturesOut, plain.plain_features),
    "path": _spec("path", JourneysOut, plain.plain_journeys),
    "screen": _spec("screen", ScreensOut, plain.plain_screens),
    "content": _spec("content", ContentOut, plain.plain_content),
    "build": _spec("build", BuildOut, plain.plain_build),
    "answer": _spec("answer", AnswersOut, plain.plain_answers),
}
SPECS: list[ResearchCallSpec[Any, Any]] = list(BY_KIND.values())
