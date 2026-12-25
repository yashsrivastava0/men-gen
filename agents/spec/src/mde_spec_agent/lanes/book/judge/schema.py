"""What spec.book.judge is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

Test = Literal["swap", "difference", "at_home", "fit"]


class JudgeIn(BookIn):
    kind: Literal["ideas", "looks", "layouts", "touches"] = "ideas"
    keep: int = 0  # how many may stay of each group; 0 = each is judged for itself
    labels: list[str] = Field(default_factory=list)  # G1-A, G1-B, G2-A ...
    ordinary: list[str] = Field(default_factory=list)  # labels that may be ordinary
    character: str = ""
    items: str = ""  # the candidates under their labels, group by group


class VerdictRow(BookOut):
    label: str
    would_also_fit: str = Field(
        description="written first: another app it would suit just as well without a change, or 'none'; be honest"
    )
    nearest: str = Field(
        description="the label of the same group it is most alike, and in what; empty when it is alone in its group"
    )
    failed: list[Test] = Field(description="the tests it does not pass; empty when it passes all")
    keep: bool
    place: int = Field(description="its rank inside its group, 1 is the best; no rank twice")
    reason: str = Field(
        description="when it stays: what makes it strong, in one sentence. When it goes: what to change, so that its writer can act on it"
    )

    mend: str = Field(
        default="",
        description="when it stays: its small faults, at most three, each in half a sentence with what to change. With do_anyway: within which limits it is built. Whoever builds it reads this. Empty when there is none; never for anything else that goes back",
    )
    do_anyway: bool = Field(
        default=False,
        description="only for a special touch that goes back: true when it helps the person and any good app would simply do it",
    )


class JudgeOut(BookOut):
    verdicts: list[VerdictRow] = Field(description="exactly one for each label")
