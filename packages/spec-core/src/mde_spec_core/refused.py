"""Has something the person refused come back? Shared by Spec (writes) and Verify (checks), plain code.

A hit is the refused name, or another name it goes by, as whole words: case and simple plurals do not matter. A sentence
that says the thing is NOT there ("no comments", "comments are not included") is not a hit, so a screen may state the
rule. The words that say "not there" are data (``data/refused.yaml``).

A word alone cannot tell the refused thing from something the person chose that has the same word in its name. Who knows
what was chosen asks with ``same_name`` (is it the thing itself?) and ``without`` (is the word still there when the
person's own phrases are left out?).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import regex
import yaml

_DATA = Path(__file__).parent / "data" / "refused.yaml"
# the vowel signs of Indian scripts are marks, not letters: they belong to the word
_WORD = regex.compile(r"[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)?")
_WORD_OR_COMMA = regex.compile(rf"{_WORD.pattern}|[,،]")


@dataclass(frozen=True)
class _Words:
    before: frozenset[str]
    window: int
    breaks: frozenset[str]
    after: tuple[tuple[str, ...], ...]
    nobody: tuple[tuple[str, ...], ...]
    exceptions: tuple[tuple[str, ...], ...]
    except_window: int
    except_ends: frozenset[str]
    articles: frozenset[str]


@cache
def _words() -> _Words:
    raw = yaml.safe_load(_DATA.read_text(encoding="utf-8"))

    def phrases(key: str) -> tuple[tuple[str, ...], ...]:
        return tuple(dict.fromkeys(tuple(words_of(p)) for p in raw[key]))

    return _Words(
        before=frozenset(raw["negation_before"]),
        window=int(raw["window"]),
        breaks=frozenset(raw["breaks"]),
        after=phrases("negation_after"),
        nobody=phrases("nobody"),
        exceptions=phrases("except"),
        except_window=int(raw["except_window"]),
        except_ends=frozenset(raw["except_ends"]),
        articles=frozenset(raw["articles"]),
    )


def singular(word: str) -> str:
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 4 and word.endswith(("ses", "xes", "zes", "ches", "shes")):
        return word[:-2]
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def words_of(text: str) -> list[str]:
    """Lower-case words, apostrophes unified. Keys like ``add_comment`` split into their words."""
    return [w.replace("’", "'").casefold() for w in _WORD.findall(text or "")]


def _clauses(text: str) -> list[str]:
    return [c for c in regex.split(r"[.;:!?।\n]+", text or "") if c.strip()]


def _ends_with(words: list[str], phrases: tuple[tuple[str, ...], ...]) -> int:
    """How many words of the longest phrase ``words`` ends with; 0 when with none."""
    return max((len(p) for p in phrases if tuple(words[-len(p) :]) == p), default=0)


def _said_no_before(words: list[str], cfg: _Words) -> bool:
    """Whether what stands before a name says that it is not there. ``words`` may hold commas."""
    plain = [w for w in words if w not in ",،"]
    for n in range(1, min(cfg.window, len(plain)) + 1):
        if plain[-n] in cfg.breaks:
            break
        if plain[-n] in cfg.before:
            return True
    # "no one" is one word that is written as two: it may stand one word further away
    head = plain[: len(plain) - cfg.window + 1] if len(plain) >= cfg.window else []
    near = plain[len(head) :]
    if not cfg.breaks.intersection(near) and _ends_with(head, cfg.nobody):
        return True
    # "nobody but the owner sees the map"
    for i in range(len(words) - 1, max(-1, len(words) - 2 - cfg.except_window), -1):
        size = _ends_with(words[: i + 1], cfg.exceptions)
        if size and _ends_with(words[: i + 1 - size], cfg.nobody):
            return any(w not in cfg.articles for w in words[i + 1 :])
        if words[i] in ",،" or words[i] in cfg.except_ends:
            return False
    return False


def mentions(text: str, name: str) -> bool:
    """True when ``text`` brings ``name`` back: says it, and does not say it is left out."""
    want = [singular(w) for w in words_of(name)]
    if not want:
        return False
    cfg = _words()
    for clause in _clauses(text):
        tokens = [
            w.replace("’", "'").casefold() for w in _WORD_OR_COMMA.findall(clause)
        ]  # with the commas
        places = [n for n, w in enumerate(tokens) if w not in ",،"]
        words = [tokens[n] for n in places]
        single = [singular(w) for w in words]
        for i in range(len(words) - len(want) + 1):
            if single[i : i + len(want)] != want:
                continue
            tail = words[i + len(want) :]
            if _said_no_before(tokens[: places[i]], cfg):
                continue
            if any(tuple(tail[: len(p)]) == p for p in cfg.after):
                continue
            return True
    return False


def same_name(one: str, other: str) -> bool:
    """Whether two names are one and the same: every word, but for case, a simple plural and an article."""
    skip = _words().articles
    a, b = ([singular(w) for w in words_of(x) if w not in skip] for x in (one, other))
    return bool(a) and a == b


def without(text: str, phrases: Iterable[str]) -> str:
    """``text`` with each of the phrases replaced by a mark that is no word anybody looks for."""
    for phrase in phrases:
        words = [regex.escape(w).replace("'", "['’]") for w in words_of(phrase)]
        if words:
            edge = r"[\p{L}\p{M}\p{N}]"
            text = regex.sub(
                rf"(?<!{edge}){r'[^\p{L}\p{M}\p{N}]+'.join(words)}(?!{edge})",
                " _0_ ",
                text,
                flags=regex.IGNORECASE,
            )
    return text


def first_mentioned(text: str, names: Iterable[str]) -> str | None:
    return next((n for n in names if mentions(text, n)), None)


@dataclass(frozen=True)
class Hit:
    where: str
    name: str
    text: str


def find(texts: Mapping[str, str], names: Iterable[str]) -> list[Hit]:
    """Every ``where -> text`` that brings a refused name back, in the order of ``texts``."""
    wanted = [n for n in names if n.strip()]
    if not wanted:
        return []
    out: list[Hit] = []
    for where, text in texts.items():
        name = first_mentioned(text, wanted)
        if name is not None:
            out.append(Hit(where, name, text))
    return out


__all__ = ["Hit", "find", "first_mentioned", "mentions", "same_name", "without", "words_of"]
