"""Put single lines of finished sheets right, and touch nothing else.

The model gets the sheets line by line with what is wrong on them, and answers only with changes: at which line, which words
go, which words come. Code makes the changes (``book/mend.py``). Without a model nothing is changed; what is wrong is then
taken out by the final checks, or stays on the sheet as an open point.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.wire import FindRow, R


class MendSheet(R):
    id: str
    name: str
    kind: str
    says: str = ""  # the package's words
    sheet: str = ""  # the finished sheet, line by line
    wrong: list[str] = Field(default_factory=list)
    finds: list[FindRow] = Field(default_factory=list)  # what the wrong lines rest on


class MendIn(R):
    about: str
    sheets: list[MendSheet]
    text: str = ""

    @model_validator(mode="after")
    def _build_text(self) -> MendIn:
        out = ["OUR APP", self.about]
        for s in self.sheets:
            out += ["", f"===== SHEET {s.id} | {s.name} ====="]
            out += ["What our package says about it:", s.says, "", "The sheet:", s.sheet]
            if s.finds:
                out += ["", "Finds its wrong lines rest on:"]
                out += [line for f in s.finds for line in f.lines()]
            out += ["", f"WRONG on {s.id}:", *(f"- {w}" for w in s.wrong)]
        self.text = "\n".join(out)
        return self


class ChangeRec(R):
    line: str = Field(
        description="The address at the start of the line, exactly, for example S03.states.2. For a new open question: "
        "the sheet and left_open, for example S03.left_open."
    )
    old: str = Field(
        description="The words of this line that go, copied exactly from it, as few as are clear. Empty: its whole text."
    )
    new: str = Field(
        description="The words that stand there instead. Empty: the old words only go away; with old empty too the whole "
        "line goes away."
    )
    rests_on: list[str] = Field(
        default_factory=list,
        description="Only when it changes: all numbers the line rests on now. Else empty.",
    )
    mark: Literal["", "found", "package", "usual", "advice"] = Field(
        default="", description="Only when it changes, else empty."
    )


class MendOut(R):
    changes: list[ChangeRec] = Field(default_factory=list)


def nothing(inp: MendIn) -> MendOut:
    return MendOut()


_QUOTED = re.compile("“([^”]+)”")


def handle(inp: MendIn) -> MendOut:
    """Offline: the first words a note quotes give way to the last ones; a line named by its address goes away."""
    out = MendOut()
    for s in inp.sheets:
        rows = [r for r in s.sheet.splitlines() if not r.startswith(" ")]
        for note in s.wrong:
            address = note.partition(": ")[0]
            if any(r.startswith(f"{address} ") for r in rows):
                out.changes.append(ChangeRec(line=address, old="", new=""))
                continue
            words = _QUOTED.findall(note)
            for r in rows if len(words) > 1 else ():
                if words[0] in r:
                    out.changes.append(
                        ChangeRec(line=r.split(" ", 1)[0], old=words[0], new=words[-1])
                    )
    return out


SPEC: ResearchCallSpec[MendIn, MendOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.mend",
        version=1,
        input_model=MendIn,
        output_model=MendOut,
        system_template="mend.system.jinja",
        user_template="mend.user.jinja",
        template_root=Path(__file__).parent / "templates",
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=12_000,
        mock_handler="mde_research_agent.calls.book.mend:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.mend",
    ),
    timeout_s=180.0,
    fallback=nothing,
)
SPECS = [SPEC]
