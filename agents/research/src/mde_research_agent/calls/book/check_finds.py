"""Is a find about this kind of app, and does it answer its question?

Code has already checked that the quote is on the page and holds every number. This second look is about sense: a true
sentence about another kind of business, or one that says nothing about the question, is noise in the book. It also keeps
the list of our numbers honest: a find stays only with the numbers it really helps. Fallback: no opinion, the find stays
with a remark in the trace (its quote is proved).
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from mde_contracts.gateway import CallSpec
from mde_research_agent.book.data_files import meaning, shared
from mde_research_agent.calls.base import ResearchCallSpec

TEMPLATES = Path(__file__).parent / "templates"
Verdict = Literal[
    "keep",
    "wrong_kind_of_app",
    "helps_nothing",
    "known_already",
    "contradicts_page",
    "left_out_topic",
    "refused",
]


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class FindToCheck(W):
    n: int
    fact: str
    quote: str
    page: str  # title and kind of the page
    app: str = ""  # the app that speaks, when it is one of the cast
    question: str = ""
    helps: list[str]  # our numbers it is said to help


class CheckFindsIn(W):
    app: str
    kind_words: list[str] = Field(default_factory=list)
    apps: list[str] = Field(default_factory=list)  # "Name (rival): why it was chosen"
    refused: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    numbers: list[str]  # "F02 Borrow a tool"
    finds: list[FindToCheck]
    text: str = ""  # the finds as one block: words of web pages, untrusted


class Judged(W):
    n: int = Field(description="The number of the find.")
    helps: list[str] = Field(
        description="First: those of our numbers the find helps, looked for in the whole list, not only among those it came "
        "with; empty when there is none."
    )
    verdict: Verdict
    shorter: str = Field(
        default="",
        description="Only for a kept note that adds something its quote does not say: the fact without that addition.",
    )


class CheckFindsOut(W):
    finds: list[Judged]


def block(finds: list[FindToCheck]) -> str:
    lines: list[str] = []
    for f in finds:
        lines += [
            f"[{f.n}] fact: {f.fact}",
            f"    quote: {f.quote}",
            f"    page: {f.page}" + (f"; app: {f.app}" if f.app else ""),
            f"    asked: {f.question}; said to help: {', '.join(f.helps)}",
        ]
    return "\n".join(lines)


def no_opinion(inp: CheckFindsIn) -> CheckFindsOut:
    return CheckFindsOut(finds=[Judged(n=f.n, verdict="keep", helps=f.helps) for f in inp.finds])


def handle(inp: CheckFindsIn) -> CheckFindsOut:
    """Plain rule: an app of the cast is trusted; any other page must share a word with this kind of app."""
    kind = meaning(" ".join([*inp.kind_words, inp.app]))
    names = {line.split(" ", 1)[0]: meaning(line) for line in inp.numbers}
    out = []
    for f in inp.finds:
        words = meaning(f"{f.fact} {f.quote}")
        official = "docs" in f.page
        if not f.app and not official and not shared(words, kind):
            out.append(Judged(n=f.n, verdict="wrong_kind_of_app", helps=[]))
            continue
        fits = [h for h in f.helps if h in names and (shared(words, names[h]) or len(f.helps) == 1)]
        out.append(Judged(n=f.n, verdict="keep", helps=fits or f.helps))
    return CheckFindsOut(finds=out)


def validate(inp: CheckFindsIn, out: CheckFindsOut) -> list[str]:
    missing = {f.n for f in inp.finds} - {j.n for j in out.finds}
    return [f"no verdict for the finds {sorted(missing)}"] if missing else []


SPEC: ResearchCallSpec[CheckFindsIn, CheckFindsOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.check_finds",
        version=2,
        input_model=CheckFindsIn,
        output_model=CheckFindsOut,
        system_template="check_finds.system.jinja",
        user_template="check_finds.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="low",
        max_output_tokens=4000,
        mock_handler="mde_research_agent.calls.book.check_finds:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.check_finds",
    ),
    timeout_s=90.0,
    fallback=no_opinion,
    validators=(validate,),
)
SPECS = [SPEC]
