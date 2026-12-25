"""A find that names something the person refused is never passed on. Only the package's refused names are used."""

from __future__ import annotations

import re
from collections.abc import Iterable

from mde_research_agent.core.text import STOP_WORDS, stem, tokens

# A stem of three letters says little: "comments" and "come" both end as "com". Such words are the same only when they are
# the stem with one of these endings ("pay", "paying", "payments"), or the same word. What is left ("coming") is refused too
# often rather than too seldom.
_SHORT = 3
_ENDINGS = frozenset(["", "s", "ing", "ings", "ed", "er", "ers", "ment", "ments"])


_ADDRESS_END = re.compile(
    r"(?<=\w)\.[a-z]{2,6}\b", re.I
)  # ".com" in the name of a service is no word


def _words(text: str) -> list[tuple[str, str]]:
    return [(t, stem(t)) for t in tokens(_ADDRESS_END.sub(" ", text)) if t not in STOP_WORDS]


def _same(a: tuple[str, str], b: tuple[str, str]) -> bool:
    if a[0] == b[0]:
        return True
    if a[1] != b[1]:
        return False
    at = len(a[1])
    return at > _SHORT or (a[0][at:] in _ENDINGS and b[0][at:] in _ENDINGS)


def names_refused(label: str, refused: Iterable[str]) -> bool:
    """Whole words in the same order; case, simple plurals and endings do not matter."""
    words = _words(label)
    for name in refused:
        want = _words(name)
        if want and any(
            len(words) - i >= len(want) and all(map(_same, words[i:], want))
            for i in range(len(words))
        ):
            return True
    return False
