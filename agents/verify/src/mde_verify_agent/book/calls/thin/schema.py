"""What ver.book.thin is given and what it answers: what a builder would have to make up."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_core.verify_port import VerifyCallInput
from mde_verify_agent.book.calls.common import Out


class ThinIn(VerifyCallInput):
    screens: list[str] = []  # the screens whose sheets stand below
    standing: str = ""
    sheets: str = ""


class ThinRow(Out):
    screen: str
    about: str = Field(default="", description="the id of the row it is about, as in the sheet")
    question: str = Field(description="what a builder would have to make up, as ONE question")
    kind: Literal["value", "state", "action", "words", "look"]


class ThinOut(Out):
    found: list[ThinRow] = Field(
        default=[], description="at most 10; empty when every screen can be built as written"
    )
