"""The two calls of the cast (route ``standard``).

``rsch.book.cast.words`` finds the short wordings a store and a search service understand: code can only cut words out of the
package, a store lists apps under words of its own. ``rsch.book.cast`` chooses from the candidates that code collected. It
picks numbers it was shown; code checks them and adds everything else about an app.
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import Field, model_validator

from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.asking import W, block, make_spec
from mde_research_agent.core.text import stem_set

WORDS_ID = "rsch.book.cast.words"
CALL_ID = "rsch.book.cast"
Kind = Literal["rival", "leader", "neighbour"]


# --- the words ------------------------------------------------------------------------------------------------------
class CastWordsIn(W):
    app: str  # the card of the app
    moments: list[str] = Field(default_factory=list)  # our main moments, in order
    made: list[str] = Field(default_factory=list)  # wordings code cut out of the package
    refused: list[str] = Field(default_factory=list)
    languages: list[str] = Field(default_factory=list)
    store_most: int = 12
    web_most: int = 6
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build(self) -> CastWordsIn:
        self.text = [
            *block("OUR APP", [self.app]),
            *block("ITS MAIN MOMENTS", [f"{i}. {x}" for i, x in enumerate(self.moments, 1)]),
            *block("WORDS CUT OUT OF THE PACKAGE", self.made),
            *block("NEVER IN A SEARCH", self.refused),
        ]
        return self


class MomentWords(W):
    moment: int
    search: str


class CastWordsOut(W):
    store: list[str]
    web: list[str]
    moments: list[MomentWords]


def cut_words(inp: CastWordsIn) -> CastWordsOut:
    """Without a model: the words of the package as they are. For the moments code has words of its own."""
    return CastWordsOut(
        store=inp.made[: inp.store_most],
        web=[f"app for {x}" for x in inp.made[: inp.web_most]],
        moments=[],
    )


# --- the choice -----------------------------------------------------------------------------------------------------
class CandidateIn(W):
    n: int
    name: str
    maker: str = ""
    about: str = ""
    platforms: list[str] = Field(default_factory=list)
    rating: str = ""
    ratings: int = 0
    seen: int = 1  # how many searches named it
    moments: list[int] = Field(default_factory=list)  # found when searching for these moments
    liked: bool = False
    site: bool = False  # it has a site of its own

    def line(self) -> str:
        facts = [self.maker, ", ".join(self.platforms) or "web only"]
        facts.append("own site" if self.site else "no site seen")
        if self.ratings:
            facts.append(f"{self.rating} from {self.ratings} ratings")
        facts.append(f"named by {self.seen} searches")
        if self.moments:
            facts.append("found for moment " + ", ".join(map(str, self.moments)))
        if self.liked:
            facts.append("THE USER LIKES THIS ONE: always choose it")
        return f"{self.n}. {self.name} ({'; '.join(x for x in facts if x)})\n   {self.about}"


class CastIn(W):
    app: str
    moments: list[str] = Field(default_factory=list)
    candidates: list[CandidateIn]
    want: int
    neighbours: int = 1
    reserves: int = 3
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build(self) -> CastIn:
        self.text = [
            *block("OUR APP", [self.app]),
            *block("OUR MAIN MOMENTS", [f"{i}. {x}" for i, x in enumerate(self.moments, 1)]),
            *block("CANDIDATES", [c.line() for c in self.candidates]),
        ]
        return self


class ChosenApp(W):
    candidate: int
    kind: Kind
    why: str
    moment: int = 0  # the moment a neighbour solves, 0 for a rival or a leader
    reserve: bool = False  # only when nothing can be read about one of the others


class CastOut(W):
    apps: list[ChosenApp]
    no_rival: str = ""


def _fits(c: CandidateIn, app: str) -> int:
    return len(stem_set(f"{c.name} {c.about}") & stem_set(app))


def choose_plainly(inp: CastIn) -> CastOut:
    """The candidates that share most words with our app, else in the order code ranked them; neighbours from those found for
    one of our moments."""
    near = [c for c in inp.candidates if c.moments and not c.liked and _fits(c, inp.app) < 3]
    near = (near or [c for c in reversed(inp.candidates) if not c.liked])[: inp.neighbours]
    if len(inp.candidates) <= 1:
        near = []
    taken = {c.n for c in near}
    first = [c for c in inp.candidates if c.liked or c.n not in taken]
    first = sorted(first, key=lambda c: (not c.liked, -min(_fits(c, inp.app), 4), c.n))
    most = max(1, inp.want - len(near))
    first, rest = first[:most], first[most:]
    apps = [
        ChosenApp(
            candidate=c.n,
            kind="rival" if _fits(c, inp.app) >= 2 else "leader",
            why=f"It turned up in {c.seen} searches for what our app does.",
        )
        for c in first
    ]
    apps += [
        ChosenApp(
            candidate=c.n,
            kind="neighbour",
            moment=(c.moments or [1])[0] if inp.moments else 0,
            why="It turned up when one of our moments was searched for on its own.",
        )
        for c in near
    ]
    apps += [
        ChosenApp(
            candidate=c.n,
            kind="rival" if _fits(c, inp.app) >= 2 else "leader",
            why=f"It turned up in {c.seen} searches for what our app does.",
            reserve=True,
        )
        for c in rest[: inp.reserves]
    ]
    rival = any(a.kind == "rival" for a in apps)
    return CastOut(
        apps=apps, no_rival="" if rival else "No app that turned up does the same job as ours."
    )


def check_cast(inp: CastIn, out: CastOut) -> list[str]:
    known = {c.n for c in inp.candidates}
    stray = [a.candidate for a in out.apps if a.candidate not in known]
    if stray:
        return [f"these candidate numbers do not exist: {stray}"]
    if inp.candidates and not out.apps:
        return ["choose at least one app; the best leader or neighbour when there is no rival"]
    return []


WORDS_SPEC = make_spec(
    WORDS_ID,
    version=1,
    template="cast_words",
    takes=CastWordsIn,
    gives=CastWordsOut,
    route="standard",
    effort="high",
    tokens=12000,
    timeout_s=1200,
    handler="cast:cut_words",
    fallback=cut_words,
)
SPEC = make_spec(
    CALL_ID,
    version=1,
    template="cast",
    takes=CastIn,
    gives=CastOut,
    route="standard",
    effort="high",
    tokens=20000,
    timeout_s=1200,
    handler="cast:choose_plainly",
    fallback=choose_plainly,
    validators=(check_cast,),
)
SPECS: list[ResearchCallSpec[Any, Any]] = [WORDS_SPEC, SPEC]
