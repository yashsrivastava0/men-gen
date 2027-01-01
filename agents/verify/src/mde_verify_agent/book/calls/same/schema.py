"""What ver.book.same is given and what it answers: one thing done two ways."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_core.verify_port import VerifyCallInput
from mde_verify_agent.book.calls.common import Out


class SameIn(VerifyCallInput):
    screens: str = ""
    standing: str = ""  # behaviour everywhere: settled
    lines: str = ""  # the numbered lines, grouped by kind of thing


class SameRow(Out):
    screen: str = Field(description="the ONE screen to change, SCR-###: the one that differs")
    lines: list[int] = Field(
        default=[],
        description="numbers of the lines that show the difference: one of this screen and one of another; for something missing here, lines of the other screens",
    )
    problem: Literal["two_of_one_thing", "other_words", "other_place", "missing_here"]
    change: str = Field(
        description="what this screen must change, naming the thing and the screen to copy"
    )
    on: Literal["what_it_does", "how_it_looks"]


class SameOut(Out):
    found: list[SameRow] = Field(default=[], description="at most 10; empty when the screens agree")
