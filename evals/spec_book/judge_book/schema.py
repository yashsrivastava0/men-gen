"""What the one judge of a book is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

CRITERIA = ("complete", "true_to_the_package", "deep", "leaves_freedom", "not_ordinary", "useful_to_the_developer")  # fmt: skip


class JudgeIn(BookIn):
    package: str = ""  # lines of the package behind the sample
    sample: str = ""  # records of the book, chosen by code
    left_out: str = ""
    numbers: list[str] = []  # for code only: the numbers in the sample


class Verdict(BookOut):
    criterion: Literal[
        "complete",
        "true_to_the_package",
        "deep",
        "leaves_freedom",
        "not_ordinary",
        "useful_to_the_developer",
    ]
    score: float = Field(description="0 to 1")
    passed: bool
    reason: str = Field(description="what is good or missing, naming records")
    records: list[str] = Field(default=[], description="numbers of the records meant")


class JudgeOut(BookOut):
    verdicts: list[Verdict] = []
