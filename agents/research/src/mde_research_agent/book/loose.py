"""Figures and app names that nobody backs, and sentences that say nothing. Pure text work; the words are data."""

from __future__ import annotations

import re
from collections.abc import Iterable
from functools import lru_cache
from typing import Any
from zlib import crc32

from mde_research_agent.book.steering import load
from mde_research_agent.core.numbers import Figure, figures, missing_figures
from mde_research_agent.core.text import STOP_WORDS, tokens

NUMBERED = re.compile(r"(?<![\w#])[A-Z]{1,3}\d+(?!\w)")  # S02, K17: names of records, no figures
_WORD = re.compile(r"[^\W\d_][\w'’+-]*")
_COLOUR = re.compile(r"#[0-9A-Fa-f]{6}\b")
_QUOTED = re.compile(r"[\"“„«][^\"“”„«»\n]*[\"”“»]|\[[^\]\n]*\]")
_MEANT = re.compile(
    rf"(?:{_QUOTED.pattern})\s*\([^()\n]*\)"
)  # “Αποθήκευση” (Save): a label and its meaning
_SENTENCE = re.compile(r"(?<=[.!?])\s+")
_WORDS = ("two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve")  # fmt: skip


def checks() -> dict[str, Any]:
    """``data/book/checks.yaml``."""
    return load("checks")


# ----------------------------------------------------------------------------------------------------------- figures
@lru_cache(maxsize=1)
def _bare_word() -> re.Pattern[str]:
    """A number word that counts nothing: "one of the two sides"."""
    units = "|".join(map(re.escape, checks()["units"]))
    return re.compile(rf"\b(?:{'|'.join(_WORDS)})\b(?!(?:\s+\w+)?\s+(?:{units})\b)", re.IGNORECASE)


@lru_cache(maxsize=1)
def _design_sizes() -> tuple[re.Pattern[str], ...]:
    return tuple(re.compile(p, re.IGNORECASE) for p in checks()["design_sizes"])


@lru_cache(maxsize=1)
def _example_dates() -> re.Pattern[str]:
    months = "|".join(sorted(map(re.escape, checks()["months"]), key=len, reverse=True))
    return re.compile(
        rf"\b\d{{1,2}}(?:\.|st|nd|rd|th)?\s+(?:de |of )?(?:{months})\w*|\b(?:{months})\w*\s+\d{{1,2}}\b"
        r"|\b\d{1,2}:\d{2}\b",
        re.IGNORECASE,
    )


def quoted_as_one_word(text: str) -> str:
    """The text with each text of the app in quotation marks as one word of its own, so that "It asks “A?”" and "It asks “B?”"
    stay different and a dialogue of three sentences is no sentence of the book."""
    return _QUOTED.sub(lambda m: f" shown{crc32(m[0].encode())} ", text)


def as_written(sentence: str, text: str) -> str:
    """A sentence of ``quoted_as_one_word(text)`` with the texts of the app back in it."""
    for m in _QUOTED.finditer(text):
        sentence = sentence.replace(f"shown{crc32(m[0].encode())}", m[0])
    return " ".join(sentence.split())


def without_numbers(text: str, numbers: Iterable[str] = ()) -> str:
    """The text without the names of records, so that S02 is not read as a 2."""
    text = NUMBERED.sub(" ", text)
    for n in numbers:
        if n and n in text:
            text = re.sub(rf"(?<!\w){re.escape(n)}(?!\w)", " ", text)
    return text


def figures_missing(
    text: str, backing: Iterable[str], *, numbers: Iterable[str] = (), design: bool = False
) -> list[str]:
    """The figures of ``text`` that stand in none of the texts behind it, as they are written. ``design``: sizes in points,
    milliseconds or percent of the screen are free, and so are the day and the time in an example of what the app shows ("Friday,
    15 May", "14:15").
    A colour is no figure."""
    text = _COLOUR.sub(" ", text)
    if design:
        text = _QUOTED.sub(lambda m: _example_dates().sub(" ", m[0]), text)
        for pattern in _design_sizes():
            text = pattern.sub(" ", text)
    said = figures(_bare_word().sub(" ", without_numbers(text, numbers)), claim_side=True)
    if not said:
        return []
    have = [f for t in backing for f in _figures_of(t, tuple(numbers))]
    return [f.raw for f in missing_figures(said, have)]


@lru_cache(maxsize=4096)
def _figures_of(text: str, numbers: tuple[str, ...]) -> tuple[Figure, ...]:
    return tuple(figures(without_numbers(text, numbers)))  # the package stands behind every line


# ------------------------------------------------------------------------------------------------------------- names
def has_name(text: str, name: str) -> bool:
    """The name as whole words with its own capital letters. A name of one ordinary word is only a name when it is written
    with a capital inside a sentence."""
    if not name.strip():
        return False
    for m in re.finditer(rf"(?<!\w){re.escape(name)}(?!\w)", text):
        start = not text[: m.start()].strip() or text[: m.start()].rstrip()[-1:] in ".!?:;"
        if " " in name or not start or not name.isalpha() or _tail(text[m.end() :]):
            return True
    return False


def _tail(rest: str) -> bool:
    nearest = tokens(rest)[:1]
    return bool(nearest) and nearest[0] in checks()["after_a_name"]


def names_missing(text: str, known: Iterable[str], others: Iterable[str] = ()) -> list[str]:
    """App names in ``text`` that are in none of the ``known`` texts. ``others`` are names of apps that turned up in the run
    but do not belong here; every other name is recognized by its place in the sentence ("like Somename", "Somename asks").
    Words in quotation marks are labels, not names."""
    plain = NUMBERED.sub(" ", _QUOTED.sub(" ", text))
    seen = [_words_of(k) for k in known]
    out = [n for n in others if has_name(plain, n) and not any(n.casefold() in k for k, _ in seen)]
    data = checks()
    plain = NUMBERED.sub(" ", _QUOTED.sub(" ", _MEANT.sub(" ", text)))
    for start, end in _capitals(plain):
        name = plain[start:end]
        if not _beside(plain, start, end, data):
            continue
        words = [w for w in tokens(name) if w not in data["no_app_names"]]
        fresh = [w for w in words if w not in STOP_WORDS and not any(w in k for _, k in seen)]
        if fresh and not any(name in o or o in name for o in out):
            out.append(name)
    return out


@lru_cache(maxsize=4096)
def _words_of(text: str) -> tuple[str, frozenset[str]]:
    return text.casefold(), frozenset(tokens(text))


def _capitals(text: str) -> list[tuple[int, int]]:
    """Where words with a capital letter stand; words that follow each other are one name."""
    out: list[tuple[int, int]] = []
    for m in _WORD.finditer(text):
        if not m[0][0].isupper():
            continue
        if out and not text[out[-1][1] : m.start()].strip():
            out[-1] = (out[-1][0], m.end())
        else:
            out.append((m.start(), m.end()))
    return out


def _beside(text: str, start: int, end: int, data: dict[str, Any]) -> bool:
    before = " ".join(text[:start].casefold().split()[-2:])
    if any(before == b or before.endswith(f" {b}") for b in data["before_a_name"]):
        return True
    # at the head of a sentence any word has a capital: a verb behind it makes a name only of a word no dictionary part knows
    return _tail(text[end:]) and not _common(text[start:end])


def _common(name: str) -> bool:
    """A head word such as "It", "Everybody" or "Nobody", or any of our own general words."""
    data = checks()
    first = tokens(name)
    common = {*STOP_WORDS, *data["general_words"], *load("words")["stop"]["en"], *load("words")["stop"]["common"]}  # fmt: skip
    return all(w in common for w in first)


# --------------------------------------------------------------------------------------------------------- sentences
def sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENTENCE.split(text) if s.strip()]


def same(sentence: str) -> str:
    """The key under which two sentences are the same; "" for a short one."""
    words = tokens(sentence)
    return " ".join(words) if len(words) >= checks()["sentence_words"] else ""


def says_nothing(sentence: str) -> bool:
    """True for praise without an object: an empty word, and fewer than two words that name something."""
    data = checks()
    if _QUOTED.search(sentence) or NUMBERED.search(sentence) or any(c.isdigit() for c in sentence):
        return False
    words = [w for t in sentence.casefold().split() if (w := t.strip(".,;:!?()\"'"))]
    if not any(w in data["empty_words"] for w in words):
        return False
    nothing = {*STOP_WORDS, *data["empty_words"], *data["general_words"], *load("words")["stop"]["en"]}  # fmt: skip
    return len([w for w in words if w not in nothing]) < 2
