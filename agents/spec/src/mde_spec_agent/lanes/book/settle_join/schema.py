"""What spec.book.settle_join is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

Verdict = Literal["different", "same", "contradiction"]


class SettleJoinIn(BookIn):
    pairs: str = ""  # "P1", then two texts, each under its label S1, S2 ...
    lines: str = ""  # the package lines these texts rest on
    names: list[str] = []  # for code only: the two labels of each pair, "P1 S3 S17"


class PairRow(BookOut):
    pair: str = Field(description="P1")
    verdict: Verdict = Field(
        description="different: about two things, both stay. same: one says nothing the other does not, or together they are "
        "one. contradiction: a builder cannot obey both"
    )
    keep: str = Field(default="", description="label of the one that stays; empty for different")
    text: str = Field(
        default="",
        description="the whole new wording of the one that stays, when it must change; empty when it is right as it is",
    )
    reason: str = Field(default="", description="only for a contradiction: why this one holds")


class SettleJoinOut(BookOut):
    pairs: list[PairRow] = []
