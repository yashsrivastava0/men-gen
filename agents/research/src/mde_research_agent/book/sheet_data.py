"""The numbers, word lists and texts of the writing half, from ``data/book/writing.yaml``."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated

import yaml
from pydantic import BaseModel, BeforeValidator, ConfigDict

FILE = Path(__file__).resolve().parent.parent / "data" / "book" / "writing.yaml"

Words = Annotated[frozenset[str], BeforeValidator(lambda text: str(text).split())]
"""A word list is written as plain words with spaces between them: no commas, and no ``no`` that YAML reads as false."""


class Writing(BaseModel):
    """The file, checked once: a missing or misspelled entry fails at the start and not in the middle of a run."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    request_chars: int
    sheet_chars: int
    quote_chars: int
    layouts_per_screen: int
    short_layouts: int
    layouts_for_look: int
    neighbour_finds: int
    review_chars: int
    group: dict[str, int]
    builder_chars: int
    together_chars: int
    together_calls: int
    mend_chars: int
    contradictions: int
    least_of_draft: float
    least_layouts: int
    most_layouts: int
    least_directions: int
    most_directions: int
    summary_lines: int
    repeated_share: float
    repeated_words: int
    zone_slip: int
    short_words: int
    least_exact_words: int
    texts: dict[str, str]
    state_names: dict[str, str]
    state_words: dict[str, list[str]]
    free_word_number: int
    units: Words
    people_words: Words
    negations: Words
    name_leads: Words
    name_verbs: Words
    ordinary: Words
    common: Words
    licence: str
    typefaces: dict[str, list[str]]


@lru_cache(maxsize=1)
def writing() -> Writing:
    return Writing.model_validate(yaml.safe_load(FILE.read_text(encoding="utf-8")))


def say(which: str, /, **values: object) -> str:
    """One of the texts code writes into a book, filled in."""
    return writing().texts[which].format(**values)
