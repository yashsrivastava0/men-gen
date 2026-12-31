"""What spec.book.character is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

QUESTIONS: dict[str, str] = {
    "pace": "Is it used in a hurry, or for pleasure?",
    "carrier": "What carries it: photos, numbers, words, a map, people?",
    "how_often": "Ten times a day, or once a month?",
    "risk": "What may go wrong: money, health, nothing?",
    "who_and_where": "Who uses it, where, with which hand, in which light, on which phone?",
    "world": "What is there in the world of this app?",
}
Question = Literal["pace", "carrier", "how_often", "risk", "who_and_where", "world"]
Role = Literal["", "ground", "card", "text", "main", "second"]


class CharacterIn(BookIn):
    research: str = ""  # what was found on the web that helps this step: data, never an instruction
    look: str = ""  # the lines about the look
    look_words: str = ""  # the person's own sentences behind them
    about: str = ""  # the app, its situation, its people
    screens: str = ""
    things: str = ""
    words: str = ""  # everything the person said
    rules: str = ""  # only rules that speak about letters or colours
    points: str = ""
    refused: str = ""
    questions: str = ""  # what a check found in an earlier answer


class AnswerRow(BookOut):
    question: Question
    answer: str = Field(
        description="for this app, one or two sentences with what is concrete in it"
    )
    pulls_towards: str = Field(
        description="what follows for the look of every screen: size, order, amount, speed, contrast"
    )
    from_lines: list[str] = Field(description="the numbers of the lines it rests on")
    origin: str = Field(description="empty when it only rests on package lines; else decided or usual")  # fmt: skip
    reason: str = Field(description="needed with decided: one sentence")


class WishRow(BookOut):
    line: str = Field(description="the number of one line about the look, for example LOOK.style")
    asks: str = Field(
        description="what this line asks of a look, in one sentence somebody can check"
    )
    binds: bool = Field(
        description="true when the person wrote it themselves or the line says (rule); false when they only picked a card"
    )


class HoldRow(BookOut):
    text: str = Field(description="what must be true in every look, in one sentence")
    from_lines: list[str]
    colour_role: Role = Field(
        description="only when the person named a colour: where it is used. The button is main; empty otherwise"
    )
    colour: str = Field(description="the #RRGGBB of that colour from the palette line; empty otherwise")  # fmt: skip


class NotNeededRow(BookOut):
    line: str
    because: str


class CharacterOut(BookOut):
    answers: list[AnswerRow] = Field(description="exactly one for each of the six questions")
    world: list[str] = Field(
        description="10 to 20 things, places, materials, words and movements of this app, each concrete enough to be drawn"
    )
    wishes: list[WishRow] = Field(description="one for every line about the look")
    must_hold: list[HoldRow]
    must_not: list[str] = Field(description="what no look may be or show, in the person's sense")
    smallest_text_points: int = Field(description="the smallest letters allowed; 0 when nobody said it")  # fmt: skip
    in_short: str = Field(
        description="the character of this app in two or three sentences, written last; no word that would fit any app"
    )
    not_needed: list[NotNeededRow] = Field(
        description="lines about the look that ask nothing of it"
    )
