"""``rsch.book.enhance_sheet.*`` (route ``deep``): the final sheet, written again as a whole from the draft, the questions of the
developer and everything found since. The same call mends a sheet in which code found mistakes (a block PROBLEMS)."""

from __future__ import annotations

from typing import Any

from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book import sheet_answers as a
from mde_research_agent.calls.book import sheet_mocks as mocks
from mde_research_agent.calls.book.write_sheet import sheet_spec

CALL_ID = "rsch.book.enhance_sheet"
VERSION = 2
_T = "book_enhance_sheet"

FEATURE = sheet_spec(
    f"{CALL_ID}.feature", VERSION, a.FeatureOut, "sheet_mocks:mock_feature", mocks.feature_from_finds, templates=_T, effort="medium", max_tokens=28000
)  # fmt: skip
JOURNEY = sheet_spec(
    f"{CALL_ID}.journey", VERSION, a.JourneyOut, "sheet_mocks:mock_journey", mocks.journey_from_finds, templates=_T, effort="medium", max_tokens=28000
)  # fmt: skip
SCREEN = sheet_spec(
    f"{CALL_ID}.screen", VERSION, a.FinalScreenOut, "sheet_mocks:mock_screen", mocks.screen_from_finds, templates=_T, effort="medium", max_tokens=32000
)  # fmt: skip
SHORT = sheet_spec(
    f"{CALL_ID}.short", VERSION, a.ShortOut, "sheet_mocks:mock_short", mocks.short_from_finds, templates=_T, effort="medium", max_tokens=28000
)  # fmt: skip
SPECS: list[ResearchCallSpec[Any, Any]] = [FEATURE, JOURNEY, SCREEN, SHORT]
