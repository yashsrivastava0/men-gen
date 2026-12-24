"""Reading one sentence somebody types on the approval page: a name for the app, something they do not want, something
they want as well, or something about a record that is there. Pure functions; the words stand in
``catalog/package_words.yaml`` and, for refusals, in ``catalog/checklist.yaml``. No kind of app is known here."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Mapping, Sequence

from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.package_words import package_words
from mde_compass.engine.package_words import fold
from mde_compass.engine.question_lines import refused_things
from mde_compass.engine.terms import STOPWORDS, extract_terms, stem, tokenize

_CLAUSE = re.compile(r"[.;:,!?\n।]+|\s[-–—]\s")
_QUOTES = "“”\"'‘’«» "
_POLITE = re.compile(r"\s*\b(?:please|pls)\b\s*$", re.IGNORECASE)
_ARTICLE = re.compile(r"^(?:an?|the|to|have|be able to)\s+", re.IGNORECASE)
MAX_NAME_WORDS = 6
MAX_WISH_WORDS = 10
MAX_FOUND = 4
COMMON = (
    0.4  # a word that stands in more than this share of the records says nothing about one of them
)


def terms(text: str) -> set[str]:
    """The words of a text that carry meaning; of a text that has only common words, these."""
    words = tokenize(text)
    found = extract_terms(text) or [w for w in words if w not in STOPWORDS and not w.isdigit()]
    return {stem(t) for t in found or words}


def _clauses(text: str) -> list[str]:
    return [c.strip() for c in _CLAUSE.split(text) if c.strip()]


def app_name_in(text: str) -> str:
    """ "Call it Shed", "इसका नाम शेड रखो": the name, as it was written, or ""."""
    for clause in _clauses(text):
        for template in sorted(package_words().app_names, key=len, reverse=True):
            before, after = (re.escape(x.strip()) for x in template.split("{name}"))
            end = rf"\s+{after}" if after else ""
            m = re.search(rf"(?:^|\s){before}\s+(.+?){end}$", clause, re.IGNORECASE)
            name = _POLITE.sub("", m.group(1)).strip(_QUOTES) if m else ""
            if name and len(name.split()) <= MAX_NAME_WORDS:
                return name
    return ""


def _conditional(clause: str) -> bool:
    """ "People can look around without an account" refuses nothing; "without an account" alone does."""
    words = f" {fold(clause)} "
    return any(words.find(f" {fold(c)} ") > 0 for c in package_words().conditions)


def refusals_in(text: str) -> tuple[list[str], str]:
    """What the sentence says no to, and the sentence without these parts."""
    refused: list[str] = []
    rest: list[str] = []
    for clause in _clauses(text):
        things = [] if _conditional(clause) else refused_things([clause])
        refused += things
        if not things:
            rest.append(clause)
    return list(dict.fromkeys(refused)), ", ".join(rest) if refused else text


def wish_in(text: str) -> str:
    """What somebody wants as well, as a name for a feature in their own words, or ""."""
    for clause in _clauses(text):
        for cue in sorted(package_words().wishes, key=len, reverse=True):
            m = re.search(rf"(?<!\w){re.escape(cue)}(?!\w)", clause, re.IGNORECASE)
            if m is None:
                continue
            sides = (clause[m.end() :], clause[: m.start()])
            wish = next((x for x in sides if set(tokenize(x)) - STOPWORDS), "")
            wish = _ARTICLE.sub("", _POLITE.sub("", wish).strip(_QUOTES))
            if wish and len(wish.split()) <= MAX_WISH_WORDS:
                return wish[:1].upper() + wish[1:]
    return ""


def stands_for(name: str, thing: str) -> bool:
    """Whether ``name`` is the name of ``thing``: it holds all its words, or is only another word for it."""
    mine, theirs = terms(name), terms(thing)
    if not mine or not theirs:
        return False
    if theirs <= mine:
        return True
    for group in checklist().also_called:
        words = {stem(fold(w)) for w in group}
        if theirs <= words and mine <= words:
            return True
    return False


def is_about_look(text: str) -> bool:
    words = f" {fold(text)} "
    return any(f" {fold(cue)} " in words for cue in checklist().never_ask["look"])


def best_matches(
    text: str, texts: Mapping[str, Sequence[str]], names: Mapping[str, str]
) -> list[str]:
    """The records that share telling words with the sentence, the best first. A word that stands in many records tells
    little, a word of the name tells more."""
    wanted = terms(text)
    have = {i: terms(" ".join(lines)) for i, lines in texts.items()}
    often = Counter(w for words in have.values() for w in words & wanted)
    limit = max(3.0, COMMON * len(have))
    telling = {w for w, n in often.items() if n <= limit}
    scores: dict[str, float] = {}
    for i, words in have.items():
        hits = words & telling
        if hits:
            in_name = terms(names.get(i, ""))
            scores[i] = len(hits) * sum((2.0 if w in in_name else 1.0) / often[w] for w in hits)
    top = max(scores.values(), default=0.0)
    good = [i for i, score in scores.items() if score >= top / 2]
    return sorted(good, key=lambda i: -scores[i])[:MAX_FOUND]


__all__ = [
    "app_name_in",
    "best_matches",
    "is_about_look",
    "refusals_in",
    "stands_for",
    "terms",
    "wish_in",
]
