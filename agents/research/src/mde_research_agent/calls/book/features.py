"""Group the features of all apps: the same feature under different names becomes one row.

The model only groups and names; it writes no numbers. Which apps have a feature is worked out by code from the lines the
rows point to (``book/must_have.py``), so "seen in 3 of 4" is always a real count. Fallback and mock: our own features,
each with the lines that help it.
"""

from __future__ import annotations

from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec

TEMPLATES = Path(__file__).parent / "templates"


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SeenLine(W):
    """One thing an app has or does."""

    n: int
    app: str  # X id
    says: str
    helps: list[str] = Field(default_factory=list)  # our numbers, from the find


class OurFeature(W):
    id: str
    name: str
    says: str = ""


class FeaturesIn(W):
    app: str
    apps: list[str]  # "X01 Name (rival)"
    ours: list[OurFeature]
    paths: list[str] = Field(default_factory=list)  # "P01 Its name: its steps"
    whole: list[str] = Field(default_factory=list)  # "APP: Without internet ..."
    rules: list[str] = Field(
        default_factory=list
    )  # "R01 Its text": a rule of ours can be what they call a feature
    later: list[str] = Field(default_factory=list)  # "later1 Its name"
    refused: list[str] = Field(default_factory=list)  # "refused1 Its name"
    left_out: list[str] = Field(default_factory=list)
    lines: list[SeenLine]
    text: str = ""  # the lines as one block: words of web pages, untrusted


class FeatureRow(W):
    feature: str = Field(
        description="A short name for what a person can do, 2 to 7 words, in plain words. No name of an app."
    )
    lines: list[int] = Field(description="The numbers of all lines that show it.")
    ours: list[str] = Field(
        description="The ids that do the same: our features (F..), a path of ours in which it happens (P..), a rule of ours (R..), what holds for our whole app (APP), what we want later (later1), what was refused (refused1). Empty when we have nothing like it."
    )


class FeaturesOut(W):
    rows: list[FeatureRow]


def block(lines: list[SeenLine]) -> str:
    return "\n".join(f"[{x.n}] {x.app}: {x.says}" for x in lines)


def by_our_features(inp: FeaturesIn) -> FeaturesOut:
    """Only what is sure: a line helps one of our features, so its app has something like it. Nothing new is named."""
    rows = []
    for f in inp.ours:
        lines = [x.n for x in inp.lines if x.helps[:1] == [f.id]] or [
            x.n for x in inp.lines if f.id in x.helps
        ]
        if lines:
            rows.append(FeatureRow(feature=f.name, lines=lines, ours=[f.id]))
    return FeaturesOut(rows=rows)


def validate(inp: FeaturesIn, out: FeaturesOut) -> list[str]:
    known = {x.n for x in inp.lines}
    if inp.lines and not any(set(r.lines) & known for r in out.rows):
        return ["no row names a line"]
    return []


SPEC: ResearchCallSpec[FeaturesIn, FeaturesOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.features",
        version=2,
        input_model=FeaturesIn,
        output_model=FeaturesOut,
        system_template="features.system.jinja",
        user_template="features.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=8000,
        mock_handler="mde_research_agent.calls.book.features:by_our_features",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.features",
    ),
    timeout_s=120.0,
    fallback=by_our_features,
    validators=(validate,),
)
SPECS = [SPEC]
