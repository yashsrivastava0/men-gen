"""What ver.book.enrich is given and what it answers: a few offers where a main screen is plain."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_core.verify_port import VerifyCallInput
from mde_verify_agent.book.calls.common import Out


class EnrichIn(VerifyCallInput):
    screens: list[str] = []
    wanted: str = ""  # "SCR-001: first_screen, picture"
    character: str = ""  # what the person chose and the look's own ways
    sheets: str = ""


class EnrichRow(Out):
    screen: str
    kind: Literal["first_screen", "motion", "highlight", "effect", "picture"]
    add: str = Field(description="what to add, concrete to this screen, in one or two sentences")
    without_it: str = Field(default="", description="motion and effect: what shows when it is off")
    subject: str = Field(default="", description="picture: what is on it")
    mood: str = Field(default="", description="picture: its mood")
    search_words: str = Field(default="", description="picture: words for a picture library")
    on: Literal["what_it_does", "how_it_looks"] = "how_it_looks"


class EnrichOut(Out):
    found: list[EnrichRow] = Field(default=[], description="at most 10; empty is a good answer")
