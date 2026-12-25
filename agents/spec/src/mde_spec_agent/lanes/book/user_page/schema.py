"""What spec.book.user_page is given and what it answers: what the user reads before the second yes."""

from __future__ import annotations

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class UserPageIn(BookIn):
    app: str = ""
    language: str = ""  # "Georgian (ka)"
    screens: str = ""
    features: str = ""
    decisions: str = ""  # one JSON object per line: id, question, decision, was
    looks: str = ""  # one JSON object per line: number, name, idea
    offers: str = ""  # finds of the research: one JSON object per line: id, title, why, about
    made_before: str = ""  # offers that exist already
    refused: str = ""
    research: str = ""  # "none" when there was no research book
    research_gaps: str = ""  # what the research book could not answer, one line each
    questions: str = ""  # what a check found in an earlier answer
    offers_max: int = 0
    known_screens: list[str] = []  # for code only
    decision_ids: list[str] = []
    look_numbers: list[int] = []


class DiffRow(BookOut):
    decision: str = Field(description="DEC number")
    text: str = Field(description="what differs from what was approved, and why, in plain words")


class LookRow(BookOut):
    look: int
    sentence: str = Field(description="one sentence a person who is no designer understands")


class OfferRow(BookOut):
    title: str
    what: str = Field(description="what it does")
    why: str = Field(description="why it is worth it")
    changes: str = Field(description="what it changes: more screens, one more step, more work")
    about: list[str] = Field(description="SCR numbers where it would fit; at least one")
    from_lines: list[str] = []
    origin: str = Field(default="", description="found when it rests on a research number")
    reason: str = ""


class UserPageOut(BookOut):
    in_short: str = ""
    will_be_built: list[str] = []
    differs: list[DiffRow] = Field(default=[], description="what this person would mind most comes first")  # fmt: skip
    looks: list[LookRow] = []
    offers: list[OfferRow] = []
    research_note: str = Field(
        default="", description="one line: that there was no research, or what it could not answer"
    )
