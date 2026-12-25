"""The numbers of a line against the numbers of its evidence.

A number must stand in the evidence, and with the same unit: a find that says "14 days" does not back "14 weeks". Numbers of
records (S03) and colour codes are no figures, on either side: "F07" in our package must not allow "7 days".
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable
from functools import lru_cache

from mde_research_agent.book.sheet_data import writing
from mde_research_agent.core.numbers import Figure, figures
from mde_research_agent.core.text import stem, tokens

HEX = re.compile(r"#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b")
RECORD = re.compile(r"\b[A-Za-z]{1,4}-?\d+\b")
_CLAUSE = re.compile(r"[:;.!?()]")
_ITEM = re.compile(r",\s*(?:and\s+|or\s+)?|\s+(?:and|or)\s+")
_JOINING = frozenset({"or", "and", "to", "up"})
_DATE = re.compile(r"\b\d{4}-\d{2}(?:-\d{2})?\b")
WINDOW = 3
"""How many words after a number may hold its unit ("14 full working days")."""


def bare(text: str, has: Callable[[str], bool]) -> str:
    """The text without colour codes and without the numbers of records."""
    return RECORD.sub(lambda m: " " if has(m.group(0)) else m.group(0), HEX.sub(" ", text))


def _counts_itself(text: str, n: str) -> bool:
    """ "Three touches: tool, day, confirm" counts the things it lists; no page has to say that."""
    return any(
        str(len([i for i in _ITEM.split(part) if i.strip()])) == n for part in _CLAUSE.split(text)
    )


def _free_word(text: str, figure: Figure) -> bool:
    """A small number written as a word is a way of speaking, unless a unit follows it."""
    if not figure.raw.isalpha():
        return False
    n = figure.key.removeprefix("n:")
    after = re.search(rf"\b{re.escape(figure.raw)}\b[\s-]+(\w+)", text, re.I)
    if after and after.group(1).casefold() in writing().units:
        return False
    return int(n) <= writing().free_word_number or _counts_itself(text, n)


def stated(text: str, has: Callable[[str], bool]) -> list[Figure]:
    """The figures a text states, without ways of speaking."""
    clean = bare(text, has)
    return [f for f in figures(clean, claim_side=True) if not _free_word(clean, f)]


@lru_cache(maxsize=4096)
def _number(word: str) -> Figure | None:
    """The figure a single word is, if it is one."""
    return next(iter(figures(word, claim_side=True)), None)


Counted = tuple[Figure, tuple[str, ...]]


def counted(text: str) -> list[Counted]:
    """Every number with the words that follow it; "1, 3 or 7 days" gives all three the same word. A date counts nothing."""
    words = tokens(_DATE.sub(" ; ", text))
    numbers = [_number(w) for w in words]
    out: list[Counted] = []
    for n, figure in enumerate(numbers):
        if figure is None:
            continue
        rest: list[str] = []
        for w, number in zip(words[n + 1 :], numbers[n + 1 :], strict=True):
            if number is None and w not in _JOINING:
                rest.append(w)
            if len(rest) == WINDOW:
                break
        out.append((figure, tuple(rest)))
    return out


def other_units(texts: Iterable[str], evidence: Iterable[Counted]) -> list[str]:
    """ "14 weeks" when the evidence knows 14 only as a number of something else. Silent when it cannot be sure: a number that
    stands alone somewhere, or before a short word that may be a unit in short form, is given the benefit of the doubt."""
    units = {*writing().units, *writing().people_words}
    claims = [
        (f, after[0])
        for text in texts
        for f, after in counted(text)
        if after and after[0] in units and not _free_word(text, f)
    ]
    if not claims:
        return []
    known: dict[str, list[tuple[str, ...]]] = {}
    for f, after in evidence:
        known.setdefault(f.key, []).append(after)
    out: list[str] = []
    for f, unit in claims:
        seen = known.get(f.key, [])
        same = any(stem(unit) in {stem(w) for w in after} for after in seen)
        sure = all(after and len(after[0]) > 3 for after in seen)
        if seen and sure and not same and f"{f.raw} {unit}" not in out:
            out.append(f"{f.raw} {unit}")
    return out
