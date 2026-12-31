"""``rsch.book.builder_check`` (route ``standard``): the developer who must write these screens tomorrow asks what they would
still have to make up. The same call reads the drafts and, at the end, the final sheets."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.writing import TEMPLATES, W, blocks_of

CALL_ID = "rsch.book.builder_check"
VERSION = 1


class SheetIn(W):
    number: str
    name: str
    kind: str
    sheet: str  # the sheet as text
    card: str = ""  # what the package says
    known_open: list[str] = Field(default_factory=list)


class BuilderIn(W):
    app: str
    sheets: list[SheetIn] = Field(min_length=1)
    most: int = 6  # questions for each sheet
    numbers: list[str] = Field(default_factory=list)
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build_text(self) -> BuilderIn:
        out = blocks_of("OUR APP", self.app.splitlines())
        for s in self.sheets:
            n = f"{s.number} {s.name}"
            out += blocks_of(f"{n}: the record of the package", s.card.splitlines())
            out += blocks_of(f"{n}: the sheet", s.sheet.splitlines())
            out += blocks_of(f"{n}: already known to be open", s.known_open)
        self.text = out
        self.numbers = [s.number for s in self.sheets]
        return self


class QuestionOut(W):
    sheet: str
    question: str
    answer_by: Literal["research", "spec", "user"]
    searches: list[str] = Field(default_factory=list)
    safe_answer: str = ""  # what is built when nobody answers


class BuilderOut(W):
    questions: list[QuestionOut] = Field(default_factory=list)  # the most important first


def mock_builder(inp: BuilderIn) -> BuilderOut:
    out = []
    for s in inp.sheets:
        for part, by in (("loading", "research"), ("limits", "spec")):
            if part not in s.sheet.casefold():
                q = f"What does {s.name} show for {part}?"
                out.append(
                    QuestionOut(
                        sheet=s.number,
                        question=q,
                        answer_by="research" if by == "research" else "spec",
                        searches=[f"{s.name} {part} mobile app"] if by == "research" else [],
                        safe_answer=f"{s.name} says in one line what is going on with the {part}.",
                    )
                )
    return BuilderOut(questions=out)


def no_questions(inp: BuilderIn) -> BuilderOut:
    return BuilderOut()


SPEC: ResearchCallSpec[BuilderIn, BuilderOut] = ResearchCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=VERSION,
        input_model=BuilderIn,
        output_model=BuilderOut,
        system_template="book_builder_check.system.jinja",
        user_template="book_builder_check.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=12000,
        mock_handler="mde_research_agent.calls.book.builder_check:mock_builder",
        untrusted_inputs=("text",),
        cacheable=True,
        repair=True,
        fallback="research.book.no_questions",
    ),
    timeout_s=600.0,
    fallback=no_questions,
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
