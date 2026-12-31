"""What ver.book.clash is given and what it answers: two places of the book that cannot both hold."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_core.verify_port import VerifyCallInput
from mde_verify_agent.book.calls.common import Out


class ClashIn(VerifyCallInput):
    screens: str = ""
    standing: str = ""
    lines: str = ""  # the person's word, the people, the journeys, rules with where they count


class ClashRow(Out):
    screen: str = Field(
        default="",
        description="the screen that has to change; empty when the fault is in a rule, a server call or the data",
    )
    lines: list[int] = Field(default=[], description="numbers of the lines that disagree")
    problem: Literal[
        "breaks_a_rule",
        "screens_disagree",
        "against_server_call",
        "nobody_serves_it",
        "against_the_person",
    ]
    change: str = Field(description="what has to be different, in one or two sentences")
    fault_in: Literal["screen", "rule", "server_call", "data"]
    only_the_person_can_decide: bool = False


class ClashOut(Out):
    found: list[ClashRow] = Field(default=[], description="at most 10; empty when nothing clashes")
