"""A question TO us in an answer box ("what do you mean?", "what does that cost?").

The person may always ask back (prompt 14, 3.1). What they ask is never their answer: it is not stored, it settles
nothing and it reaches neither the Brief nor the package. ``read_box`` parts a box into what answers and what asks;
``InterviewController`` and ``PackageTalk`` explain or answer once and leave the question open. The phrases are data
(``checklist.yaml``, ``asks_us``). What no phrase and no word order shows is left to the reading of the model: a reading
with the intent of a question and nothing the person states (``asks_only``) counts the same.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache
from typing import Literal

from mde_compass.catalog.checklist import checklist
from mde_compass.engine.language import contains_phrase, normalize
from mde_compass.engine.ports import TurnUnderstanding
from mde_compass.engine.router import load_phrases, strip_fillers

BackKind = Literal["explain", "why", "answer", "dont_know"]
_SENTENCE = re.compile(r"(?<=[.!?।])\s+|\n+")
_OPENING = re.compile(r"^(?:(?:ok|okay|hm+|well|sorry|hi|hello|hey|and|but|so|aur|lekin)\s+)+")
# English shows a question by the order of its words: "how long will", "which one is", "what does that"
_TURNED = re.compile(
    r"^(?:what|why|how|which|when|where|who|whose)(?: \w+){0,2}? "
    r"(?:is|are|do|does|did|will|would|can|could|should|has|have)\b"
    r"|^(?:whats|whys|hows|whos|wheres|whens)\b"
)
MORE_WORDS = 6  # after the phrase it begins with
MORE_AFTER_A_STATEMENT = 3  # "I do not understand the question", but not "... so nobody pays"
QUESTION_WORDS = 14
ASKING = frozenset({"question", "price_or_time", "tech_choice", "off_topic"})


@dataclass(frozen=True)
class Box:
    """What a box says: ``answer`` is their own words without what they ask, ``asked`` what they ask us."""

    answer: str
    asked: str = ""
    kind: BackKind = "answer"

    @property
    def only_asks(self) -> bool:
        return bool(self.asked) and not self.answer


@dataclass(frozen=True)
class _Phrase:
    words: str
    kind: BackKind
    alone: bool  # it counts only as the whole sentence


@lru_cache(maxsize=1)
def _phrases() -> tuple[_Phrase, ...]:
    """Every phrase with its kind, the longest first."""
    data, control = checklist().asks_us, load_phrases().intents
    found: dict[str, _Phrase] = {}
    kinds: tuple[tuple[tuple[str, ...], BackKind], ...] = (
        (data.explain, "explain"),
        (data.why, "why"),
        (data.answer, "answer"),
    )
    for phrases, kind in kinds:
        for phrase in phrases:
            words = normalize(phrase)
            found.setdefault(words, _Phrase(words, kind, phrase.endswith("?")))
    for words in control["explain"]:
        found.setdefault(words, _Phrase(words, "explain", " " not in words))
    return tuple(sorted(found.values(), key=lambda p: -len(p.words)))


def _begins(norm: str, phrases: tuple[str, ...]) -> bool:
    return any(norm == p or norm.startswith(p + " ") for p in map(normalize, phrases))


def _kind(sentence: str, *, wants_words: bool) -> BackKind | None:
    """Does this sentence only ask us something? None when it says something about the app."""
    norm = _OPENING.sub("", normalize(sentence))
    core = strip_fillers(norm)
    marked = sentence.rstrip().endswith("?")
    if not core:
        return "explain" if marked and not normalize(sentence) else None  # "??"
    data = checklist().asks_us
    if _begins(core, data.proposes):
        return None
    if core in load_phrases().intents["dont_know"]:
        return "dont_know"
    for phrase in _phrases():
        if phrase.words in (core, norm):
            return phrase.kind
        if phrase.alone or not core.startswith(phrase.words + " ") or "," in sentence:
            continue
        long = len(phrase.words.split())
        more = len(core.split()) - long
        if marked and more <= MORE_WORDS:
            return phrase.kind
        to_us = "you" in phrase.words.split()  # "can you explain that to me in other words"
        if not marked and long > 2 and more <= (MORE_WORDS if to_us else MORE_AFTER_A_STATEMENT):
            return phrase.kind
    if not marked or wants_words or len(core.split()) > QUESTION_WORDS:
        return None
    if _TURNED.search(core) or any(w in core.split() for w in map(normalize, data.asks_with)):
        return "answer"
    return None


def read_box(text: str | None, question: str = "") -> Box:
    """Part what they wrote under ``question`` into their answer and what they ask us."""
    whole = (text or "").strip()
    norm = normalize(question)
    wants = any(contains_phrase(norm, normalize(w)) for w in checklist().asks_us.wants_words)
    keep: list[str] = []
    asked: list[tuple[str, BackKind]] = []
    for sentence in (s.strip() for s in _SENTENCE.split(whole)):
        if not sentence:
            continue
        kind = _kind(sentence, wants_words=wants)
        if kind is None:
            keep.append(sentence)
        else:
            asked.append((sentence, kind))
    if not asked:
        return Box(whole)
    kinds = {k for _, k in asked}
    first: BackKind = next(k for k in ("explain", "why", "answer", "dont_know") if k in kinds)
    if keep and kinds == {"dont_know"}:  # "Not sure. Maybe two days." is an answer, in their words
        return Box(whole)
    return Box(" ".join(keep), " ".join(s for s, _ in asked), first)


def asks_only(understood: TurnUnderstanding) -> bool:
    """The model read a question to us, and nothing that the person states."""
    return (
        understood.intent in ASKING
        and not understood.facts
        and not understood.slot_updates
        and not understood.references
    )


__all__ = ["BackKind", "Box", "asks_only", "read_box"]
