"""What would the builder of this sheet still have to make up?

The model plays the developer who builds from the sheet. It sees the sheet, the package's own words and what the neighbour
sheets say, and asks only what none of them answers. Without a model nothing is asked: a question made up by code would only
cost a search.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.wire import SHEET, R
from mde_research_agent.domain.book import FindKind


class BuildSheet(R):
    id: str
    name: str
    kind: str
    main: bool = False
    says: str = ""  # the package's words
    sheet: str = ""  # the draft, line by line
    empty: list[str] = Field(default_factory=list)  # parts that say nothing
    near: list[str] = Field(default_factory=list)  # what the neighbour sheets say, one line each
    asked: list[str] = Field(default_factory=list)  # asked in an earlier round


class BuilderIn(R):
    about: str
    most: int  # questions for one sheet
    sheets: list[BuildSheet]
    together: bool = False  # finished sheets that are used together: name only what does not fit
    text: str = ""

    @model_validator(mode="after")
    def _build_text(self) -> BuilderIn:
        out = ["OUR APP", self.about]
        for s in self.sheets:
            out += ["", f"===== SHEET {s.id} | {s.name} | {'MAIN' if s.main else 'ordinary'} ====="]
            out += ["What our package says about it:", s.says, "", "The sheet:", s.sheet]
            if s.empty:
                out += ["", f"Parts with nothing in them: {', '.join(s.empty)}"]
            if s.near:
                out += ["", "Its neighbours:", *(f"- {n}" for n in s.near)]
            if s.asked:
                out += ["", "Asked before, do not ask again:", *(f"- {q}" for q in s.asked)]
        self.text = "\n".join(out)
        return self


class BuilderRec(R):
    sheet: str = Field(description=SHEET)
    question: str = Field(description="One question about one thing, that can be answered.")
    who: Literal["research", "spec", "user"] = Field(
        description="research: a help page or a review of an app can answer it. spec: we decide it when the app is "
        "written down in detail. user: only the person who orders the app can say it."
    )
    wants: FindKind = Field(description="What kind of answer would help.")


class BuilderOut(R):
    questions: list[BuilderRec] = Field(default_factory=list)


def nothing(inp: BuilderIn) -> BuilderOut:
    return BuilderOut()


HOLES: dict[str, tuple[str, FindKind]] = {
    "limits": ("Which limit or figure do apps set for “{name}”?", "rule"),
    "goes_wrong": ("What do people complain about with “{name}”?", "problem"),
    "what_ifs": ("What happens when “{name}” breaks off in the middle?", "state"),
    "gives_up": ("Where do people give up on “{name}”?", "problem"),
    "filter_sort": ("In which order do apps list the entries of “{name}”?", "rule"),
    "app_ways": ("How do other apps lead through “{name}”, step by step?", "steps"),
    "figures": ("What are usual figures for “{name}”?", "rule"),
    "problems": ("Which known problems does “{name}” have?", "build"),
}


def handle(inp: BuilderIn) -> BuilderOut:
    """Offline: ask for the first empty parts, and one thing only the user can say."""
    out = BuilderOut()
    for s in inp.sheets if not inp.together else ():
        made = [
            BuilderRec(
                sheet=s.id,
                question=HOLES[p][0].format(name=s.name),
                who="research",
                wants=HOLES[p][1],
            )
            for p in s.empty
            if p in HOLES
        ][:2]
        if s.main:
            made.append(
                BuilderRec(
                    sheet=s.id,
                    question=f"Who may see “{s.name}”, and who may not?",
                    who="user",
                    wants="rule",
                )
            )
        out.questions += [q for q in made if q.question not in s.asked][: inp.most]
    return out


SPEC: ResearchCallSpec[BuilderIn, BuilderOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.builder_check",
        version=1,
        input_model=BuilderIn,
        output_model=BuilderOut,
        system_template="builder_check.system.jinja",
        user_template="builder_check.user.jinja",
        template_root=Path(__file__).parent / "templates",
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=8_000,
        mock_handler="mde_research_agent.calls.book.builder_check:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.builder_check",
    ),
    timeout_s=150.0,
    fallback=nothing,
)
SPECS = [SPEC]
