"""``rsch.book.summary`` (route ``standard``): the five things that matter most, and one sentence of reason for each offer.
Which offers there are is decided by code from the table of must-haves."""

from __future__ import annotations

from typing import Any

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.sheet_answers import Row
from mde_research_agent.calls.book.writing import (
    TEMPLATES,
    FindIn,
    W,
    blocks_of,
    rules_stamp,
)

CALL_ID = "rsch.book.summary"
VERSION = 1


class OfferIn(W):
    id: str  # E01
    name: str
    seen_in: list[str]  # "X01 Name"
    of: int
    finds: list[FindIn] = Field(default_factory=list)


class SummaryIn(W):
    app: str
    cast: list[str] = Field(default_factory=list)
    sheets: list[str] = Field(default_factory=list)  # each sheet in short
    look: list[str] = Field(default_factory=list)
    finds: list[FindIn] = Field(default_factory=list)  # those the sheets rest on most
    offers: list[OfferIn] = Field(default_factory=list)
    most: int = 5
    problems: list[str] = Field(default_factory=list)
    rules: str = Field(default_factory=rules_stamp)
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build_text(self) -> SummaryIn:
        offers = [
            "\n".join(
                [
                    f"{o.id} {o.name}: seen in {', '.join(o.seen_in)}",
                    *(f"  {f.text()}" for f in o.finds),
                ]
            )
            for o in self.offers
        ]
        self.text = [
            *blocks_of("OUR APP", self.app.splitlines()),
            *blocks_of("THE APPS WE LOOKED AT", self.cast),
            *blocks_of("THE SHEETS IN SHORT", self.sheets),
            *blocks_of("THE LOOK IN SHORT", self.look),
            *blocks_of("FINDS THE SHEETS REST ON", [f.text() for f in self.finds]),
            *blocks_of("OFFERS", offers),
            *blocks_of("PROBLEMS code found in your first answer", self.problems),
        ]
        return self


class ReasonRow(Row):
    offer: str
    # code compares names; whether one of our sheets does the same thing under another name only a reader sees
    already_ours: bool = False


class SummaryOut(W):
    lines: list[Row] = Field(default_factory=list)
    offers: list[ReasonRow] = Field(default_factory=list)


def from_finds(inp: SummaryIn) -> SummaryOut:
    return SummaryOut(
        lines=[Row(text=f.fact, mark="found", finds=[f.id]) for f in inp.finds[: inp.most]],
        offers=[
            ReasonRow(offer=o.id, text=o.finds[0].fact, mark="found", finds=[o.finds[0].id])
            for o in inp.offers
            if o.finds
        ],
    )


def mock_summary(inp: SummaryIn) -> SummaryOut:
    out = from_finds(inp)
    for row in out.lines:
        row.text, row.mark = f"Take over first: {row.text}", "advice"
    for row, offer in zip(out.offers, [o for o in inp.offers if o.finds], strict=True):
        row.text = f"{offer.name}: {row.text}"
    return out


SPEC: ResearchCallSpec[SummaryIn, SummaryOut] = ResearchCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=VERSION,
        input_model=SummaryIn,
        output_model=SummaryOut,
        system_template="book_summary.system.jinja",
        user_template="book_summary.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=3000,
        mock_handler="mde_research_agent.calls.book.summary:mock_summary",
        untrusted_inputs=("text",),
        cacheable=True,
        repair=True,
        fallback="research.book.summary_from_finds",
    ),
    timeout_s=240.0,
    fallback=from_finds,
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
