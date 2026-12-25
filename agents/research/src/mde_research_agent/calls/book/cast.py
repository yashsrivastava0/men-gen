"""Find the apps to look at, and choose them.

``rsch.book.cast_words``: what is this kind of app called, and which apps of other kinds solve our moments? Its answer are
short searches; code checks each one before it is sent. ``rsch.book.cast``: choose direct rivals, leaders and neighbours
from the candidates that were found. The model can only name candidates by their number, so it cannot bring in an app
nobody found. Without a model the plain patterns of the data file search, and plain counting chooses.
"""

from __future__ import annotations

from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field

from mde_contracts.gateway import CallSpec
from mde_research_agent.book.data_files import meaning, shared, step_number
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.domain.book import AppKind

TEMPLATES = Path(__file__).parent / "templates"


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --------------------------------------------------------------------------------------------- the words to search with


class CastWordsIn(W):
    text: str  # our app, its problem, its people and its moments, in the words of the package: untrusted
    refused: list[str] = Field(default_factory=list)
    place: str = ""
    languages: list[str] = Field(default_factory=list)  # of our app, by name, English left out
    most: int = 5


class NeighbourIdea(W):
    moment: str = Field(description="The moment of our app, in a few words.")
    query: str = Field(
        description="A web search for apps of another kind that live from this moment."
    )
    store: str = Field(description="The same for the search field of an app store: 1 to 3 words.")


class CastWordsOut(W):
    kind_names: list[str] = Field(
        description="2 to 4 names for this kind of app as its makers would write them in a store, 2 to 5 words each."
    )
    web: list[str] = Field(description="Wide web searches that find such apps by name.")
    store: list[str] = Field(description="Searches for an app store: 1 to 3 words each.")
    neighbours: list[NeighbourIdea]


def about_app(app: str, problem: str, niche: str, moments: list[str]) -> str:
    lines = [f"Our app: {app}"]
    lines += [f"The problem: {problem}"] if problem else []
    lines += [f"For whom, and what is special: {niche}"] if niche else []
    return "\n".join([*lines, "The moments that matter:", *(f"- {m}" for m in moments)])


def no_words(_inp: CastWordsIn) -> CastWordsOut:
    return CastWordsOut(kind_names=[], web=[], store=[], neighbours=[])


def handle_words(inp: CastWordsIn) -> CastWordsOut:
    """The mock adds nothing of its own: the plain patterns do the searching, as in a run without a model."""
    return no_words(inp)


# --------------------------------------------------------------------------------------------------------- the choice


class CandidateLine(W):
    id: str
    name: str
    says: str
    category: str = ""
    rating: str = ""
    ratings: int = 0
    times_seen: int = 1
    liked: bool = False
    fit: int = 0  # words it shares with this kind of app (counted by code)
    moment: str = ""  # the moment it was searched for, else the one its text fits best (by words)
    near: bool = False  # found by a search for apps of another kind
    has_help: bool = False  # a page of its help was among the hits
    pictures: int = 0  # screens in the store


class CastIn(W):
    app: str
    problem: str = ""
    niche: str = ""
    kind_words: list[str] = Field(default_factory=list)
    moments: list[str]
    refused: list[str] = Field(default_factory=list)
    liked: str = ""  # the app the person named
    candidates: list[CandidateLine]
    lists_say: list[str] = Field(default_factory=list)
    most: int = 5
    text: str = ""  # the candidates as one block: texts of stores and pages, untrusted


class Chosen(W):
    candidate: str = Field(description="The id of the candidate, for example C03.")
    kind: AppKind
    why: str = Field(description="Why this app, in one or two sentences with what was seen.")
    moment: str = Field(
        description="For a neighbour: which of our moments it solves best. Else an empty string."
    )


class CastOut(W):
    apps: list[Chosen]
    no_rival: bool = Field(description="True when no candidate does the same as our app.")


def block(candidates: list[CandidateLine], lists_say: list[str]) -> str:
    lines = []
    for c in candidates:
        facts = [
            c.category,
            f"{c.rating} of 5 from {c.ratings} ratings" if c.rating else "",
            f"found by {c.times_seen} search{'es' if c.times_seen != 1 else ''}",
            "help pages found" if c.has_help else "",
            f"{c.pictures} pictures in the store" if c.pictures else "",
            f"found when we looked for: {c.moment}" if c.near else "",
            "the person likes this app" if c.liked else "",
        ]
        lines += [f"[{c.id}] {c.name} ({', '.join(x for x in facts if x)})", f"    {c.says}"]
    lines += [f"A list on the web says: {x}" for x in lists_say]
    return "\n".join(lines)


def plain_choice(inp: CastIn) -> CastOut:
    """Counting only: who shares most words with this kind of app and was found most often. The reasons say just that."""
    kind = inp.kind_words
    need = 2 if len(kind) >= 3 else 1
    leader = int(step_number("cast", "leader_ratings"))
    ranked = sorted(
        inp.candidates,
        key=lambda c: (not c.liked, -(3 * c.fit + min(c.times_seen, 4)), -c.ratings, c.id),
    )
    out: list[Chosen] = []
    for c in ranked:
        seen = f"Found by {c.times_seen} search{'es' if c.times_seen != 1 else ''}"
        if c.fit >= need:
            words = [w for w in kind if shared(meaning(w), meaning(f"{c.name} {c.says}"))]
            chosen = Chosen(
                candidate=c.id,
                kind="rival",
                why=f"{seen}; its own text speaks of {', '.join(words[:4])}.",
                moment="",
            )
        elif c.moment and c.ratings >= leader and c.fit:
            chosen = Chosen(
                candidate=c.id,
                kind="leader",
                why=f"{seen}; {c.rating} of 5 from {c.ratings:,} ratings.",
                moment="",
            )
        elif c.moment:
            chosen = Chosen(
                candidate=c.id,
                kind="neighbour",
                why=f"{seen}; its own text fits our moment '{c.moment}'.",
                moment=c.moment,
            )
        elif c.liked:
            chosen = Chosen(
                candidate=c.id, kind="leader", why="The user likes this app.", moment=""
            )
        else:
            continue
        out.append(chosen)
    out = _mixed(out, inp.most)
    return CastOut(apps=out, no_rival=not any(x.kind == "rival" for x in out))


def _mixed(chosen: list[Chosen], most: int) -> list[Chosen]:
    """Keep a place for one leader and one neighbour when rivals alone would fill the cast."""
    kept = chosen[:most]
    for kind in ("leader", "neighbour"):
        spare = next((c for c in chosen[most:] if c.kind == kind), None)
        rivals = [c for c in kept if c.kind == "rival"]
        if spare and len(rivals) > 2 and not any(c.kind == kind for c in kept):
            kept[kept.index(rivals[-1])] = spare
    return kept


def validate(inp: CastIn, out: CastOut) -> list[str]:
    known = {c.id for c in inp.candidates}
    if inp.candidates and not any(a.candidate in known for a in out.apps):
        return ["no chosen app is one of the candidates"]
    return []


WORDS: ResearchCallSpec[CastWordsIn, CastWordsOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.cast_words",
        version=1,
        input_model=CastWordsIn,
        output_model=CastWordsOut,
        system_template="cast_words.system.jinja",
        user_template="cast_words.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="low",
        max_output_tokens=2000,
        mock_handler="mde_research_agent.calls.book.cast:handle_words",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.cast_words",
    ),
    timeout_s=60.0,
    fallback=no_words,
)
SPEC: ResearchCallSpec[CastIn, CastOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.cast",
        version=1,
        input_model=CastIn,
        output_model=CastOut,
        system_template="cast.system.jinja",
        user_template="cast.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=4000,
        mock_handler="mde_research_agent.calls.book.cast:plain_choice",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.cast",
    ),
    timeout_s=90.0,
    fallback=plain_choice,
    validators=(validate,),
)
SPECS = [WORDS, SPEC]
