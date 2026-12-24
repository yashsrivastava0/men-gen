"""The final sheet, from the draft and the new finds. One spec per kind of sheet.

The input is the same as for the draft, plus the draft itself, the builder's questions and what code found wrong. The
fallback returns only the NEW finds, each in its place: ``book/sheets.py`` adds them to the draft, which stays as it is. The
same call writes a sheet again when the final checks found something (``book/checks.py``).
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
from typing import Any

from pydantic import BaseModel

from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book import write_sheet_mock as mock
from mde_research_agent.calls.book.wire import (
    AnsweredRec,
    AnswersAgain,
    BuildAgain,
    ContentAgain,
    FeaturesAgain,
    JourneysAgain,
    Kind,
    ScreensAgain,
    SheetsIn,
)
from mde_research_agent.calls.book.write_sheet import BY_KIND as WRITE

OUTPUTS: dict[Kind, type[BaseModel]] = {
    "feature": FeaturesAgain,
    "path": JourneysAgain,
    "screen": ScreensAgain,
    "content": ContentAgain,
    "build": BuildAgain,
    "answer": AnswersAgain,
}
MOCKS: dict[Kind, Callable[[SheetsIn], BaseModel]] = {
    "feature": mock.mock_features,
    "path": mock.mock_journeys,
    "screen": mock.mock_screens,
    "content": mock.mock_content,
    "build": mock.mock_build,
    "answer": mock.mock_answers,
}


def only_new(inp: SheetsIn) -> SheetsIn:
    """The same task with the new finds only."""
    jobs = [j.model_copy(update={"finds": [f for f in j.finds if f.new]}) for j in inp.jobs]
    return inp.model_copy(update={"jobs": jobs})


def handle(inp: SheetsIn) -> BaseModel:
    """Offline: the mock sheet with all finds; a question for research counts as answered when a new find came."""
    answered = [
        AnsweredRec(sheet=job.id, n=a.n)
        for job in inp.jobs
        if any(f.new for f in job.finds)
        for a in job.asked
        if a.who == "research"
    ]
    return OUTPUTS[inp.kind](**dict(MOCKS[inp.kind](inp)), answered=answered)


def _spec(kind: Kind) -> ResearchCallSpec[SheetsIn, Any]:
    first = WRITE[kind]

    def fallback(inp: SheetsIn) -> Any:
        return OUTPUTS[kind](**dict(first.fallback(only_new(inp))))

    return replace(
        first,
        spec=replace(
            first.spec,
            id=f"rsch.book.enhance_sheet.{kind}",
            output_model=OUTPUTS[kind],
            system_template="enhance_sheet.system.jinja",
            user_template="enhance_sheet.user.jinja",
            mock_handler="mde_research_agent.calls.book.enhance_sheet:handle",
            fallback=f"research.book.enhance_sheet.{kind}",
        ),
        fallback=fallback,
    )


BY_KIND: dict[Kind, ResearchCallSpec[SheetsIn, Any]] = {kind: _spec(kind) for kind in WRITE}
SPECS: list[ResearchCallSpec[Any, Any]] = list(BY_KIND.values())
