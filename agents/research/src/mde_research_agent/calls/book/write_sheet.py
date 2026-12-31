"""``rsch.book.write_sheet.*`` (route ``deep``): the first writing of a sheet. One spec for each kind, because each kind has its
own answer; the rules of writing are one text that all of them include (``book_part_rules.jinja``).

Content, build hints and look-ups have no second writing of another form: with new finds the same spec writes them again.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, Literal

from pydantic import BaseModel

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book import sheet_answers as a
from mde_research_agent.calls.book import sheet_mocks as mocks
from mde_research_agent.calls.book.writing import TEMPLATES, WriteIn

CALL_ID = "rsch.book.write_sheet"
VERSION = 2


def sheet_spec(
    call_id: str,
    version: int,
    out: type[BaseModel],
    mock: str,
    fallback: Callable[[WriteIn], Any],
    *,
    templates: str,
    max_tokens: int,
    timeout_s: float = 1200.0,
    effort: Literal["medium", "high"] = "high",
) -> ResearchCallSpec[WriteIn, Any]:
    return ResearchCallSpec(
        spec=CallSpec(
            id=call_id,
            version=version,
            input_model=WriteIn,
            output_model=out,
            system_template=f"{templates}.system.jinja",
            user_template=f"{templates}.user.jinja",
            template_root=TEMPLATES,
            route="deep",
            reasoning_effort=effort,
            max_output_tokens=max_tokens,
            mock_handler=f"mde_research_agent.calls.book.{mock}",
            untrusted_inputs=("text",),
            cacheable=True,
            repair=True,
            fallback="research.book.from_finds",
        ),
        timeout_s=timeout_s,
        fallback=fallback,
    )


def _draft(
    kind: str, out: type[BaseModel], mock: str, fallback: Callable[[WriteIn], Any], tokens: int
) -> ResearchCallSpec[WriteIn, Any]:
    return sheet_spec(
        f"{CALL_ID}.{kind}",
        VERSION,
        out,
        mock,
        fallback,
        templates="book_write_sheet",
        max_tokens=tokens,
    )


def draft_screen(inp: WriteIn) -> a.ScreenOut:
    return _without_layouts(mocks.mock_screen(inp))


def draft_screen_from_finds(inp: WriteIn) -> a.ScreenOut:
    return _without_layouts(mocks.screen_from_finds(inp))


def _without_layouts(out: a.FinalScreenOut) -> a.ScreenOut:
    return a.ScreenOut.model_validate(out.model_dump(exclude={"layouts"}))


FEATURE = _draft(
    "feature", a.FeatureOut, "sheet_mocks:mock_feature", mocks.feature_from_finds, 24000
)
JOURNEY = _draft(
    "journey", a.JourneyOut, "sheet_mocks:mock_journey", mocks.journey_from_finds, 24000
)
SCREEN = _draft("screen", a.ScreenOut, "write_sheet:draft_screen", draft_screen_from_finds, 24000)
SHORT = _draft("short", a.ShortOut, "sheet_mocks:mock_short", mocks.short_from_finds, 24000)
CONTENT = _draft(
    "content", a.ContentOut, "sheet_mocks:mock_content", mocks.content_from_finds, 24000
)
HINTS = _draft("hints", a.HintsOut, "sheet_mocks:hints_from_finds", mocks.hints_from_finds, 16000)
LOOK_UP = _draft("look_up", a.LookUpOut, "sheet_mocks:look_up_from_finds", mocks.look_up_from_finds, 14000)  # fmt: skip
SPECS: list[ResearchCallSpec[Any, Any]] = [
    FEATURE,
    JOURNEY,
    SCREEN,
    SHORT,
    CONTENT,
    HINTS,
    LOOK_UP,
]
