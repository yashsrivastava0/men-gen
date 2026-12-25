"""A find that names something the person refused is never passed on. Only the package's refused names are used."""

from __future__ import annotations

from collections.abc import Iterable

from mde_research_agent.core.text import STOP_WORDS, stem, tokens


def names_refused(label: str, refused: Iterable[str]) -> bool:
    """Whole words in the same order; case and simple plurals do not matter."""
    words = _words(label)
    for name in refused:
        want = _words(name)
        if want and any(
            all(map(same_word, words[i : i + len(want)], want))
            for i in range(len(words) - len(want) + 1)
        ):
            return True
    return False


def _words(text: str) -> list[str]:
    return [t for t in tokens(text) if t not in STOP_WORDS]


def same_word(a: str, b: str) -> bool:
    """The same stem. A stem of three letters is weak: "comes", "coming" and "comments" share one and mean nothing
    alike, while "pay" and "payments" do."""
    if stem(a) != stem(b):
        return False
    if len(stem(a)) > 3:
        return True
    if ("ment" in a) != ("ment" in b):  # only a word like "pay" lives on in front of "ment"
        return stem(a).endswith("y")
    return a.rstrip("s").endswith("e") == b.rstrip("s").endswith("e")
