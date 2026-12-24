"""What spec.book.words is given and what it answers: every text in every language, in one voice."""

from __future__ import annotations

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class WordsIn(BookIn):
    texts: str = ""  # one JSON object per line: key, kind, where, text
    about: str = ""  # what the app is, for whom, its character and the user's words
    people: str = ""
    first_language: str = ""  # "Georgian (ka, left to right)"
    other_languages: str = ""
    refused: str = ""
    questions: str = ""
    keys: list[str] = []  # for code only
    codes: list[str] = []  # language codes, first first


class WordRow(BookOut):
    key: str = Field(description="exactly the key given")
    language: str = Field(description="language code as given")
    text: str


class WordsOut(BookOut):
    words: list[WordRow] = []
