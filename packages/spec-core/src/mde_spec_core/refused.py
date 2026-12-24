"""Has something the person refused come back? Shared by Spec (writes) and Verify (checks), plain code.

A hit is the refused name, or another name it goes by, as whole words: case and simple plurals do not matter. A sentence
that says the thing is NOT there ("no comments", "comments are not included") is not a hit, so a screen may state the
rule. The words that say "not there" are data (``data/refused.yaml``).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import regex
import yaml

_DATA = Path(__file__).parent / "data" / "refused.yaml"
# the vowel signs of Indian scripts are marks, not letters: they belong to the word
_WORD = regex.compile(r"[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)?")


@dataclass(frozen=True)
class _Words:
    before: frozenset[str]
    window: int
    breaks: frozenset[str]
    after: tuple[tuple[str, ...], ...]


@cache
def _words() -> _Words:
    raw = yaml.safe_load(_DATA.read_text(encoding="utf-8"))
    return _Words(
        before=frozenset(raw["negation_before"]),
        window=int(raw["window"]),
        breaks=frozenset(raw["breaks"]),
        after=tuple(tuple(p.split()) for p in raw["negation_after"]),
    )


def singular(word: str) -> str:
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 4 and word.endswith(("ses", "xes", "zes", "ches", "shes")):
        return word[:-2]
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def words_of(text: str) -> list[str]:
    """Lower-case words, apostrophes unified. Keys like ``add_comment`` split into their words."""
    return [w.replace("’", "'").casefold() for w in _WORD.findall(text or "")]


def _clauses(text: str) -> list[str]:
    return [c for c in regex.split(r"[.;:!?।\n]+", text or "") if c.strip()]


def mentions(text: str, name: str) -> bool:
    """True when ``text`` brings ``name`` back: says it, and does not say it is left out."""
    want = [singular(w) for w in words_of(name)]
    if not want:
        return False
    cfg = _words()
    for clause in _clauses(text):
        words = words_of(clause)
        single = [singular(w) for w in words]
        for i in range(len(words) - len(want) + 1):
            if single[i : i + len(want)] != want:
                continue
            before: list[str] = []
            for w in reversed(words[max(0, i - cfg.window) : i]):
                if w in cfg.breaks:
                    break
                before.append(w)
            tail = words[i + len(want) :]
            if cfg.before.intersection(before):
                continue
            if any(tuple(tail[: len(p)]) == p for p in cfg.after):
                continue
            return True
    return False


def first_mentioned(text: str, names: Iterable[str]) -> str | None:
    return next((n for n in names if mentions(text, n)), None)


@dataclass(frozen=True)
class Hit:
    where: str
    name: str
    text: str


def find(texts: Mapping[str, str], names: Iterable[str]) -> list[Hit]:
    """Every ``where -> text`` that brings a refused name back, in the order of ``texts``."""
    wanted = [n for n in names if n.strip()]
    if not wanted:
        return []
    out: list[Hit] = []
    for where, text in texts.items():
        name = first_mentioned(text, wanted)
        if name is not None:
            out.append(Hit(where, name, text))
    return out


__all__ = ["Hit", "find", "first_mentioned", "mentions", "words_of"]
