"""What spec.book.look_ideas is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

Nearness = Literal["inside", "read_differently", "bolder"]


class LookIdeasIn(BookIn):
    start: Literal["world", "moment"] = "world"  # where the ideas begin
    want: int = 3
    rule: bool = False  # the person's choice is a rule: nothing may leave it
    left_open: bool = False  # the person chose nothing
    character: str = ""
    screens: str = (
        ""  # the most important screen with what stands on it, and the other main ones by name
    )
    chosen: str = ""  # the lines about the look as the person knows them
    research: str = ""
    rejected: str = ""  # ideas of an earlier round and why they went back
    kept: str = ""  # ideas of an earlier round that stay
    others_have: str = ""  # ideas that apps about the same things were given before


class IdeaRow(BookOut):
    grows_from: str = Field(description="the one thing, place, movement or moment of this app it grows from")  # fmt: skip
    name: str = Field(description="two to four words, as one would call it in a conversation")
    idea: str = Field(description="the look in one sentence: a picture somebody can see before their eyes")  # fmt: skip
    shows_in: str = Field(
        description="what one sees first on the most important screen on an ordinary day, with its real content: what is large, where it stands, what is left out; five to eight sentences, no list of every state"
    )
    elsewhere: str = Field(
        description="how the same idea goes on, on two other screens from the list; two or three sentences"
    )
    colours: str = Field(
        description="ground, main and second colour in words, and how much of each; what the person named stays"
    )
    letters: str = Field(description="what kind of letters and why these; no name of a typeface")
    nearness: Nearness = Field(
        description="to what the person chose: inside it, the same wish read differently, or bolder than it. Always inside when it is a rule or when nothing was chosen"
    )


class LookIdeasOut(BookOut):
    special: list[str] = Field(
        description="written first: 4 to 8 things that are true of this app and of no other, short"
    )
    ideas: list[IdeaRow]
