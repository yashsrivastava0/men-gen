"""The data files of the book steps (``data/book/*.yaml``): read once, patterns ready to use."""

from __future__ import annotations

import re
from collections.abc import Iterable
from functools import lru_cache
from typing import Any

import yaml

from mde_research_agent.book.limits import DATA
from mde_research_agent.catalog.loader import load_catalog
from mde_research_agent.catalog.models import LanguageInfo
from mde_research_agent.core.text import stems, tokens


@lru_cache(maxsize=32)
def book_data(name: str) -> dict[str, Any]:
    """One file as a dict. A file that is missing or broken is a mistake of ours: it fails loudly."""
    raw = yaml.safe_load((DATA / f"{name}.yaml").read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError(f"data/book/{name}.yaml holds no table")
    return raw


def step_number(part: str, name: str) -> Any:
    """A number out of ``steps.yaml``."""
    return book_data("steps")[part][name]


@lru_cache(maxsize=64)
def patterns(name: str, *path: str) -> tuple[re.Pattern[str], ...]:
    """The patterns of a list in a data file, compiled; matched without regard to capital letters."""
    node: Any = book_data(name)
    for key in path:
        node = node[key]
    return tuple(re.compile(str(p), re.I) for p in node)


@lru_cache(maxsize=8)
def word_set(name: str) -> frozenset[str]:
    """A list of ``plain_words.yaml`` as a set."""
    return frozenset(str(w).casefold() for w in book_data("plain_words")[name])


@lru_cache(maxsize=1)
def known_languages() -> dict[str, LanguageInfo]:
    """Every language Research knows, by its code."""
    return dict(load_catalog().languages)


@lru_cache(maxsize=1)
def empty_words() -> frozenset[str]:
    """Words that never say what something is about."""
    return word_set("empty") | word_set("empty_other")


def has_phrase(text_tokens: list[str], phrase: str) -> bool:
    """Does the phrase stand in the text, as whole words in this order?"""
    want = tokens(phrase)
    n = len(want)
    return bool(want) and any(
        text_tokens[i : i + n] == want for i in range(len(text_tokens) - n + 1)
    )


def first_phrase(text: str, phrases: Iterable[str]) -> str:
    """The first of ``phrases`` that stands in the text; "" when none does."""
    words = tokens(text)
    return next((p for p in phrases if has_phrase(words, str(p))), "")


def meaning(text: str) -> tuple[str, ...]:
    """The words of a text that say something, in a plain form that ignores simple endings."""
    empty = empty_words()
    return tuple(
        s for t in tokens(text) if t not in empty and not t.isdigit() for s in stems(t) if s
    )


def shared(a: Iterable[str], b: Iterable[str]) -> int:
    """How many meaningful words two texts share."""
    return len(set(a) & set(b))
