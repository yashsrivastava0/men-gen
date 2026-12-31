"""``rsch.book.features`` (route ``standard``): which feature names of the apps mean the same thing, and which records of our
package they are. The model only sorts numbers into groups; code counts in how many apps a feature was seen and says what
our package makes of it (``book/must_haves.py``)."""

from __future__ import annotations

from typing import Any

from pydantic import Field, model_validator

from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.asking import W, block, make_spec
from mde_research_agent.core.text import jaccard, stem_set

CALL_ID = "rsch.book.features"


class NameIn(W):
    n: int
    app: str
    name: str
    says: str = ""  # what its first find says; a name of three words can be read in two ways


def _row(x: NameIn) -> str:
    return f"{x.n}. {x.name} ({x.app}){f': {x.says}' if x.says else ''}"


class FeaturesIn(W):
    names: list[NameIn]
    ours: list[str] = Field(default_factory=list)  # "F01 Name: in short"
    outside: list[str] = Field(default_factory=list)  # "N01 later: ..." what the package leaves out
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build(self) -> FeaturesIn:
        self.text = [
            *block("FEATURES OF THE APPS", [_row(x) for x in self.names]),
            *block("OUR PACKAGE", self.ours),
            *block("NOT IN OUR PACKAGE", self.outside),
        ]
        return self


class GroupOut(W):
    name: str
    members: list[int]
    ours: list[str]


class FeaturesOut(W):
    groups: list[GroupOut]


def group_by_words(inp: FeaturesIn) -> FeaturesOut:
    """Without a model: names with mostly the same words are one feature; ours is the record that shares most words."""
    ours = {line.split(" ", 1)[0]: stem_set(line) for line in (*inp.ours, *inp.outside)}
    groups: list[tuple[GroupOut, frozenset[str]]] = []
    for x in inp.names:
        words = stem_set(x.name)
        home = next((g for g, w in groups if w == words or jaccard(w, words) >= 0.5), None)
        if home is not None:
            home.members.append(x.n)
            continue
        fits = {n: len(words & w) / max(1, len(words)) for n, w in ours.items()}
        best = max(fits, key=lambda n: fits[n], default="")
        match = [best] if best and fits[best] >= 0.6 else []
        groups.append((GroupOut(name=x.name, members=[x.n], ours=match), words))
    return FeaturesOut(groups=[g for g, _ in groups])


def check_groups(inp: FeaturesIn, out: FeaturesOut) -> list[str]:
    known = {x.n for x in inp.names}
    seen: set[int] = set()
    twice: list[int] = []
    for g in out.groups:
        for n in g.members:
            if n in seen:
                twice.append(n)
            seen.add(n)
    problems = [f"these numbers do not exist: {sorted(seen - known)}"] if seen - known else []
    if twice:
        problems.append(f"these numbers stand in two groups: {sorted(set(twice))}")
    if len(known - seen) > len(known) // 4:
        problems.append(f"these numbers stand in no group: {sorted(known - seen)}")
    return problems


SPEC = make_spec(
    CALL_ID,
    version=1,
    template="features",
    takes=FeaturesIn,
    gives=FeaturesOut,
    route="standard",
    effort="high",
    tokens=24000,
    timeout_s=1200,
    handler="features:group_by_words",
    fallback=group_by_words,
    validators=(check_groups,),
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
