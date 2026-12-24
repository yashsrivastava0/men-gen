"""Languages by code and by their English name, with script and direction (``data/languages.yaml``)."""

from __future__ import annotations

import re
from functools import cache
from pathlib import Path
from typing import Literal

import yaml

from .base import Rec

PATH = Path(__file__).parents[1] / "data" / "languages.yaml"


class Language(Rec):
    name: str
    script: str  # ISO 15924: Latn, Arab, Geor
    direction: Literal["ltr", "rtl"] = "ltr"


@cache
def languages() -> dict[str, Language]:
    raw = yaml.safe_load(PATH.read_text(encoding="utf-8"))["languages"]
    return {code: Language.model_validate(x) for code, x in raw.items()}


def language(code: str) -> Language:
    """``pt-BR`` is Portuguese. An unknown code is shown as it is and read as Latin."""
    return languages().get(code.split("-")[0].lower()) or Language(name=code, script="Latn")


def named_in(text: str) -> list[str]:
    """The codes of the languages a sentence names, in its order: "Georgian first, English for guests" -> ka, en."""
    found: list[tuple[int, int, str]] = []
    for code, x in languages().items():
        for short in {x.name, x.name.split(" (")[0]}:
            for m in re.finditer(rf"(?<!\w){re.escape(short)}(?!\w)", text, re.IGNORECASE):
                found.append((m.start(), -len(short), code))
    out: list[str] = []
    end = -1
    for start, length, code in sorted(found):
        if start >= end:  # the longest name at a place wins
            end = start - length
            if code not in out:
                out.append(code)
    return out
