"""What the talk settled already, so that nothing is asked twice: which sentence of the person answers a line of the
checklist, and whether an open question has its answer in their words. Pure functions; the words stand in
``catalog/checklist.yaml`` and ``catalog/package_words.yaml``. No kind of app is known here."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from functools import lru_cache

from mde_compass.catalog.checklist import Line, checklist
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_words import package_words
from mde_compass.catalog.structure_patterns import words_of
from mde_compass.domain.package import UserWords
from mde_compass.engine.package_words import denies, fold, numbers_in
from mde_compass.engine.question_lines import refused_things
from mde_compass.engine.terms import extract_terms, stem

_QUOTED = re.compile(r"“[^”]*”|«[^»]*»|\"[^\"]*\"")
_SENTENCE = re.compile(r"(?<=[.!?।])\s+")
_CLAUSE = re.compile(r"[.,;:!?।\n]+")
_LINE_ID = re.compile(r"N\d{2}\b")
SAID = "said"
LEFT_TO_US = "usual"  # a question that was asked, and the person let us decide
ALIKE = 0.6


@dataclass(frozen=True)
class Answered:
    """One line of the checklist with the person's sentence that answers it."""

    text: str
    words: tuple[str, ...]


def line_id(line: str) -> str:
    """ "N08 How money moves" is the line N08."""
    m = _LINE_ID.match(line.strip())
    return m.group(0) if m else ""


def _forms(text: str) -> str:
    return f" {' '.join(stem(w.removesuffix('s')) for w in words_of(text))} "


def _hit(text: str, phrases: Iterable[str]) -> bool:
    """Whole words, whatever their ending: "payments" holds "payment", "feel" does not hold "fee"."""
    words = _forms(text)
    return any(_forms(p) in words for p in phrases)


def says_none(text: str) -> bool:
    """ "Never, nobody pays": the answer begins with a no. A number makes it a rule."""
    first = next((x for x in _CLAUSE.split(text) if x.strip()), "")
    return denies(first) and not numbers_in(text)


def _outright(line: Line | None, text: str) -> bool:
    """The sentence settles the line without having been asked."""
    if line is None or not line.settles:
        return False
    return _hit(text, line.settles) or any(_hit(t, line.cues) for t in refused_things([text]))


def is_none(line: str, text: str) -> bool:
    return says_none(text) or _outright(checklist().line(line), text)


def answer_to(
    line: str, text: str, user_words: Sequence[UserWords], given: Sequence[str] = ()
) -> Answered | None:
    """The sentences that answer a line. ``given``: their ids, when the caller knows them. Else the answers that
    ``text`` repeats (several stand with " / " between them), then the sentence that settles or names it."""
    found = [w for w in user_words if w.id in given]
    if not found:
        parts = {fold(p) for p in (text, *text.split(" / ")) if fold(p)}
        by_text: dict[str, UserWords] = {}
        for (
            w
        ) in user_words:  # an answer to a question before a sentence that happens to be the same
            key = fold(w.answer)
            if key in parts and (w.asked or key not in by_text):
                by_text[key] = w
        found = list(by_text.values())
    if not found:
        about = checklist().line(line)
        free = [w for w in user_words if not w.asked]
        found = [w for w in free if _outright(about, w.answer)][:1]
        found = found or [w for w in free if about and about.cues and _hit(w.answer, about.cues)]
        found = found[:1]
    if not found:
        return None
    answers = " / ".join(dict.fromkeys(" ".join(w.answer.split()) for w in found))
    return Answered(text=answers, words=tuple(w.id for w in found))


@lru_cache(maxsize=1)
def _page_headings() -> tuple[str, ...]:
    """What stands in front of a line that was changed on the page, in every language."""
    texts = (t.get("package.page.from_page", "") for t in load_catalog().strings.values())
    return tuple(head for t in texts if (head := t.partition("{line}")[0].strip()))


def from_page(w: UserWords) -> bool:
    """Whether they wrote it over a line of the page: then ``asked`` holds our heading with the old line."""
    return w.asked.strip().startswith(_page_headings())


def written_later(w: UserWords) -> bool:
    """Whether they wrote it on the page, so after the whole talk: it came with an event of its own, not with a first
    message, a card (Q-###) or a document (FCT-###)."""
    return bool(w.ref) and w.ref != "message" and not re.fullmatch(r"[A-Z]+-\d+", w.ref)


def as_said(w: UserWords) -> str:
    """The sentence as it is; an answer only makes sense behind its question. What they wrote over a line of the page
    stands alone: the old line is not theirs."""
    return " ".join((w.answer if from_page(w) else f"{w.asked} {w.answer}").split())


def is_heading(text: str) -> bool:
    """A title from a list ("Wanted in the first version.") asks for nothing by itself."""
    return fold(text) in {fold(x) for x in package_words().headings}


def speaks_about(line: str, words: Sequence[UserWords]) -> bool:
    """Whether these sentences, with what was asked, say something about a line of the checklist. One question can serve
    several lines, and an answer about a broken thing says nothing about who pays whom."""
    about = checklist().line(line)
    if about is None or not about.cues:
        return True
    text = " ".join(as_said(w) for w in words)
    return _hit(text, about.cues) or _outright(about, text)


def asks_amount(question: str) -> bool:
    return _hit(question, package_words().amounts)


def _about(text: str) -> set[str]:
    return {stem(t) for t in extract_terms(_QUOTED.sub(" ", text))}


def already_answered(question: str, user_words: Iterable[UserWords]) -> str:
    """The id of the sentence that answers the question already, or "". Careful: a question that goes further ("how
    much", when they only said that somebody pays) stays."""
    wanted = _about(question)
    for w in user_words:
        if not w.answer.strip():
            continue
        if w.asked:
            if fold(w.asked) == fold(question):
                return w.id
            asked = _about(w.asked)
            # "Somebody starts to use it. When do they pay?": the question itself is the last sentence
            last = _about(_SENTENCE.split(w.asked.strip())[-1]) or asked
            if not wanted & asked:
                continue
            if says_none(w.answer) and wanted <= asked | _about(w.answer):
                return w.id
            if asks_amount(question) and not asks_amount(w.asked):
                continue
            if max(len(wanted & x) / len(wanted | x) for x in (asked, last)) >= ALIKE:
                return w.id
        else:
            for line in checklist().lines:
                if line.settles and _hit(question, line.cues) and _outright(line, w.answer):
                    return w.id
    return ""


__all__ = [
    "LEFT_TO_US",
    "SAID",
    "Answered",
    "already_answered",
    "answer_to",
    "as_said",
    "asks_amount",
    "from_page",
    "is_heading",
    "is_none",
    "line_id",
    "says_none",
    "speaks_about",
    "written_later",
]
