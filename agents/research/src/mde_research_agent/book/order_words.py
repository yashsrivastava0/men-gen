"""Neutral words out of the package: what a search may say.

A search may use the names of features, screens and things after private terms are taken out, and single words that say
what kind of app this is. It never holds a sentence of the person and never the name of their app.
"""

from __future__ import annotations

import re
import unicodedata
from collections import defaultdict
from collections.abc import Iterable, Sequence

import regex

from mde_research_agent.book.data_files import empty_words, step_number, word_set
from mde_research_agent.core.privacy import find_private
from mde_research_agent.core.text import stem
from mde_research_agent.domain.input import PrivateTerms

_BRACKETS = re.compile(r"\[[^\[\]]*\]|\{[^{}]*\}|\([^()]*\)")
# Marks (\\p{M}) belong to a word: without them the vowel signs of many scripts would cut it into pieces.
_KEEP = regex.compile(r"[^\p{L}\p{M}\p{N}_\s'’-]")
_WORD = regex.compile(r"[\p{L}\p{M}\p{N}]+")


def written(text: str) -> list[str]:
    """The words of a text in small letters, as a person types them. ``core.text.tokens`` folds letters to compare words
    ("πρόβες" becomes "πρόβεσ"); such a form must never go into a search."""
    return _WORD.findall(unicodedata.normalize("NFKC", text).lower())


def _key(word: str) -> str:
    """The form in which two words are compared."""
    return stem(word.casefold())


def without_private(text: str, terms: PrivateTerms) -> str:
    """The text without stand-ins ("[country]", "{tool}") and without anything private."""
    out = " ".join(_BRACKETS.sub(" ", text).split())
    for found in find_private(out, terms):
        out = re.sub(re.escape(found), " ", out, flags=re.I)
    if find_private(out, terms):  # written another way than the package writes it: rather nothing
        return ""
    return " ".join(out.split())


def short_name(name: str, terms: PrivateTerms, *, words: int | None = None) -> str:
    """The name of a feature, path, screen or thing as a person would type it: "Book a time to wash" stays a phrase.

    Figures go out: they are ours, and a search for them finds only pages with the same figure."""
    limit = words or int(step_number("orders", "phrase_words"))
    text = _KEEP.sub(" ", without_private(name, terms)).replace("’", "'")
    empty = word_set("name_empty")
    kept = [w for w in text.lower().split() if w.casefold() not in empty and not w.isdigit()]
    return " ".join(kept[:limit])


def first_question(text: str, terms: PrivateTerms, *, words: int = 20) -> str:
    """The question of a look-up without its remark on what a good answer holds."""
    head = re.split(r"(?<=[?.])\s", without_private(text, terms), maxsplit=1)[0]
    return " ".join(_KEEP.sub(" ", head).split()[:words])


def key_words(text: str, *, limit: int = 6) -> list[str]:
    """The words of a text that say something, in their order, each once."""
    empty = empty_words()
    out: dict[str, str] = {}
    for t in written(text):
        if t.casefold() not in empty and not any(ch.isdigit() for ch in t) and len(t) > 1:
            out.setdefault(_key(t), t)
    return list(out.values())[:limit]


_BEFORE_APP = regex.compile(
    r"([\p{L}\p{M}\p{N}'’-]+(?:\s+[\p{L}\p{M}\p{N}'’-]+)?)\s+apps?\b", regex.I
)


def _is_person(word: str, people: set[str]) -> bool:
    word = word.casefold()
    return word in people or word.removesuffix("s") in people


def _runs(sentence: str, people: set[str]) -> list[list[str]]:
    """Words of a sentence that stand side by side with no empty word between them ("shared laundry room")."""
    empty = empty_words()
    runs: list[list[str]] = [[]]
    for clause in _KEEP.split(sentence):
        for t in written(clause):
            if t.casefold() in empty or _is_person(t, people) or any(ch.isdigit() for ch in t):
                runs.append([])
            else:
                runs[-1].append(t)
        runs.append([])
    return [r for r in runs if r]


def kind_words(
    sentence: str, names: Sequence[str], people: Iterable[str], terms: PrivateTerms
) -> list[str]:
    """Single words that say what kind of app this is, the strongest first.

    They are words of the one-sentence description. A word is stronger when it stands side by side with others (that is
    how things are named), when it stands before the word "app", and when it comes back in the names of features, screens
    and things. Words for the people themselves come last: they say who uses the app, not what it is for. The words come
    out in the order of their strength, so the sentence itself can never be read out of them."""
    who = {
        words[-1].casefold().removesuffix("s") for p in people if (words := key_words(p))
    }  # "Shed keeper": keeper
    in_names: dict[str, int] = defaultdict(int)
    for name in names:
        for w in key_words(name):
            in_names[_key(w)] += 1
    text = without_private(sentence, terms)
    points: dict[str, float] = {}
    form: dict[str, str] = {}
    for w in key_words(text, limit=60) or [w for n in names for w in key_words(n)]:
        form.setdefault(_key(w), w)
        points.setdefault(_key(w), 0.5 if _is_person(w, who) else 3 + min(in_names[_key(w)], 2))
    for run in _runs(text, who):
        for w in run:
            if _key(w) in points:
                side_by_side = 3 + 2 * (len(run) - 1) + min(in_names[_key(w)], 1)
                points[_key(w)] = max(points[_key(w)], side_by_side)
    for before in _BEFORE_APP.findall(text):  # "a dating app": the kind of app by its own name
        for w in key_words(before):
            points[_key(w)] = points.get(_key(w), 3) + 4
    first = {k: n for n, k in enumerate(form)}
    ranked = sorted((k for k in points if k in form), key=lambda k: (-points[k], first[k]))
    return [form[k] for k in ranked[: int(step_number("orders", "kind_words"))]]
