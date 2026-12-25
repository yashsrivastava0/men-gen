"""Checks 1, 8 and 20: every line of the package is used, nothing refused comes back, same records same bytes."""

from __future__ import annotations

import re
from collections.abc import Iterator

from pydantic import BaseModel

from mde_spec_core.refused import CLAUSE, Matcher, Refusal, unambiguous

from .base import PackageLine, Refused, Sourced
from .book import Book, dumps, loads, walk
from .checking import Check, CheckInput, Finding
from .works import Decision

# which call can serve a line that nothing used, by the kind of its package record
_ORDER_OF = {
    "SCR": "screen_works",
    "ENT": "things",
    "FLW": "paths",
    "MSG": "messages",
    "LOOK": "character",
}
# parts of the book that quote the package or the refusals as they are
# they quote, or nobody builds them: of an idea the look that is made from it is searched
_QUOTES = {"lines", "refused", "not_needed", "open_points", "research", "flags", "schema_", "meta", "ideas"}  # fmt: skip


# ------------------------------------------------------------------------------------------------ 1 every line is used
def used_lines(book: Book) -> set[str]:
    """The package lines some record rests on, copies, or calls not needed. A sentence of the user counts as used when a
    used line carries it. A promise of a feature that was told to the writer of a screen (a fact of its brief) counts only
    once the sheet rests on it, or on another line of the same fact: nobody prints the facts any more."""
    used = {n.what for n in book.not_needed}
    told = [f for w in book.works for f in book.brief(w.id).facts]
    given = {f.id for f in told}
    for number, rec in walk(book):
        if isinstance(rec, PackageLine):
            continue
        used.add(number)  # RUL-005, MSG-002, CHK-001 ... are copied under their own number
        if isinstance(rec, Sourced):
            used.update(n for n in rec.from_lines if number not in given or not _promise(n))
    for b in book.briefs:
        used.update([f"{b.id}.start", *b.features])  # copied into the brief as they are
    cited = {
        n for w in book.works for _, x in walk(w) if isinstance(x, Sourced) for n in x.from_lines
    }
    for f in told:
        if cited & set(f.from_lines):
            used.update(f.from_lines)
    for x in book.lines:
        if x.id in used:
            used.update(x.words)
    return used


def _promise(line: str) -> bool:
    return line.startswith("FTR-")


def _scope(book: Book, x: PackageLine) -> bool:
    if not book.meta.only:
        return True
    if x.record.startswith("SCR-"):
        return book.in_scope(x.record)
    if x.record.startswith("FLW-"):
        path = next((p for p in book.paths if p.id == x.record), None)
        return path is not None and all(book.in_scope(s.screen) for s in path.steps)
    if x.record.startswith("WRD-"):
        behind = [y for y in book.lines if x.id in y.words]
        return any(_scope(book, y) for y in behind)
    return True


def homeless(book: Book) -> dict[str, list[str]]:
    """``{screen: [lines]}``: what a feature promises, the writer of a screen was told, and its finished sheet left out."""
    used, written = used_lines(book), {w.id for w in book.works}
    out: dict[str, list[str]] = {}
    for b in book.briefs:
        rows = dict.fromkeys(
            n for f in b.facts for n in f.from_lines if _promise(n) and n not in used
        )
        if rows and b.id in written:
            out[b.id] = list(rows)
    return out


def every_line(ci: CheckInput) -> list[Finding]:
    book, used = ci.book, used_lines(ci.book)
    home = {n: s for s, rows in homeless(book).items() for n in rows}
    out: list[Finding] = []
    for x in book.lines:
        if x.id in used or not _scope(book, x):
            continue
        call = _ORDER_OF.get(x.record.partition("-")[0], "settle")
        said = " The user said it." if x.mark == "said" else ""
        text = f"{x.case}: {x.text}" if x.case else x.text
        out.append(
            Finding(
                check=1,
                where=x.id,
                what=f"This line of the package is in no record: “{text}”.{said}",
                fix="Use it, or say in one sentence why the app does not need it.",
                order=f"screen_works:{home[x.id]}" if x.id in home else f"{call}:{x.record}",
            )
        )
    return out


# --------------------------------------------------------------------------------------------------- 8 nothing refused
def matcher(book: Book) -> Matcher:
    """Searches for what the user does not want. A name that stands in an approved line of the package means something
    else in this app and is not searched for."""
    refused: list[Refused] = book.refused
    own = {x.id for x in refused}
    approved = [f"{x.case} {x.text} {x.reason}".strip() for x in book.lines if _approved(x, own)]
    asked = [Refusal(r.what, tuple(r.also_called)) for r in refused]
    return Matcher(unambiguous(asked, approved, close=True), close=True)


def _approved(x: PackageLine, own: set[str]) -> bool:
    return x.record not in own and x.kind not in ("words", "open_point", "look_up", "group")


# words out of our own tables (a screen of the kind "checkout" sells nothing), and what the judge threw out
_WORDS_OF_CODE = frozenset({"kind", "family", "type", "origin", "rejected"})


def _texts(rec: BaseModel, owner: str = "") -> Iterator[tuple[str, str]]:
    """``(number of the record, text)`` for every text below ``rec``."""
    owner = str(getattr(rec, "id", "") or owner)
    for name in type(rec).model_fields:
        if name in _WORDS_OF_CODE:
            continue
        value = getattr(rec, name)
        for item in value if isinstance(value, list) else [value]:
            if isinstance(item, BaseModel):
                yield from _texts(item, owner)
            elif isinstance(item, dict):  # the values of a pretend record
                yield from ((owner, text) for text in strings(item))
            elif isinstance(item, str) and item:
                yield owner, item


def strings(value: object) -> Iterator[str]:
    """Every text inside plain data."""
    if isinstance(value, str) and value:
        yield value
    elif isinstance(value, dict | list):
        for x in value.values() if isinstance(value, dict) else value:
            yield from strings(x)


def name_of(part: str, item: BaseModel) -> str:
    """What the writer of this part calls a record: its number, ``LOOK-2``, the key of a text, the thing of a pretend
    record. An order that names anything else reaches nobody."""
    if part == "looks":
        return f"LOOK-{getattr(item, 'number', '')}"
    if part == "page":
        return "PAGE"
    for name in ("id", "key", "thing"):
        if value := getattr(item, name, ""):
            return str(value)
    return part


# "120 points high": a measure is no thing the app has
_MEASURE = re.compile(r"\b\d+(?:[.,]\d+)?[\s-]*(?:points?|percent)\b", re.IGNORECASE)


# lines of the printed book that name a refused thing because they must: the list of what is not built, a known hole, and
# the kind of a screen, which is a word of our own tables
_PRINTED_BY_CODE = re.compile(r"NIN-|\bFLG-|The user does not want “|^- \*\*Kind:\*\*")
_IN_CODE = re.compile(r"`[^`]*`")  # the key of a row and the words after it are no sentence


def _letters(text: str) -> str:
    return re.sub(r"[\W_]+", "", text.casefold())


def nothing_refused(ci: CheckInput) -> list[Finding]:
    book, find = ci.book, matcher(ci.book)
    if not find:
        return []
    out: dict[tuple[str, str], Finding] = {}
    told: dict[
        str, str
    ] = {}  # {thing: every sentence of a record that brings it back, letters only}

    def look(where: str, text: str, order: str, *, printed: bool = False) -> None:
        for sentence in CLAUSE.split(_MEASURE.sub(" ", text)):
            letters = _letters(sentence)
            for what in find.hits(sentence):
                if printed and any(x in letters for x in told.get(what, "").split()):
                    continue  # the line was printed from a record that has its finding
                if not printed:
                    told[what] = f"{told.get(what, '')} {letters}"
                said = f"The user does not want “{what}”, but it stands here: “{text[:200]}”."
                fix = "Write it without this thing. Do not mention it, not even as missing. If only the word is the same and you mean something else, take another word."  # fmt: skip
                out.setdefault((where, what), Finding(check=8, where=where, what=said, fix=fix, order=order))  # fmt: skip

    for part in type(book).model_fields:
        if part in _QUOTES:
            continue
        value = getattr(book, part)
        for item in value if isinstance(value, list) else [value]:
            if not isinstance(item, BaseModel):
                continue
            top = name_of(part, item)
            for where, text in _texts(item, top):
                look(where, text, order_for(part, item))
    said_no = {x.what for x in book.refused}
    for path, text in ci.files.items():
        if path.endswith("records.json"):
            continue  # its records were searched above, one by one
        for line in text.splitlines():
            if not _PRINTED_BY_CODE.search(line) and line.strip("-*| ") not in said_no:
                look(path, _IN_CODE.sub(", ", line), "", printed=True)
    return list(out.values())


# the call that writes a part of the book again
_WRITER = {
    "works": "screen_works",
    "screen_looks": "screen_layouts",
    "looks": "look",
    "patterns": "patterns",
    "components": "patterns",
    "character": "character",
    "paths": "paths",
    "messages": "messages",
    "phone": "messages",
    "things": "things",
    "routes": "ways",
    "shared": "ways",
    "everywhere": "ways",
    "operations": "operations",
    "words": "words",
    "pretend": "pretend_data",
    "recipes": "pretend_data",
    "page": "user_page",
    "offers": "user_page",
    "decisions": "settle",
    "rules": "settle",
    "briefs": "loosen",
}


# who can write a decision again: whoever made it
_DECIDED_IN = {"screens": ("screen_works", "SCR-"), "paths": ("paths", "FLW-"), "messages": ("messages", "")}  # fmt: skip


def order_for(part: str, item: BaseModel) -> str:
    """The order that writes this record again; "" when no writer can (what the user said, what code settled)."""
    if isinstance(item, Decision) and item.decided_in not in ("", "settle", "ways"):
        call, about = _DECIDED_IN.get(item.decided_in, ("", ""))
        number = next((n for n in item.about if n.startswith(about)), "") if about else "all"
        return f"{call}:{number}" if call and number else ""
    return order_of(part, name_of(part, item))


def order_of(part: str, record: str) -> str:
    call = _WRITER.get(part, "")
    return f"{call}:{record}" if call else ""


# --------------------------------------------------------------------------------------------- 20 same records, same bytes
def same_bytes(ci: CheckInput) -> list[Finding]:
    text = dumps(ci.book)
    out: list[Finding] = []
    if dumps(loads(text)) != text:
        out.append(Finding(check=20, where="records.json", what="Reading and writing changes it."))
    if ci.files:
        from .printer import print_book  # the printer is not needed for anything else here

        again = print_book(ci.book)
        for path in sorted(set(again) | {p for p in ci.files if not p.startswith("build/")}):
            if again.get(path) != ci.files.get(path):
                out.append(
                    Finding(check=20, where=path, what="Printing it again gives other bytes.")
                )
    return out


CHECKS: dict[int, Check] = {1: every_line, 8: nothing_refused, 20: same_bytes}
