"""A find that names something the person refused is never passed on. Only the package's refused names are used."""

from __future__ import annotations

import re
from collections.abc import Iterable

from mde_research_agent.core.text import STOP_WORDS, stem, tokens

# A stem of three letters says little: "comments" and "come" both end as "com". Such words are the same only when they are
# the stem with one of these endings ("pay", "paying", "payments"), or the same word.
_SHORT = 3
_ENDINGS = frozenset(["", "s", "ing", "ings", "ed", "er", "ers", "ment", "ments"])
# What is left of these is no word of its own: "comment" is not something one does to a "com", so "the coming slot" is not
# about comments. They are the same only as whole words ("comments", "commented").
_NO_ROOT = frozenset(["com", "mom"])
# Somebody who wrote on a page we read: where a find comes from, not something an app has.
_WHO_SAID_IT = frozenset(["commenter", "commenters", "commentator", "commentators"])


_ADDRESS_END = re.compile(
    r"(?<=\w)\.[a-z]{2,6}\b", re.I
)  # ".com" in the name of a service is no word


def _words(text: str) -> list[tuple[str, str]]:
    return [
        (t, stem(t))
        for t in tokens(_ADDRESS_END.sub(" ", text))
        if t not in STOP_WORDS and t not in _WHO_SAID_IT
    ]


def _same(a: tuple[str, str], b: tuple[str, str]) -> bool:
    if a[0] == b[0]:
        return True
    if a[1] in _NO_ROOT or b[1] in _NO_ROOT:
        short, long = sorted((a[0].rstrip("s"), b[0].rstrip("s")), key=len)
        return len(short) > _SHORT + 1 and long.startswith(short)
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
