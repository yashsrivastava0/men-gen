"""One app, from the finds and reviews about it.

The model never counts. For what people praise and hate it names the numbers of the reviews that say it; code counts them, takes
the dates and copies the quote (``book/profiles.py``). Without a model the finds stand in their places and nobody judges the
reviews.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.wire import FindRow, R
from mde_research_agent.core.text import stem_set

ProfilePart = Literal[
    "main_menu", "main_screens", "main_path", "look", "words", "limits", "features"
]
PLACE: dict[str, ProfilePart] = {
    "steps": "main_path",
    "layout": "main_screens",
    "look": "look",
    "words": "words",
    "rule": "limits",
}


class ReviewRow(R):
    n: int
    stars: int = 0
    date: str = ""
    text: str


class OurRow(R):
    """One of our own parts a review may help."""

    id: str
    name: str


class ProfileIn(R):
    id: str
    name: str
    kind: str
    why: str = ""
    store: str = ""  # what the store says about it, only for orientation
    finds: list[FindRow] = Field(default_factory=list)
    reviews: list[ReviewRow] = Field(default_factory=list)
    ours: list[OurRow] = Field(default_factory=list)
    text: str = ""

    @model_validator(mode="after")
    def _build_text(self) -> ProfileIn:
        out = [f"THE APP: {self.id} {self.name} ({self.kind}). Chosen because: {self.why}"]
        if self.store:
            out += ["", "What its store page says (for orientation, not a find):", self.store]
        out += ["", "FINDS", *(line for f in self.finds for line in f.lines())]
        out += ["", "REVIEWS, number, stars of 5, date, words"]
        out += [f"{r.n}. {r.stars}/5 | {r.date} | {r.text}" for r in self.reviews] or ["(none)"]
        out += ["", "PARTS OF OUR APP", *(f"{o.id} {o.name}" for o in self.ours)]
        self.text = "\n".join(out)
        return self


class ProfileRec(R):
    part: ProfilePart
    rests_on: list[str] = Field(description="The numbers of the finds (K..) that say it.")
    text: str = Field(description="One thing about this app, said exactly.")


class ReviewRec(R):
    side: Literal["praise", "hate"]
    reviews: list[int] = Field(
        description="The numbers of ALL reviews that say this; the clearest one first."
    )
    text: str = Field(description="What they praise or hate, in one plain sentence.")
    helps: list[str] = Field(
        default_factory=list, description="The parts of our app this matters for (F.., P.., S..)."
    )


class ProfileOut(R):
    lines: list[ProfileRec] = Field(default_factory=list)
    reviews: list[ReviewRec] = Field(default_factory=list)


def plain(inp: ProfileIn) -> ProfileOut:
    """Every find in its place; reviews are not judged."""
    return ProfileOut(
        lines=[
            ProfileRec(part=PLACE.get(f.kind, "features"), rests_on=[f.id], text=f.fact)
            for f in inp.finds
            if f.kind != "problem"
        ]
    )


def handle(inp: ProfileIn) -> ProfileOut:
    """Offline: the plain profile, and the first sentence of each clear review as one statement."""
    out = plain(inp)
    for r in inp.reviews:
        if r.stars == 3:
            continue
        first = r.text.split(". ")[0].rstrip(".") + "."
        said = stem_set(r.text)
        helps = [o.id for o in inp.ours if stem_set(o.name) & said]
        side = "praise" if r.stars > 3 else "hate"
        out.reviews.append(ReviewRec(side=side, reviews=[r.n], text=first, helps=helps[:4]))
    return out


SPEC: ResearchCallSpec[ProfileIn, ProfileOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.profile",
        version=1,
        input_model=ProfileIn,
        output_model=ProfileOut,
        system_template="profile.system.jinja",
        user_template="profile.user.jinja",
        template_root=Path(__file__).parent / "templates",
        route="standard",
        reasoning_effort="low",
        max_output_tokens=8_000,
        mock_handler="mde_research_agent.calls.book.profile:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.profile",
    ),
    timeout_s=120.0,
    fallback=plain,
)
SPECS = [SPEC]
