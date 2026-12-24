"""The questions a sheet must answer, by kind of screen and for every button (``data/book-questions.yaml``)."""

from __future__ import annotations

from .base import Rec


class Question(Rec):
    key: str
    ask: str
    kinds: list[str] = []  # [] = asked everywhere


def screen_questions(kind: str) -> list[Question]:
    return []


def button_questions() -> list[Question]:
    return []
