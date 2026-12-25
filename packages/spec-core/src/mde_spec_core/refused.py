"""Does a text bring back something the person does not want built? (SPC-32, VER-06).

Pure code, shared by Spec (which removes what comes back) and Verify (which reports it). A refused thing is matched by
its name and its other names (``also_called``) as whole words in order, plural and verb endings folded, so "rating
people" also finds "rate people" but never "generate". A sentence that says the thing is absent ("no payments", "ratings
are not included") is not a finding, and a single ordinary word ("user", "list") is never searched on its own.
"""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Sequence
from dataclasses import dataclass
from itertools import pairwise

NEGATIONS = frozenset(
    {"no", "not", "never", "without", "nor", "neither", "nobody", "none", "nahi", "bina", "बिना"}
)
NEGATIONS_AFTER = frozenset({"नहीं", "नही", "nahi", "nahin"})  # Hindi says it behind the thing
ABSENT_HEADS = ("not included", "left out", "refused", "excluded", "out of scope", "never include")
FILLERS = frozenset({"a", "an", "the", "to", "of", "in", "on", "for", "with", "their", "your"})
_JOINING = frozenset(
    {"to", "of", "in", "on", "for", "with"}
)  # "looking for" is more than "looking"
# words too common to stand for a refused thing on their own
ORDINARY = frozenset(
    [
        "account",
        "app",
        "button",
        "data",
        "day",
        "feature",
        "file",
        "item",
        "list",
        "message",
        "mobile",
        "more",
        "name",
        "one",
        "online",
        "option",
        "other",
        "page",
        "people",
        "person",
        "phone",
        "screen",
        "service",
        "setting",
        "text",
        "thing",
        "time",
        "user",
        "way",
        "web",
    ]
)
# pack files that hold general platform and library text, not what this app does
PACK_GENERAL_FILES = (
    "AGENTS.md",
    "MANIFEST.json",
    "index.json",
    "prefix.bundle.md",
    "global/platform.md",
    "global/blocks.md",
    "global/behaviors.md",
    "global/design-direction.md",
    "global/tokens.dtcg.json",
    "global/scope-ledger.json",
    "global/needs.json",
)

# letters and digits, and the vowel signs of the Indian scripts, which are part of the word ("भुगतान")
_LETTERS = r"(?:[^\W_]|[\u0300-\u036f\u0900-\u0963\u0966-\u0dff])+"
_WORD = re.compile(_LETTERS)
_TOKEN = re.compile(
    rf"{_LETTERS}|[,:()\[\]{{}}|/\"]"
)  # a name never runs across one of these marks
_OPENS = re.compile(
    r"\bopen_(?=[^\W_])"
)  # the key of a way to a screen: "open_" and the screen's name
# what the pack calls its own parts: the key of a region and the paths of its files say nothing about the app
_PACK_NAMES = re.compile(
    r"\buse_block\b|\bblock blk-[\w@-]+|\b[a-z][\w-]*/[\w./-]+\.(?:md|json|yaml|css|ts|tsx)\b"
)
CLAUSE = re.compile(r"(?<=[.!?;])\s+|\n+")


def stem(word: str) -> str:
    """A light fold of plural and verb endings, the same on both sides of a match."""
    w = word.casefold()
    if len(w) > 4 and w.endswith("ies"):
        w = w[:-3] + "y"
    elif len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
        w = w[:-1]  # the plural first: "ratings", "rating" and "rate" end the same
    if len(w) > 5 and w.endswith("ing"):
        w = w[:-3]
    elif len(w) > 4 and w.endswith("ed"):
        w = w[:-2]
    if len(w) > 2 and w[-1] == w[-2] and w[-1] in "bdgmnprt":
        w = w[:-1]
    return w[:-1] if len(w) > 3 and w.endswith("e") else w


_ORDINARY_STEMS = frozenset(stem(w) for w in ORDINARY)


@dataclass(frozen=True)
class Refusal:
    what: str
    also_called: tuple[str, ...] = ()
    label: str = ""  # how a finding names it, when ``what`` itself is not searched for

    def terms(self) -> list[tuple[str, ...]]:
        out: list[tuple[str, ...]] = []
        for name in (self.what, *self.also_called):
            every = _WORD.findall(name.casefold())
            words = [w for w in every if w not in FILLERS]
            if not words or (
                len(words) == 1
                and (
                    stem(words[0]) in _ORDINARY_STEMS
                    or len(words[0]) < 3
                    or not _JOINING.isdisjoint(every)
                )
            ):
                continue
            out.append(tuple(stem(w) for w in words))
        return out

    def joints(self) -> dict[tuple[str, ...], set[tuple[int, str]]]:
        """The small words that join a name together, by the word they stand before: "order for a friend" -> (1, "for")."""
        out: dict[tuple[str, ...], set[tuple[int, str]]] = {}
        for name in (self.what, *self.also_called):
            words, joined = [], set[tuple[int, str]]()
            for w in _WORD.findall(name.casefold()):
                if w in _JOINING:
                    joined.add((len(words), w))
                elif w not in FILLERS:
                    words.append(stem(w))
            out.setdefault(tuple(words), set()).update(joined)
        return out


def _absent(words: Sequence[str], start: int, end: int, clause: str) -> bool:
    if any(head in clause for head in ABSENT_HEADS):
        return True
    if NEGATIONS & set([w for w in words[:start] if _WORD.fullmatch(w)][-4:]):
        return True
    after = [w for w in words[end:] if _WORD.fullmatch(w)][:4]
    if NEGATIONS_AFTER & set(after[:3]):
        return True
    return any(a in ("is", "are", "was") and b in ("not", "never") for a, b in pairwise(after))


def _find(term: Sequence[str], stems: Sequence[str], joints: Collection[tuple[int, str]] | None = None) -> Iterable[tuple[int, int]]:  # fmt: skip
    """``joints``: only these small words may stand between; None: any of them."""
    for i, first in enumerate(stems):
        if first != term[0]:
            continue
        j, k = i + 1, 1
        while k < len(term) and j < len(stems):
            if stems[j] == term[k]:
                j, k = j + 1, k + 1
            elif stems[j] in FILLERS and (
                joints is None or stems[j] not in _JOINING or (k, stems[j]) in joints
            ):
                j += 1
            else:
                break
        if k == len(term):
            yield i, j


def unambiguous(refusals: Iterable[Refusal], approved: Iterable[str], *, close: bool = False) -> list[Refusal]:  # fmt: skip
    """The refusals with only the names that can be searched for in this app. ``approved`` are the texts of the first
    version the person said yes to: a name that stands there means something else here ("block" days in a calendar), and
    searching for it would take out what was approved. A refusal without a name left stays, with an empty name."""
    texts = [x for x in approved if x]
    out: list[Refusal] = []
    for r in refusals:

        def clear(name: str) -> bool:
            m = Matcher([Refusal(name)], close=close)
            return not any(m.hits(x) for x in texts)

        out.append(
            Refusal(
                r.what if clear(r.what) else "", tuple(n for n in r.also_called if clear(n)), r.what
            )
        )
    return out


class Matcher:
    """The refusals of one run, ready to search texts. ``close``: a small word between two words of a name counts, so that
    "as it stands in the order" is no "standing order", and "an order of somebody else" no "order for somebody else"."""

    def __init__(self, refusals: Iterable[Refusal], *, close: bool = False) -> None:
        rows = list(refusals)
        self._terms = [
            (r.label or r.what, t, r.joints().get(t, set()) if close else None)
            for r in rows
            for t in r.terms()
        ]

    def __bool__(self) -> bool:
        return bool(self._terms)

    def hits(self, text: str) -> list[str]:
        """The refused things (by their name) that this text brings back."""
        if not text or not self._terms:
            return []
        found: list[str] = []
        for clause in CLAUSE.split(_PACK_NAMES.sub(", ", text.casefold())):
            words = _TOKEN.findall(_OPENS.sub(", ", clause))
            stems = [stem(w) for w in words]
            for what, term, joints in self._terms:
                if what in found:
                    continue
                if any(not _absent(words, a, b, clause) for a, b in _find(term, stems, joints)):
                    found.append(what)
        return found

    def keep_sentences(self, text: str) -> str:
        """``text`` without the sentences that bring a refused thing back."""
        if not self.hits(text):
            return text
        return " ".join(c for c in CLAUSE.split(text) if c and not self.hits(c))


__all__ = [
    "ABSENT_HEADS",
    "CLAUSE",
    "NEGATIONS",
    "ORDINARY",
    "PACK_GENERAL_FILES",
    "Matcher",
    "Refusal",
    "stem",
    "unambiguous",
]
