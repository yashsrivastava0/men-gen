"""What spec.book.pretend_data is given and what it answers: records for a few things, as JSON text in each row."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class PretendDataIn(BookIn):
    things: str = ""  # the things with their fields, states and moves
    content: str = ""  # real words found by the research
    app: str = ""  # what the app is and where it is used
    first_language: str = ""
    refused: str = ""
    questions: str = ""
    shapes: list[str] = []  # each thing as JSON, for code only
    others: list[str] = []  # names of the other things of the app, for code only


class RowOut(BookOut):
    thing: str
    set: Literal["typical", "full", "broken"]
    values: str = Field(
        description='one JSON object of this record, with "id" as <thing in snake case>-<number> and field names as keys'
    )


class RecipeOut(BookOut):
    thing: str
    more: str = Field(description="how to make more of it, one or two sentences")
    empty: str = Field(description="what an empty app shows of it")


class PretendDataOut(BookOut):
    rows: list[RowOut] = []
    recipes: list[RecipeOut] = []
