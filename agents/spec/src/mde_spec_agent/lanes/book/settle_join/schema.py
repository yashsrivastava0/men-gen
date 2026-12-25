"""What spec.book.settle_join is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

Verdict = Literal["same", "contradiction", "changed"]


class SettleJoinIn(BookIn):
    texts: str = ""  # every text once, under its label S1, S2 ...
    lines: str = ""  # the package lines these texts rest on
    pairs: list[str] = Field(default_factory=list)  # "P1 S3 S17": two texts that sound alike


class JoinRow(BookOut):
    texts: list[str] = Field(
        description="S1, S4, S9: all texts that become one. Only for changed: the one whose wording has to change"
    )
    verdict: Verdict = Field(
        description="same: they answer one question or tell one rule. contradiction: a builder cannot obey them all. "
        "changed: both stay, but one sentence of this one goes against the other"
    )
    keep: str = Field(
        description="label of the one that stays; for changed the same label as in texts"
    )
    question: str = Field(
        default="",
        description="only for a decision: the new question, when the old one is too narrow now; else empty",
    )
    text: str = Field(
        default="",
        description="the whole new wording of the answer or the rule, without its question; empty when it is right as it is",
    )
    until_then: str = Field(
        default="",
        description="the new wording of what stands behind 'Until then', when that has to change; else empty",
    )
    reason: str = Field(
        default="", description="for a contradiction and for changed: why this holds"
    )


class SettleJoinOut(BookOut):
    joins: list[JoinRow] = Field(default_factory=list)
    different: list[str] = Field(
        default_factory=list,
        description="P2, P5: the pairs of which both texts stay, also when one of them is changed",
    )
