"""Every text the app shows, with a key minted by code from the record it belongs to (``order_check.send_order.price_changed``).

The writers of the screens draft the texts in the app's first language; :func:`texts_of` collects them. The words call gives
them one voice and translates them; ``book.words`` then holds every text in every language.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections.abc import Iterable
from typing import Any, NamedTuple

from .book import Book
from .works import OpenPoint, Word

_PLACEHOLDER = re.compile(r"\{([^{}\s]+)\}")
_FIGURE = re.compile(r"\d+(?:[.,\u066b\u066c]\d+)*")
_NUMBER_OF_A_RECORD = re.compile(r"(?<![\w-])[A-Z]{3,4}-\d+")


def placeholders(text: str) -> list[str]:
    return sorted(_PLACEHOLDER.findall(text))


def figures(text: str) -> list[str]:
    """The numbers of a text, whatever digits and separators the language writes them with."""
    plain = "".join(str(unicodedata.decimal(c, c)) if c.isdecimal() else c for c in text)
    plain = _NUMBER_OF_A_RECORD.sub(" ", _PLACEHOLDER.sub(" ", plain))
    return sorted(re.sub(r"\D", "", n) for n in _FIGURE.findall(plain))


def snake(name: str) -> str:
    out = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name.strip())
    return "_".join(re.findall(r"\w+", out.casefold()))


def message_key(message_id: str) -> str:
    return f"message.{message_id.lower().replace('-', '_')}"


def permission_key(ability: str) -> str:
    return f"permission.{snake(ability)}"


def kind_of(key: str, book: Book) -> str:
    """What sort of text a key stands for, for the writer of the words and for the length of a button."""
    head = key.split(".")
    if head[0] in ("message", "permission", "main_place"):
        return head[0]
    if len(head) == 3 and head[1] == "state":
        return "state"
    if key.endswith(".title"):
        return "title"
    actions = {f"{_route(book, a.id.partition('.')[0])}.{a.id.rsplit('.', 1)[-1]}" for w in book.works for a in w.actions}  # fmt: skip
    return "button" if key in actions else "text"


def _route(book: Book, screen: str) -> str:
    r = next((x for x in book.routes if x.id == screen), None)
    return r.name if r and r.name else snake(screen.replace("-", "_"))


def _last(number: str) -> str:
    return number.rsplit(".", 1)[-1]


class Place(NamedTuple):
    """Where one text of the app stands in the records: ``setattr(record, field, text)`` puts another wording there."""

    key: str
    text: str
    where: str
    record: Any
    field: str


def places(book: Book) -> list[Place]:
    """Every text a person reads, in the order of the book, as the records hold it. Keys are unique."""
    out: list[Place] = []
    used: set[str] = set()

    def add(key: str, record: Any, field: str, where: str) -> None:
        text = getattr(record, field).strip() if record is not None else ""
        if not text:
            return
        unique, n = key, 2
        while unique in used:
            unique, n = f"{key}_{n}", n + 1
        used.add(unique)
        out.append(Place(unique, text, where, record, field))

    briefs = {b.id: b for b in book.briefs}
    for w in book.works:
        screen = _route(book, w.id)
        add(f"{screen}.title", briefs.get(w.id), "name", w.id)
        for p in w.parts:
            add(f"{screen}.{_last(p.id)}", p, "says", p.id)
        for i in w.inputs:
            add(f"{screen}.{_last(i.id)}.label", i, "what", i.id)
            add(f"{screen}.{_last(i.id)}.wrong", i, "when_wrong", i.id)
        for a in w.actions:
            key = f"{screen}.{_last(a.id)}"
            add(key, a, "label", a.id)
            add(f"{key}.done", a, "says", a.id)
            for n, check in enumerate(a.works_when, 1):
                add(f"{key}.not_{n}", check, "says_otherwise", a.id)
            for f in a.failures:
                add(f"{key}.{_last(f.id)}", f, "says", f.id)
        for m in w.moments:
            add(f"{screen}.moment.{_last(m.id)}", m, "says", m.id)
    for r in book.routes:
        if r.main_place and book.in_scope(r.id):
            add(f"main_place.{r.name}", briefs.get(r.id), "name", r.id)
    for t in book.things:
        for s in t.states:
            add(f"{snake(t.name)}.state.{s.name}", s, "label", s.id)
    for msg in book.messages:
        add(message_key(msg.id), msg, "text", msg.id)
        add(f"{message_key(msg.id)}.switch", msg, "switch", msg.id)
    for part in book.phone:
        add(permission_key(part.ability), part, "asks_with", part.id)
    return out


def texts_of(book: Book) -> list[Word]:
    """The texts as the writers drafted them, in the app's first language."""
    lang = book.meta.language
    return [Word(key=p.key, language=lang, text=p.text, where=p.where) for p in places(book)]


def with_words(book: Book) -> Book:
    """The book as it is printed: every text in its final wording, so a sheet and ``words/<language>.json`` say the same.
    The name of a screen stays: it is also how the package and the paths call it."""
    final = {w.key: w.text for w in book.words if w.language == book.meta.language}
    if not final:
        return book
    out = book.model_copy(deep=True)
    for p in places(out):
        text = final.get(p.key)
        if text and p.field != "name":
            setattr(p.record, p.field, text)
    return out


def words_json(book: Book, language: str) -> str:
    """``words/<language>.json``: key -> text, sorted by key."""
    data = {w.key: w.text for w in book.words if w.language == language}
    return json.dumps(dict(sorted(data.items())), ensure_ascii=False, indent=1) + "\n"


def page_points(book: Book, most: int) -> list[OpenPoint]:
    """The open points the page of the second yes asks: unanswered, the expensive ones first, at most ``most``."""
    waiting = [p for p in book.open_points if not p.answer]
    return sorted(waiting, key=lambda p: (not p.expensive, p.id))[:most]


def missing_keys(book: Book, keys: Iterable[str], language: str) -> list[str]:
    have = {w.key for w in book.words if w.language == language}
    return [k for k in keys if k not in have]
