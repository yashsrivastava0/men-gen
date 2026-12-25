"""Check 6, second part: a sentence that a decision fixes word for word stands in the finished book.

One order decides "after signing in the screen says “Nothing is ordered yet. Please touch Send order.”", another order
writes that screen, and nobody notices when the sentence is lost between them. Code can: it looks for something close to
these words anywhere in the sheets, the messages and the behaviour everywhere."""

from __future__ import annotations

import re
from collections.abc import Iterator
from difflib import SequenceMatcher
from typing import Any

from .book import Book
from .checking import Finding

CLOSE = 0.7  # share of the words, in their order, from which on a sentence counts as the same with other words around it
LEAST = 4  # shorter sentences ("Try again.") say nothing about where they come from
_QUOTE = re.compile(r"“([^”]+)”|\"([^\"]+)\"")
_ENDS = re.compile(r"(?<=[.!?])\s+")
_CUT = re.compile(r"[“”\"\n]|(?<=[.!?:;])\s+")
_DENIED = re.compile(r"\b(?:not|never|no longer|instead of|without)\b[^.“”]{0,40}$", re.I)


def _words(text: str) -> list[str]:
    return re.findall(r"[^\W\d_]+", re.sub(r"\{[^}]*\}", " ", text).casefold())


def _strings(value: Any) -> Iterator[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for v in value.values():
            yield from _strings(v)
    elif isinstance(value, list):
        for v in value:
            yield from _strings(v)


def _fixed(decision: str) -> Iterator[str]:
    """The whole sentences a decision quotes, but not those it forbids."""
    for m in _QUOTE.finditer(decision):
        if _DENIED.search(decision[: m.start()]):
            continue
        for one in _ENDS.split((m[1] or m[2]).strip()):
            if one.endswith((".", "!", "?")) and len(_words(one)) >= LEAST:
                yield one


def _stands(words: list[str], book_says: list[list[str]]) -> bool:
    mine = set(words)
    for said in book_says:
        if len(mine & set(said)) >= CLOSE * len(mine) / 2:
            if SequenceMatcher(None, words, said, autojunk=False).ratio() >= CLOSE:
                return True
            # the sentence may stand inside a longer one
            if " ".join(words) in " ".join(said):
                return True
    return False


def lost_words(book: Book) -> list[Finding]:
    written = {w.id for w in book.works}
    messages = {m.id for m in book.messages}
    records = [*book.works, *book.messages, *book.everywhere, *book.words]
    said: list[list[str]] = []
    out: list[Finding] = []
    for d in book.decisions:
        about = [s for s in d.about if s.startswith("SCR-")]
        if not about or not written.issuperset(about):
            continue  # it may stand on a screen that has no sheet yet
        push = next((m for m in d.about if m in messages), "")
        for sentence in _fixed(d.decision):
            if not said:
                texts = (x for r in records for x in _strings(r.model_dump(mode="json")))
                said = [
                    w for w in (_words(p) for x in dict.fromkeys(texts) for p in _CUT.split(x)) if w
                ]
            if _stands(_words(sentence), said):
                continue
            what = f"{d.id} decides that the app says “{sentence}”, but this sentence stands on no screen and in no message."  # fmt: skip
            fix = "Give it a piece and the moment when it stands here, or say in closed on which other screen it belongs."  # fmt: skip
            order = f"screen_works:{about[0]}"
            if push:
                fix, order = "Write the message as it was decided.", f"messages:{push}"
            out.append(Finding(check=6, where=push or about[0], what=what, fix=fix, order=order))
    return out
