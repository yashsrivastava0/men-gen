"""Which texts speak about the same thing: words that few of the texts have count much, words all of them have nothing."""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Callable, Iterable, Sequence

from .book import Book

_WORD = re.compile(r"[^\W\d_]{3,}")
_ENDING = re.compile(r"(?:ing|ed|es|s)$")


def words_of(text: str) -> frozenset[str]:
    return frozenset(_ENDING.sub("", w.lower()) for w in _WORD.findall(text))


def weights(texts: Sequence[Iterable[str]]) -> dict[str, float]:
    """A word in every text weighs nothing, a word in one or two of them the most."""
    seen = Counter(w for words in texts for w in set(words))
    return {w: math.log(len(texts) / n) ** 2 for w, n in seen.items()}


def likeness(texts: Sequence[Iterable[str]]) -> Callable[[int, int], float]:
    """How much two of the texts share, 0 to 1 (cosine over the weighted words)."""
    sets = [frozenset(t) for t in texts]
    weight = weights([t for t in sets if t])
    size = [sum(weight[w] for w in sorted(t)) for t in sets]

    def of(a: int, b: int) -> float:
        whole = math.sqrt(size[a] * size[b])
        return sum(weight[w] for w in sorted(sets[a] & sets[b])) / whole if whole else 0.0

    return of


def screen_of_the_choice(book: Book, among: Sequence[str]) -> str:
    """The screen the person means with the main screen they chose, out of ``among``: the one whose lines share its words.
    Without a choice, or when it says nothing about any of them, the first screen of the first people, else the first."""
    if not among:
        return ""
    lines = {s: [] for s in among}
    for x in book.lines:
        if x.record in lines:
            lines[x.record].append(f"{x.case} {x.text}")
    names = {b.id: b.name for b in book.briefs}
    said = {s: words_of(" ".join([names.get(s, ""), *lines[s]])) for s in among}
    chosen = words_of(" ".join(x.text for x in book.lines if x.id == "LOOK.main_screen"))
    weight = weights([*said.values(), chosen])
    points = {s: sum(weight[w] for w in sorted(chosen & said[s])) for s in among}
    starts = [p.first_screen for p in book.people if p.first_screen in among]
    best = max(points.values())
    if chosen and best > 0:
        return min(among, key=lambda s: (-points[s], s not in starts, list(among).index(s)))
    return (starts or list(among))[0]
