"""The questions a sheet must answer, by kind of screen, for every value and for every button
(``data/book-questions.yaml``)."""

from __future__ import annotations

from functools import cache
from pathlib import Path
from typing import Literal

import yaml
from pydantic import Field

from .base import Rec
from .screens import Action
from .works import Operation

PATH = Path(__file__).parents[1] / "data" / "book-questions.yaml"


class Question(Rec):
    key: str
    ask: str
    kinds: list[str] = Field(default_factory=list)  # [] = asked everywhere
    fields: list[str] = Field(default_factory=list)  # where a button or a value holds the answer
    of: Literal["always", "call", "change"] = "always"  # of which buttons it is asked
    covers: list[str] = Field(default_factory=list)


class _File(Rec):
    version: int
    screen: list[Question]
    value: list[Question]
    button: list[Question]
    kinds: dict[str, list[Question]]


@cache
def _file() -> _File:
    raw = yaml.safe_load(PATH.read_text(encoding="utf-8"))
    for q in raw["value"]:
        q["fields"] = [q.pop("field")]
    for kind, rows in raw["kinds"].items():
        for q in rows:
            q["kinds"] = [kind]
    return _File.model_validate(raw)


def kinds() -> list[str]:
    return list(_file().kinds)


def screen_questions(kind: str) -> list[Question]:
    """What a screen of this kind answers: the questions of every screen, then those of its kind."""
    return [*_file().screen, *_file().kinds.get(kind, [])]


def value_questions() -> list[Question]:
    """What every value answers that is not a fixed text."""
    return list(_file().value)


def button_questions(call: Literal["none", "reads", "changes"] = "changes") -> list[Question]:
    """What a button answers. One that calls no server, or only reads there, needs fewer answers."""
    asked = {"none": ("always",), "reads": ("always", "call"), "changes": ("always", "call", "change")}  # fmt: skip
    return [q for q in _file().button if q.of in asked[call]]


def questions_of(action: Action, operation: Operation | None) -> list[Question]:
    """The questions of this one button. One whose call takes no value has nothing to send."""
    if not action.operation:
        return button_questions("none")
    if operation is None:  # not in the book: ask everything
        return button_questions()
    asked = button_questions("reads" if operation.method == "GET" else "changes")
    takes = bool(operation.ins)
    return [q for q in asked if takes or q.key not in ("sends", "never")]


def answers(record: object, q: Question) -> bool:
    """Does the button or the value answer this question in one of its fields?"""
    return any(bool(getattr(record, name)) for name in q.fields)
