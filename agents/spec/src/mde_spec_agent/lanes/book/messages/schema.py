"""What spec.book.messages is given and what it answers: every message of the package completed, and every ability of the
phone the app needs with the moment its permission is asked."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class MessagesIn(BookIn):
    messages: str = ""  # the messages of the package, one per line
    app: str = ""  # what the app is, its services, how it works without internet
    screens: str = ""  # screens with what one does there
    people: str = ""
    names: str = ""  # routes with their params, things and states
    abilities: str = ""  # the capability sheet
    hints: str = ""  # build hints of the research
    refused: str = ""
    questions: str = ""
    known_screens: list[str] = []  # for code only
    known_people: list[str] = []


class MessageRow(BookOut):
    id: str = Field(description="MSG number as given")
    to: list[str] = Field(default=[], description="ROL numbers who receive it")
    to_whom: str = Field(description="which of them, in words")
    channel: Literal["push", "text_message", "email", "inside_app"]
    when: str = Field(
        default="",
        description="exactly when it is sent: the change that sends it, or the time, like: the day before at 18:00. Keep "
        "what the package says; where it names no time, take the usual one",
    )
    text: str = Field(
        description="exact text in the first language of the app; placeholders {name}"
    )
    opens: str = Field(description="SCR number that opens when it is touched; empty if none")
    with_values: list[str] = Field(
        default=[], description="values the screen needs: param=Thing.field, from the name book"
    )
    switch: str = Field(
        description="the name of the switch that turns it off; empty if it cannot be"
    )
    if_refused: str = Field(
        description="what stands in for it when the person did not allow messages"
    )


class PhoneRow(BookOut):
    ability: str = Field(description="the id of the capability sheet, or your own short name")
    asked_when: str = Field(
        description="the moment the permission is asked, in the middle of doing something; empty if none is needed"
    )
    asks_with: str = Field(
        description="the words of the question, in the app's first language; empty if none"
    )
    if_refused: str = Field(description="what one can still do; empty if no permission")
    iphone: str = Field(description="what differs on iPhone; empty if nothing")
    android: str = Field(description="what differs on Android; empty if nothing")
    expo_part: str = Field(
        description="name of the Expo module or library; no version; empty if none"
    )
    screens: list[str] = []
    from_lines: list[str] = []
    origin: str = Field(default="", description="empty when it only rests on package lines")
    reason: str = ""


class CannotRow(BookOut):
    wanted: str = Field(description="what was approved and cannot be built with Expo")
    instead: str = Field(description="the nearest thing that works")
    reason: str = Field(description="why, with the source")
    about: list[str] = []


class MessagesOut(BookOut):
    messages: list[MessageRow] = []
    phone: list[PhoneRow] = []
    cannot: list[CannotRow] = []
