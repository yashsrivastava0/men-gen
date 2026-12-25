"""When do two finds say the same? An app says one thing on its site, in the store and in its help: one find is enough."""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass

from mde_research_agent.book.data_files import meaning, step_number
from mde_research_agent.core.numbers import figures
from mde_research_agent.core.text import jaccard
from mde_research_agent.domain.book import Find

SHORTEST_QUOTE = 15  # letters; a shorter piece ("Book now") may stand anywhere


@dataclass
class Known:
    find: Find
    words: frozenset[str]
    numbers: frozenset[str]
    quote: str


def known(find: Find) -> Known:
    return Known(
        find,
        frozenset(meaning(find.fact)),
        frozenset(f.key for f in figures(find.fact)),
        re.sub(r"[\W_]+", " ", find.quote).strip().casefold(),
    )


def same(a: Known, b: Known) -> bool:
    """The same fact about the same app: the same figures and nearly the same words. Where both rest on the same words
    of the app, on whatever page, fewer common words are enough."""
    if a.find.app != b.find.app or a.numbers != b.numbers:
        return False
    one_quote = a.quote in b.quote or b.quote in a.quote
    if min(len(a.quote), len(b.quote)) < SHORTEST_QUOTE:
        one_quote = a.quote == b.quote and a.find.source == b.find.source
    elif not a.find.app and a.find.source != b.find.source:
        one_quote = False  # two pages without an app are two voices
    return jaccard(a.words, b.words) >= float(
        step_number("check", "same_quote" if one_quote else "same_fact")
    )


def once(finds: Iterable[Find]) -> list[Find]:
    """Without those that repeat an earlier one."""
    out: list[Known] = []
    for find in finds:
        new = known(find)
        if not any(same(old, new) for old in out):
            out.append(new)
    return [k.find for k in out]
