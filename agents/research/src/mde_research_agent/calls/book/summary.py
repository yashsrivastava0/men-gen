"""The first page of the book and the offers.

The model sees what the sheets say in one line each, how often a feature was seen, what the figure checks found and what is
still open. It chooses what matters most; it adds nothing. Without a model code takes the opening lines of the main sheets and
the must-haves our package misses.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.wire import MARK, RESTS, FindRow, R
from mde_research_agent.domain.book import Mark


class SaidRow(R):
    """A line of a sheet that may matter on the first page."""

    sheet: str
    name: str
    main: bool = False
    mark: Mark
    rests_on: list[str] = Field(default_factory=list)
    text: str


class MissingRow(R):
    """A feature other apps have and our package has not."""

    feature: str
    level: str
    seen: str  # "3 of 5"
    by: str = ""  # who has it: "X01 Name, X03 Name"
    ours: Literal["missing", "later"]
    rests_on: list[str] = Field(
        default_factory=list
    )  # the finds, or the apps when no find is named


class CheckRow(R):
    """A guess of the package that does not fit what was found."""

    id: str
    name: str
    ours: str
    verdict: str
    rests_on: list[str] = Field(default_factory=list)
    found: str


class SummaryIn(R):
    about: str
    lines: int  # at most this many on the first page
    offers: int  # at most this many feature offers
    ours: list[str] = Field(default_factory=list)  # "F01 Its name": all our features and paths
    said: list[SaidRow] = Field(default_factory=list)
    missing: list[MissingRow] = Field(default_factory=list)
    checks: list[CheckRow] = Field(default_factory=list)
    finds: list[FindRow] = Field(default_factory=list)
    text: str = ""

    @model_validator(mode="after")
    def _build_text(self) -> SummaryIn:
        out = ["OUR APP", self.about, "", "WHAT OUR APP HAS", *self.ours, "", "WHAT THE SHEETS SAY"]
        out += [
            f"{s.sheet} {s.name}{' (MAIN)' if s.main else ''} [{s.mark} {' '.join(s.rests_on)}]: {s.text}"
            for s in self.said
        ]
        out += ["", "SEEN IN OTHER APPS AND NOT IN OUR PACKAGE"]
        out += [
            f"{m.feature}: seen in {m.seen} apps{f' ({m.by})' if m.by else ''}, {m.level}; ours: {m.ours}; rests on {' '.join(m.rests_on)}"
            for m in self.missing
        ] or ["(nothing)"]
        out += ["", "GUESSES OF OUR PACKAGE AGAINST WHAT WAS FOUND"]
        out += [
            f"{c.id} {c.name} | ours: {c.ours} | {c.verdict} | [{' '.join(c.rests_on)}] {c.found}"
            for c in self.checks
        ] or ["(nothing)"]
        out += ["", "FINDS", *(line for f in self.finds for line in f.lines())]
        self.text = "\n".join(out)
        return self


class SummaryLine(R):
    rests_on: list[str] = Field(default_factory=list, description=RESTS)
    mark: Mark = Field(description=MARK)
    text: str = Field(description="One thing that decides whether this app becomes good.")


class OfferRec(R):
    kind: Literal["feature", "guess", "contradiction"]
    title: str = Field(description="Three to eight words.")
    about: list[str] = Field(
        default_factory=list, description="Numbers of our package it touches (F.., R.., S..)."
    )
    rests_on: list[str] = Field(default_factory=list, description=RESTS)
    mark: Mark = Field(description=MARK)
    text: str = Field(
        description="The reason in one or two sentences: who does it, what it brings."
    )


class SummaryOut(R):
    lines: list[SummaryLine] = Field(default_factory=list)
    offers: list[OfferRec] = Field(default_factory=list)


def by_code(inp: SummaryIn) -> SummaryOut:
    """The opening lines of the main sheets that stand on finds, the must-haves we miss, the guesses that differ."""
    out = SummaryOut()
    told: set[str] = set()
    for s in inp.said:
        if s.main and s.mark == "found" and s.text not in told:
            told.add(s.text)
            out.lines.append(
                SummaryLine(rests_on=s.rests_on, mark="found", text=f"{s.name}: {s.text}")
            )
    out.lines = out.lines[: inp.lines]
    for m in inp.missing:
        if m.level != "special":
            text = f"{m.feature}: seen in {m.seen} apps we looked at."
            out.offers.append(
                OfferRec(
                    kind="feature", title=m.feature, rests_on=m.rests_on, mark="advice", text=text
                )
            )
    out.offers = out.offers[: inp.offers]
    for c in inp.checks:
        if c.verdict == "differs" and c.rests_on:
            out.offers.append(
                OfferRec(
                    kind="guess",
                    title=f"{c.name.rstrip('.')}: other apps differ",
                    about=[c.id],
                    rests_on=c.rests_on,
                    mark="found",
                    text=f"Our guess: {c.ours} Found: {c.found}",
                )
            )
    return out


def handle(inp: SummaryIn) -> SummaryOut:
    return by_code(inp)


SPEC: ResearchCallSpec[SummaryIn, SummaryOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.summary",
        version=2,
        input_model=SummaryIn,
        output_model=SummaryOut,
        system_template="summary.system.jinja",
        user_template="summary.user.jinja",
        template_root=Path(__file__).parent / "templates",
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=6_000,
        mock_handler="mde_research_agent.calls.book.summary:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.summary",
    ),
    timeout_s=120.0,
    fallback=by_code,
)
SPECS = [SPEC]
