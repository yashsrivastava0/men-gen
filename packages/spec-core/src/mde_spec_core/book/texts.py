"""Every text the app shows, with a key minted by code from the record it belongs to (``order_check.send_order.price_changed``).

The writers of the screens draft the texts in the app's first language; :func:`texts_of` collects them. The words call gives
them one voice and translates them; ``book.words`` then holds every text in every language.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections.abc import Iterable
from typing import Any, NamedTuple, TypeVar

from pydantic import BaseModel

from .book import Book
from .screens import Input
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
    key = re.sub(r"\.(one|other)$", "", key)  # the two forms of a counted text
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


# ----------------------------------------------------------------------------------------- words inside a note
_END = ".!?…。！？؟۔।"
_NAMED = re.compile(r"(?:\b(?:named|called|label|words?|asked as|read as)\b[:\s]*|^)$", re.I)
# what a person reads can stand inside a note: "The row stays: “We do not know yet whether this was saved.”"
_NOTES: dict[str, tuple[tuple[str, str], ...]] = {
    "parts": (("missing", "missing"), ("format", "reads")),
    "actions": (
        ("danger", "asks"),
        ("second_press", "again"),
        ("locked", "waiting"),
        ("changes", "after"),
        ("no_internet", "no_internet"),
        ("answer_lost", "answer_lost"),
    ),
    "failures": (("kept", "then"), ("next", "then")),
    "moments": (("happens", "also"), ("can_do", "also")),
}
_SHORT = ("danger", "locked")  # "Yes, cancel it" and "Your order is being sent" have no full stop


def quotes(text: str) -> list[tuple[int, str]]:
    """Every “…” of a note with its place; one inside another belongs to the outer one."""
    out: list[tuple[int, str]] = []
    depth = start = 0
    for n, c in enumerate(text):
        if c == "“":
            start, depth = (n if depth == 0 else start), depth + 1
        elif c == "”" and depth:
            depth -= 1
            if depth == 0:
                out.append((start, text[start + 1 : n].strip()))
    return out


def told(text: str, field: str = "") -> list[str]:
    """The sentences a person reads among the “…” of a note. A format shows examples: what holds a figure there is one."""
    out: list[str] = []
    for _, said in quotes(text):
        whole = said[-1:] in _END or field in _SHORT
        example = field == "format" and figures(said)
        if whole and not example and "…" not in said and speaks(said):
            out.append(said)
    return out


def spoken(text: str) -> re.Pattern[str]:
    """What "Ordered for {day} morning" looks like with a value in it."""
    return re.compile(".+?".join(map(re.escape, _PLACEHOLDER.sub("\0", text).split("\0"))))


def speaks(text: str) -> bool:
    """Has words of its own, not only values."""
    return any(c.isalpha() for c in _PLACEHOLDER.sub("", text))


def label_of(i: Input) -> str:
    """The words of an input: its label, else what the note calls it (“My name”)."""
    if i.label.strip():
        return i.label.strip()
    first = next(iter(quotes(i.what)), None)
    return first[1] if first and _NAMED.search(i.what[: first[0]].rstrip(" :,")) else ""


def _last(number: str) -> str:
    return number.rsplit(".", 1)[-1]


class Place(NamedTuple):
    """Where one text of the app stands in the records: ``setattr(record, field, text)`` puts another wording there. Without
    a ``field`` it stands in “…” inside a note. ``first`` above 0: one of several under this key, not numbered yet; 1 counts
    from ``_1``, 2 leaves the first one without a number."""

    key: str
    text: str
    where: str
    record: Any
    field: str
    first: int = 0


def _numbered(found: list[Place], worded: Iterable[Word]) -> list[Place]:
    """Texts that have only a number of their own keep the one under which they were worded, also when another one
    comes in before them; a new one takes the first number that is free."""
    known = {(w.where, w.draft): w.key for w in worded if w.draft}

    def own(p: Place) -> str:
        key = known.get((p.where, p.text), "")
        return key if re.fullmatch(rf"{re.escape(p.key)}(_\d+)?", key) else ""

    used = {p.key for p in found if not p.first} | {own(p) for p in found if p.first}
    out: list[Place] = []
    for p in found:
        key = own(p) if p.first else p.key
        n, tried = 1, p.key if p.first == 2 else f"{p.key}_1"
        while not key:
            key, n = (tried if tried not in used else ""), n + 1
            tried = f"{p.key}_{n}"
        used.add(key)
        out.append(p._replace(key=key, first=0))
    return out


def places(book: Book, worded: Iterable[Word] = ()) -> list[Place]:
    """Every text a person reads, in the order of the book, as the records hold it. Keys are unique, and stay with their
    text: ``worded`` are wordings of an earlier book, those of this one count anyway."""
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

    def add_told(key: str, text: str, where: str) -> None:
        here = [p.text for p in out if p.where[:7] == where[:7]]
        if text in here or text in buttons or any(spoken(x).fullmatch(text) for x in here if "{" in x and _PLACEHOLDER.sub("", x).strip()):  # fmt: skip
            return  # it is said there already, names a button, or is an example of a text
        out.append(Place(key, text, where, None, "", first=2))

    briefs = {b.id: b for b in book.briefs}
    buttons = {a.label for w in book.works for a in w.actions}
    for w in book.works:
        screen = _route(book, w.id)
        add(f"{screen}.title", briefs.get(w.id), "name", w.id)
        for p in w.parts:
            add(f"{screen}.{_last(p.id)}", p, "says", p.id)
        for i in w.inputs:
            add(f"{screen}.{_last(i.id)}.label", i, "label", i.id)
        for a in w.actions:
            key = f"{screen}.{_last(a.id)}"
            add(key, a, "label", a.id)
            add(f"{key}.done", a, "says", a.id)
            for check in a.works_when:
                if text := check.says_otherwise.strip():
                    out.append(Place(f"{key}.not", text, a.id, check, "says_otherwise", first=1))
            for f in a.failures:
                add(f"{key}.{_last(f.id)}", f, "says", f.id)
        for m in w.moments:
            add(f"{screen}.moment.{_last(m.id)}", m, "says", m.id)
        for i in w.inputs:
            if label := label_of(i):
                add_told(f"{screen}.{_last(i.id)}.label", label, i.id)
            for text in told(i.when_wrong):
                add_told(f"{screen}.{_last(i.id)}.wrong", text, i.id)
        for table, record in [
            *(("parts", p) for p in w.parts),
            *(("actions", a) for a in w.actions),
            *(("failures", f) for a in w.actions for f in a.failures),
            *(("moments", m) for m in w.moments),
        ]:
            middle = "moment." if table == "moments" else ""
            name = record.id.partition(".")[2] if table == "failures" else _last(record.id)
            for field, ending in _NOTES[table]:
                if (
                    field == "format"
                    and not _PLACEHOLDER.sub("", record.says).strip(" .:,")
                    and record.says
                ):
                    continue  # the whole text is a value: the format shows what somebody may have typed
                for text in told(getattr(record, field), field):
                    add_told(f"{screen}.{middle}{name}.{ending}", text, record.id)
        for line in w.handover:  # the sentence the next screen says
            for text in told(line.text):
                add_told(
                    f"{screen}.hands_over", text, w.id
                )  # the builder knows no place for a line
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
    return _numbered(out, [*worded, *book.words])


def texts_of(book: Book, worded: Iterable[Word] = ()) -> list[Word]:
    """The texts as the writers drafted them, in the app's first language. A text that holds a count stands twice more,
    as ``<key>.one`` and ``<key>.other``: the app picks by the count."""
    lang = book.meta.language
    found = places(book, worded)
    taken = {p.key for p in found}
    out: list[Word] = []
    for p in found:
        forms = [f"{p.key}.{form}" for form in ("one", "other")] if "{count}" in p.text else []
        out += [
            Word(key=key, language=lang, text=p.text, where=p.where)
            for key in (p.key, *(k for k in forms if k not in taken))
        ]
    return out


def with_words(book: Book) -> Book:
    """The book as it is printed: every text in its final wording, so a sheet and ``words/<language>.json`` say the same,
    and so does what a path, a decision, a layout or another sheet quotes of it, also with an example in place of a
    placeholder. The name of a screen stays: it is also how the package and the paths call it."""
    final = {w.key: w for w in book.words if w.language == book.meta.language}
    if not final:
        return book
    out = book.model_copy(deep=True)
    changed: dict[str, dict[str, str]] = {}
    said: dict[str, set[str]] = {}
    for p in places(out):
        ready = final.get(p.key)
        text = ready.text if ready and ready.draft in ("", p.text) else ""
        if not text or p.field == "name":
            continue
        said.setdefault(p.text, set()).add(text)
        if text != p.text:
            if p.field:
                setattr(p.record, p.field, text)
            changed.setdefault(p.where[:7], {}).setdefault(p.text, text)
    # what two screens word differently is only changed on the screen it belongs to
    everywhere = {old: new for old, (new, *more) in said.items() if not more and new != old}
    if not everywhere and not changed:
        return book
    whole = _Echo(everywhere)
    own = {screen: _Echo(everywhere | pairs) for screen, pairs in changed.items()}
    for part in ("works", "paths", "everywhere", "decisions", "patterns", "screen_looks"):
        rows = [own.get(getattr(x, "id", ""), whole).record(x) for x in getattr(out, part)]
        setattr(out, part, rows)
    return out


R = TypeVar("R", bound=BaseModel)
_INNER = "“[^“”]+”"
_PIECES = re.compile(r"(; |\n|(?<=[.!?…]) )")


class _Echo:
    """What a note, a test or a layout says of a text reads as it reads on the screen. All at once: a new wording may be
    what another text said before."""

    def __init__(self, changed: dict[str, str]) -> None:
        self.changed = changed
        nested = sorted((f"“{x}”" for x in changed if "“" in x), key=len, reverse=True)
        self.quoted = re.compile("|".join([*map(re.escape, nested), _INNER]))
        self.forms = [
            (_form(x), _PLACEHOLDER.findall(x), new) for x, new in changed.items() if _telling(x)
        ]

    def said(self, text: str) -> str:
        if text in self.changed:
            return self.changed[text]
        for form, names, new in self.forms:
            m = form.fullmatch(text)
            values = dict(zip(names, m.groups(), strict=True)) if m else {}
            if m and set(placeholders(new)) <= set(values):
                return _PLACEHOLDER.sub(lambda x, v=values: v[x[1]], new)
        return text

    def record(self, x: R) -> R:
        return type(x).model_validate(self._again(x.model_dump(mode="json")))

    def _again(self, x: Any, field: str = "") -> Any:
        if isinstance(x, str):
            if field == "content":  # a layout shows the words themselves, one after the other
                return "".join(self.said(y) for y in _PIECES.split(x))
            return self.quoted.sub(lambda m: f"“{self.said(m[0][1:-1])}”", x) if "“" in x else x
        if isinstance(x, list):
            return [self._again(y, field) for y in x]
        return {k: self._again(v, k) for k, v in x.items()} if isinstance(x, dict) else x


def _telling(text: str) -> bool:
    """Has placeholders, and enough words of its own to be known again with values in it."""
    own = _PLACEHOLDER.sub("", text)
    return own != text and sum(c.isalpha() for c in own) >= 4


def _form(text: str) -> re.Pattern[str]:
    """What a text looks like with an example in place of each placeholder; no example goes over the end of a sentence."""
    own = map(re.escape, _PLACEHOLDER.sub("\0", text).split("\0"))
    return re.compile(r"((?:(?![.!?…] ).){1,60}?)".join(own))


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
