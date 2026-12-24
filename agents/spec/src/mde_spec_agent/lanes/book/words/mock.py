"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.words.schema import WordsIn, WordsOut


def handle(given: WordsIn) -> WordsOut:
    return WordsOut()
