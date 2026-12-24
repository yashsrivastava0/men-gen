"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.character.schema import CharacterIn, CharacterOut


def handle(given: CharacterIn) -> CharacterOut:
    return CharacterOut()
