"""The numbers and words of ``data/look-tables.yaml``."""

from __future__ import annotations

import re
from collections.abc import Iterable
from functools import cache
from pathlib import Path

import yaml
from pydantic import Field

from .base import Rec

PATH = Path(__file__).parents[1] / "data" / "look-tables.yaml"


class Aims(Rec):
    text: float
    quiet_text: float
    on_fill: float
    controls: float


class Tone(Rec):
    lightness: float
    strength: float


class LineTone(Rec):
    contrast: float


class MeaningTone(Rec):
    ground: float
    letters: float
    strength: float


class ColourTable(Rec):
    aims: Aims
    aims_dark: Aims
    dark_ground: Tone
    dark_fill: Tone
    dark_card_step: float
    muddy_hues: tuple[float, float, float]
    dark_text: Tone
    dark_quiet_strength: float
    light_card_step: float
    line: LineTone
    meaning_hues: dict[str, float]
    meaning_pull: float
    meaning_light: MeaningTone
    meaning_dark: MeaningTone
    disabled_step: float
    disabled_tint: float
    used_for: dict[str, str]


class ColourShare(Rec):
    share: float
    far: float


class DistanceTable(Rec):
    colours: float
    typefaces: float
    shapes: float
    idea: float
    structure: float
    colour_roles: dict[str, ColourShare]
    typeface_roles: dict[str, float]
    same_kind: float
    corners_far: float


class LookTables(Rec):
    version: int
    colours: ColourTable
    distance: DistanceTable
    memory_keeps: int
    empty_look_words: list[str]
    same_words: list[list[str]] = Field(default_factory=list)
    unimportant_words: list[str]
    fold_words: tuple[str, ...]
    nothing_words: tuple[str, ...]


@cache
def tables() -> LookTables:
    return LookTables.model_validate(yaml.safe_load(PATH.read_text(encoding="utf-8")))


# ----------------------------------------------------------------------------------------------------------------- words
@cache
def _same() -> dict[str, str]:
    return {word: row[0] for row in tables().same_words for word in row}


def meaning(text: str) -> frozenset[str]:
    """The words of a phrase that carry its meaning, synonyms made one, plural and case taken off."""
    out: set[str] = set()
    small = set(tables().unimportant_words)
    for word in re.findall(r"\w+", text.casefold()):
        if word in small:
            continue
        plain = (
            word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word
        )
        out.add(_same().get(word) or _same().get(plain) or plain)
    return frozenset(out)


def folds(text: str) -> bool:
    """Whether a layout has something folded at first. "Nothing is folded" and "never closed" fold nothing."""
    words = re.findall(r"\w+", text.casefold())
    return any(
        w in tables().fold_words and not set(words[max(0, n - 3) : n]) & set(tables().nothing_words)
        for n, w in enumerate(words)
    )


def overlap(a: Iterable[str], b: Iterable[str]) -> float:
    """How much of the shorter one stands in the longer one, 0 to 1."""
    x, y = set(a), set(b)
    if not x or not y:
        return 1.0 if x == y else 0.0
    return len(x & y) / min(len(x), len(y))


def empty_words_in(text: str, spoken: str = "") -> list[str]:
    """Words that say nothing about a look. A word the person used themselves (``spoken``) is theirs."""
    said = set(re.findall(r"[\w-]+", spoken.casefold()))
    found = re.findall(r"[\w-]+", text.casefold())
    return [w for w in dict.fromkeys(found) if w in _empty() and w not in said]


@cache
def _empty() -> frozenset[str]:
    return frozenset(tables().empty_look_words)
