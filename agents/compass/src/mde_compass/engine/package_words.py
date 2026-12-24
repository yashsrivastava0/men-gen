"""Part 14 of the package: the person's own words, collected by code (D-285).

Every message, every answer with what was asked, every quote out of a document and every change on the approval page, word
for word. The numbers are stable: a sentence that was there before keeps its number, a new one gets the next one, a number
is never given twice. No model writes or shortens anything here.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass, field

from mde_compass.domain.claims import Chunk, Claim
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.package import PACKAGE_ID_RE, Package, UserWords, package_id
from mde_compass.engine.context_pack import answer_text
from mde_compass.engine.package_text import fact_words, fold, t
from mde_compass.engine.package_walk import look_words

CHOICES = ("first", "later", "no")
DOCUMENT_CHARS = 120_000
"""So much of the documents is taken line by line. What is over that comes in through the statements the reader found."""
LINE_CHARS = 300  # a longer paragraph is divided at the ends of its sentences
_BULLET = re.compile(r"^\s*(?:[-*+•]|\d+[.)])\s+")
_SENTENCE_END = re.compile(r"(?<=[.!?।])\s+")


@dataclass(frozen=True)
class Talk:
    """What was said, as the session keeps it."""

    messages: Sequence[tuple[str, str]] = ()  # (turn id, what the person typed), in order
    qa: Sequence[QaRecord] = ()
    claims: Sequence[Claim] = ()  # statements read from a document
    changes: Sequence[UserWords] = field(default=())  # said on the approval page, kept as they are
    language: str = "en"


def choices_line(qa: QaRecord, lang: str) -> str:
    """The answer to the feature card as one readable line: what comes first, what later, what not."""
    if not isinstance(qa.answer, dict):
        return ""
    label = {o.id: o.label for o in qa.card.options}
    rows: list[str] = []
    for choice in CHOICES:
        names = [label.get(k, k) for k, v in qa.answer.items() if v == choice]
        if names:
            rows.append(t(lang, f"words.{choice}", names=", ".join(names)))
    return " ".join(rows)


def said_text(qa: QaRecord, lang: str) -> str:
    """An answer in the person's words, or the words on the button they touched."""
    if qa.status != "answered":
        return ""
    if qa.card.type == "features" and isinstance(qa.answer, dict):
        own = (qa.custom_text or "").strip()
        return " ".join(x for x in (choices_line(qa, lang), own) if x)
    return answer_text(qa).strip()


def _in_lines(paragraph: str) -> list[str]:
    out: list[str] = []
    for piece in _SENTENCE_END.split(paragraph) if len(paragraph) > LINE_CHARS else [paragraph]:
        if out and len(out[-1]) + len(piece) < LINE_CHARS:
            out[-1] = f"{out[-1]} {piece}"
        else:
            out.append(piece)
    return out


def keep_document(pack: Package, chunks: Sequence[Chunk], headings: Sequence[str]) -> int:
    """Every line of a document becomes one of the person's sentences, with the heading it stands under. So nothing is
    lost that the reader of the document did not notice. Returns how many letters did not fit."""
    titles = {h.strip() for h in headings}
    room = DOCUMENT_CHARS - sum(len(u.text) for u in pack.words if u.origin == "document")
    heading, over = "", 0
    seen = {(u.asked, u.text) for u in pack.words if u.origin == "document"}
    for chunk in chunks:
        for raw in chunk.text.split("\n"):
            line = _BULLET.sub("", raw).replace("**", "").strip()
            if raw.strip() in titles:
                heading = raw.strip()
                continue
            for text in _in_lines(line) if line else []:
                if (heading, text) in seen:  # the head of a table is repeated in every part
                    continue
                if room < len(text):
                    room, over = 0, over + len(text)
                    continue
                room -= len(text)
                seen.add((heading, text))
                pack.words.append(
                    UserWords(
                        id=pack.new_id("U"),
                        asked=heading,
                        text=text,
                        origin="document",
                        source=chunk.source_id,
                    )
                )
    return over


def document_text(pack: Package | None) -> str:
    """The documents as they were read, heading by heading: for the calls that must not ask what stands there."""
    rows: list[str] = []
    heading = ""
    for u in pack.words if pack else []:
        if u.origin != "document":
            continue
        if u.asked != heading:
            heading = u.asked
            rows.append(f"[{heading}]")
        rows.append(u.text)
    return "\n".join(rows)


def collect_words(talk: Talk, previous: Package | None = None) -> list[UserWords]:
    """Part 14, in the order it was said."""
    rows: list[UserWords] = []
    lang = talk.language
    typed: set[str] = set()
    answers: list[UserWords] = []
    for qa in talk.qa:
        text = said_text(qa, lang)
        if not text:
            continue
        typed |= {fold(text), fold(qa.custom_text or "")}
        if isinstance(qa.answer, str):
            typed.add(fold(qa.answer))
        answers.append(
            UserWords(
                id="U00",
                asked=qa.card.question.strip(),
                text=text,
                origin="answer",
                source=qa.card_id,
            )
        )
    kept = [u for u in previous.words if u.origin == "document"] if previous else []
    messages: list[UserWords] = []
    for source, raw in talk.messages:
        text = raw.strip()
        # an answer that was typed into the talk stands once, with its question
        if not text or fold(text) in typed:
            continue
        # a long text that was typed or pasted is read as a document: its lines stand there already
        if kept and 2 * sum(len(u.text) for u in kept if u.text in text) > len(text):
            text = _beside(text, kept)
            if not text:
                continue
        empty = " ".join(text.casefold().split()).strip(" .!") in fact_words().empty_answers
        messages.append(
            UserWords(
                id="U00",
                text=text,
                origin="message",
                source=source,
                no_place=t(lang, "words.nothing_in_it") if empty else "",
            )
        )
    documents = kept + [
        UserWords(
            id="U00",
            asked=c.statement.pointer,
            text=(c.statement.quote or c.statement.text).strip(),
            origin="document",
            source=c.source_id,
        )
        for c in talk.claims
        if c.status not in ("duplicate", "ignored")
        and (c.statement.quote or c.statement.text).strip()
        and not any(_same(c.statement.quote, u.text) for u in kept)
    ]
    rows = [*messages[:1], *documents, *answers, *messages[1:]]
    old = list(previous.words) if previous else []
    cited = _cited(previous) if previous else set[str]()
    rows += [*talk.changes, *(u for u in old if u.origin == "change" or u.id in cited)]
    return _number(rows, old, (previous.last.get("U", 0) if previous else 0))


def _beside(text: str, kept: Sequence[UserWords]) -> str:
    """What a message says beside the lines of the document it repeats."""
    known = {fold(x) for u in kept for x in (u.text, u.asked) if x}
    quoted = sorted((u.text for u in kept if len(u.text) > 20), key=len, reverse=True)
    rows: list[str] = []
    for raw in text.split("\n"):
        line = _BULLET.sub("", raw).replace("**", "").strip()
        own: list[str] = []
        for piece in _in_lines(line) if line else []:
            if fold(piece) in known:
                continue
            for q in quoted:
                piece = piece.replace(q, " ")
            piece = " ".join(piece.split()).strip(" \"'“”„«»")
            if len(piece.split()) > 1:
                own.append(piece)
        if own:
            rows.append(" ".join(own))
    return "\n".join(rows)


def _same(quote: str, line: str) -> bool:
    """Whether a statement the reader found is (a part of) a line we have, or the line a part of it."""
    a, b = fold(quote), fold(line)
    return bool(a and b) and (a in b or (len(b) > 20 and b in a))


def _cited(pack: Package) -> set[str]:
    """What the person's decisions point to: a sentence noted during the talk is not dropped under them."""
    return {w for r in (*pack.features, *pack.not_included) for w in r.words} | look_words(
        pack.look
    )


def _key(u: UserWords) -> tuple[str, str, str]:
    """An answer is recognised by its question: given again, it keeps its number (as ``feature_card.word_for`` does).
    A line of a document is recognised with its heading, everything else by its text."""
    if u.origin == "answer" and u.source:
        return (u.origin, u.source, "")
    under = fold(u.asked) if u.origin in ("change", "document") else ""
    return (u.origin, under, fold(u.text) or u.text.strip())


def _number(rows: Sequence[UserWords], old: Sequence[UserWords], last: int) -> list[UserWords]:
    known = {_key(u): u for u in reversed(old)}
    top = max([last, *(int(m["n"]) for u in old if (m := PACKAGE_ID_RE.match(u.id)))], default=0)
    out: dict[tuple[str, str, str], UserWords] = {}
    for u in rows:
        key = _key(u)
        if key in out:
            continue
        before = known.get(key)
        if before is None:
            top += 1
        out[key] = u.model_copy(update={"id": before.id if before else package_id("U", top)})
    return sorted(out.values(), key=lambda u: int(u.id[1:]))


__all__ = ["Talk", "choices_line", "collect_words", "document_text", "keep_document", "said_text"]
