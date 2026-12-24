"""Comparing texts of the package: words without their endings, numbers, a refused thing under its own or another name,
and facts about a business that nobody may make up. Pure functions; the lists stand in ``catalog/package_words.yaml``."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable, Iterator
from functools import lru_cache

from mde_compass.catalog.package_words import package_words
from mde_compass.catalog.structure_patterns import words_of

_CLAUSE = re.compile(r"[.;:!?,।()\n→]+")  # an arrow stands between two touches
_NUMBER = re.compile(r"\d+(?:[.,:]\d+)*")
_MAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_WEB = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
_PHONE = re.compile(r"\+?\d[\d ()-]{7,}\d")
_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


def fold(text: str) -> str:
    return " ".join(words_of(text))


def stem(word: str) -> str:
    """The word without its ending, so "ratings" meets "rating" and "calls" meets "calling". Latin letters only."""
    if not word.isascii() or len(word) < 4:
        return word
    word = word.removesuffix("s")
    if word.endswith("ing") and len(word) >= 6:
        word = word[:-3]
    return word.removesuffix("e")


def stems(text: str) -> list[str]:
    return [stem(w) for w in words_of(text)]


def numbers_in(text: str) -> set[str]:
    """The numbers of a text in one form: Devanagari digits as 0-9, no thousands comma, no zeros at the end of 7.00."""
    plain = "".join(str(unicodedata.digit(ch)) if ch.isdigit() else ch for ch in text)
    out: set[str] = set()
    for raw in _NUMBER.findall(plain):
        value = re.sub(r",(?=\d{2,3}(?:\D|$))", "", raw)
        if ":" in value:
            value = value.removesuffix(":00").lstrip("0") or "0"
        out.add(value)
    return out


def has_number_word(text: str) -> bool:
    return bool(set(words_of(text)) & package_words().number_words)


def _contains(haystack: list[str], needle: list[str]) -> bool:
    n = len(needle)
    return n > 0 and any(haystack[i : i + n] == needle for i in range(len(haystack) - n + 1))


def denies(clause: str) -> bool:
    """One of the words for "no" stands in it."""
    words = words_of(clause.replace("'", "").replace("’", ""))
    return any(_contains(words, words_of(n.replace("'", ""))) for n in package_words().negations)


def names_it(text: str, names: Iterable[str]) -> str:
    """The first of ``names`` a text brings in, or "". A part of a sentence that says no to it does not bring it in."""
    wanted = [(name, stems(name)) for name in names if name.strip()]
    if not wanted:
        return ""
    for clause in _CLAUSE.split(text):
        have = stems(clause)
        for name, needle in wanted:
            if _contains(have, needle) and not denies(clause):
                return name
    return ""


_SAMPLE = re.compile(r"\bexample\.(com|org|net)\b", re.IGNORECASE)


@lru_cache(maxsize=1)
def _money() -> re.Pattern[str]:
    w = package_words()
    symbols = "".join(re.escape(s) for s in w.money_symbols)
    words = "|".join(re.escape(x) for x in sorted(w.money_words, key=len, reverse=True))
    number = r"\d[\d.,]*"
    return re.compile(
        rf"[{symbols}]\s?{number}|{number}\s?[{symbols}]"
        rf"|(?<!\w)(?:{words})\.?\s?{number}|{number}\s(?:{words})(?!\w)",
        re.IGNORECASE,
    )


@lru_cache(maxsize=1)
def _place() -> re.Pattern[str]:
    w = package_words()
    hours = "|".join(re.escape(x) for x in w.opening_hours)
    roads = "|".join(re.escape(x) for x in w.address)
    return re.compile(
        rf"(?i:{hours})\D{{0,12}}\d[\d:.]*|\b\d{{1,4}}[A-Za-z]?,? (?:[A-Z]\w+ ){{1,3}}(?:{roads})\b"
    )


def business_facts(text: str) -> Iterator[str]:
    """Amounts of money, mail and web addresses, phone numbers, opening hours and street addresses in a text. An address
    at example.com is nobody's: it only shows what an address looks like."""
    for pattern in (_MAIL, _WEB, _money(), _place()):
        for m in pattern.finditer(text):
            if not _SAMPLE.search(m.group(0)):
                yield m.group(0).strip()
    for m in _PHONE.finditer(_DATE.sub(" ", text)):
        if sum(ch.isdigit() for ch in m.group(0)) >= 9:
            yield m.group(0).strip()


def was_said(fact: str, sentences: Iterable[str]) -> bool:
    """Whether the person wrote it: the same text, or the same numbers in one sentence."""
    wanted = numbers_in(fact)
    for sentence in sentences:
        if fact.casefold() in sentence.casefold():
            return True
        if wanted and "@" not in fact and wanted <= numbers_in(sentence):
            return True
    return False


def alike(a: str, b: str) -> float:
    """How much two texts share, 0 to 1, by their words without endings. Different numbers make two texts different."""
    if numbers_in(a) != numbers_in(b):
        return 0.0
    one, two = set(stems(a)), set(stems(b))
    return len(one & two) / len(one | two) if one and two else 0.0


def real_words(text: str) -> set[str]:
    """The words of a text that mean something by themselves: four letters or more, or another script."""
    return {w for w in stems(text) if len(w) > 3 or (len(w) > 1 and not w.isascii())}


def clear_names(names: Iterable[str]) -> list[str]:
    """The names that can only mean the thing. One ordinary word ("list", "alarm") stands in many harmless sentences."""
    return [name for name in names if len(real_words(name)) > 1]


def telling(text: str) -> set[str]:
    """The real words of a text: four letters or more, or another script."""
    return {w for w in stems(text) if len(w) > 3}


def shared(a: str, b: str) -> int:
    """How many real words two texts share."""
    return len(telling(a) & telling(b))


__all__ = [
    "alike",
    "business_facts",
    "clear_names",
    "denies",
    "fold",
    "has_number_word",
    "names_it",
    "numbers_in",
    "real_words",
    "shared",
    "stem",
    "stems",
    "telling",
    "was_said",
]
