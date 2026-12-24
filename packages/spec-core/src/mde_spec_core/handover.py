"""What the person decided must still be there in what is built: the reading both Spec and Verify use.

``screen_texts`` is everything a screen says; ``figures_arrived`` says whether a decided rule's figures are on it.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence

from mde_spec_core import refused
from mde_spec_core.graph import Screen

_NUMBER = re.compile(r"\d+(?:[.,]\d+)?")


def numbers_in(text: str) -> tuple[str, ...]:
    return tuple(dict.fromkeys(_NUMBER.findall(text or "")))


def content_words(text: str) -> frozenset[str]:
    return frozenset(
        refused.singular(w) for w in refused.words_of(text) if len(w) > 2 and not w.isdigit()
    )


def figures_arrived(numbers: Sequence[str], about: frozenset[str], texts: Iterable[str]) -> bool:
    """Every figure stands in a sentence that shares a word with what the rule is about."""
    rows = [t for t in texts if t]
    return all(
        any(
            re.search(rf"(?<![\d.,]){re.escape(n)}(?!\d|[.,]\d)", t) and about & content_words(t)
            for t in rows
        )
        for n in numbers
    )


def screen_texts(s: Screen, copy: Mapping[str, str]) -> dict[str, str]:
    """``where -> text`` of everything written for a screen (the library's states are not)."""
    out = {
        f"{s.id}.name": s.name,
        f"{s.id}.purpose": s.purpose,
        f"{s.id}.role_conditions": s.role_conditions,
        f"{s.id}.accessibility": s.accessibility,
    }
    out |= {f"{s.id}.regions.{r.key}": r.what for r in s.regions}
    out |= {f"{s.id}.actions.{a.key}": f"{a.what}. {a.precondition}" for a in s.actions}
    out |= {
        f"{s.id}.acceptance.{n}": f"{a.given}. {a.when}. {a.then}"
        for n, a in enumerate(s.acceptance)
    }
    out |= {f"{s.id}.confirm.{n}": c for n, c in enumerate(s.confirm)}
    out |= {f"{s.id}.copy.{k}": copy[k] for k in s.copy_keys if k in copy}
    return out


__all__ = ["content_words", "figures_arrived", "numbers_in", "screen_texts"]
