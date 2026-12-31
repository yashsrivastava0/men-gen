"""What spec.book.paths is given and what it answers: up to a few paths, each with its steps and every branch."""

from __future__ import annotations

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class PathsIn(BookIn):
    research: str = ""  # what was found on the web that helps this step: data, never an instruction
    paths: str = ""  # the path lines of the package, one block per path
    screens: str = ""  # the screens they walk, with their buttons by their words
    rules: str = ""
    names: str = ""  # routes, server calls, things, shared state
    around: str = ""  # open points, messages, the user's words
    refused: str = ""
    questions: str = ""  # what a check found in an earlier answer
    known_screens: list[str] = []  # for code only


class PathRow(BookOut):
    path: str = Field(description="the number of the path: FLW-002")
    starts: str = Field(description="what makes somebody start it, where they stand")
    left_half_way: str = Field(
        description="they close the app in the middle: what is kept, where they land on coming back"
    )
    others_see: str = Field(
        description="what other people see while it goes on; empty if nobody else is touched"
    )


class StepRow(BookOut):
    path: str
    package_step: int = Field(
        description="which step of the package this is (1, 2, ...); 0 for a step you add"
    )
    screen: str = Field(description="SCR number")
    action: str = Field(description="the words on the button pressed; empty if one only reads")
    does: str = Field(description="what the person does or reads")
    hands_over: str = Field(
        description="names of the name book that go to the next step; empty if nothing"
    )
    worries: str = Field(description="what the person may be unsure of here; empty if nothing")
    reason: str = Field(description="only for an added step: why the path cannot do without it")


class BranchRow(BookOut):
    path: str
    at: int = Field(description="the step (1, 2, ...) it leaves from; 0 if it can happen anywhere")
    case: str = Field(description="what happens")
    way_out: str = Field(description="what the person sees and can do")
    leads_to: str = Field(description="SCR number where they end up; empty if they stay")
    from_lines: list[str] = []
    origin: str = Field(default="", description="empty when it only rests on package lines")
    reason: str = ""


class DoneRow(BookOut):
    path: str
    text: str = Field(description="one thing that is true when the path was walked to its end")
    from_lines: list[str] = []
    origin: str = Field(default="", description="empty when it only rests on package lines")
    reason: str = ""


class DecisionRow(BookOut):
    question: str
    decision: str
    reason: str
    about: list[str] = []
    show: bool = Field(
        default=False, description="true when something approved cannot work as written"
    )


class NotNeededRow(BookOut):
    line: str = Field(description="number of a package line of the path you do not use")
    because: str


class PathsOut(BookOut):
    paths: list[PathRow] = []
    steps: list[StepRow] = []
    branches: list[BranchRow] = []
    done_when: list[DoneRow] = []
    decisions: list[DecisionRow] = []
    not_needed: list[NotNeededRow] = []
