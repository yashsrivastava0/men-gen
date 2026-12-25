"""The answer without a model: the drafts as they are in the first language. Nothing is translated, so the other languages
stay empty and the check says so."""

from __future__ import annotations

import json

from mde_spec_agent.lanes.book.words.schema import WordRow, WordsIn, WordsOut


def handle(given: WordsIn) -> WordsOut:
    out = WordsOut()
    for line in given.texts.splitlines():
        if not line.startswith("{") or not given.codes:
            continue
        row = json.loads(line)
        out.words.append(WordRow(key=row["key"], language=given.codes[0], text=row["text"]))
    return out
