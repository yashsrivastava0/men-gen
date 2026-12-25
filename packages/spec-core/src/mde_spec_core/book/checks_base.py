"""Checks 1, 8 and 20: every line of the package is used, nothing refused comes back, same records same bytes."""

from __future__ import annotations

from collections.abc import Iterator

from pydantic import BaseModel

from mde_spec_core.refused import Matcher, Refusal, unambiguous

from .base import PackageLine, Refused, Sourced
from .book import Book, dumps, loads, walk
from .checking import Check, CheckInput, Finding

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
    used line carries it."""
    used = {n.what for n in book.not_needed}
    for number, rec in walk(book):
        if isinstance(rec, PackageLine):
            continue
        used.add(number)  # RUL-005, MSG-002, CHK-001 ... are copied under their own number
        if isinstance(rec, Sourced):
            used.update(rec.from_lines)
    for b in book.briefs:
        used.update([f"{b.id}.start", *b.features])  # copied into the brief as they are
    for x in book.lines:
        if x.id in used:
            used.update(x.words)
    return used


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


def every_line(ci: CheckInput) -> list[Finding]:
    book, used = ci.book, used_lines(ci.book)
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
                order=f"{call}:{x.record}",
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


# words out of our own tables: a screen of the kind "checkout" sells nothing
_WORDS_OF_CODE = frozenset({"kind", "family", "type", "origin"})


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
            elif isinstance(item, str) and item:
                yield owner, item


def nothing_refused(ci: CheckInput) -> list[Finding]:
    book, find = ci.book, matcher(ci.book)
    if not find:
        return []
    out: dict[tuple[str, str], Finding] = {}

    def look(where: str, text: str, order: str) -> None:
        for what in find.hits(text):
            out.setdefault(
                (where, what),
                Finding(
                    check=8,
                    where=where,
                    what=f"The user does not want “{what}”, but it stands here: “{text[:200]}”.",
                    fix="Write it without this thing. Do not mention it, not even as missing.",
                    order=order,
                ),
            )

    for part in type(book).model_fields:
        if part in _QUOTES:
            continue
        value = getattr(book, part)
        for item in value if isinstance(value, list) else [value]:
            if not isinstance(item, BaseModel):
                continue
            top = str(getattr(item, "id", "") or getattr(item, "number", "") or part)
            for where, text in _texts(item, top):
                look(where, text, order_of(part, top))
    said_no = {x.what for x in book.refused}
    for path, text in ci.files.items():
        if path.endswith("records.json"):
            continue  # its records were searched above, one by one
        for line in text.splitlines():
            if "NIN-" in line or any(w in line for w in said_no if len(w) > 12):
                continue  # the list of what is not built, printed for the engine
            look(path, line, "")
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
