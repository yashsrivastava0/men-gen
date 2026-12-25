"""A research book as the console draws it: the printed lines without their marks of markdown, the sheets to jump to and,
for every find, the way back to its page and search. All text is web-derived; the page puts it in as text only."""

from __future__ import annotations

import re
from typing import Any

from mde_research_agent.book.printer import print_book
from mde_research_agent.book.printer_base import esc, unesc
from mde_research_agent.domain.book import Book, sheets_of

_HEADING = re.compile(r"(#{1,4}) (.*)")
_ITEM = re.compile(r"( *)- (.*)")
_BOLD = re.compile(r"(?<!\\)\*\*")
_CELL = re.compile(r"(?<!\\)\|")
_RULE = re.compile(r"\|( --- \|)+")


def _text(raw: str) -> str:
    return unesc(_BOLD.sub("", raw)).strip()


def _line(raw: str) -> dict[str, Any] | None:
    if not raw or _RULE.fullmatch(raw):
        return None
    if m := _HEADING.fullmatch(raw):
        return {"k": f"h{len(m[1]) + 2}", "t": _text(m[2])}
    if m := _ITEM.fullmatch(raw):
        return {"k": "li", "n": len(m[1]) // 2, "t": _text(m[2])}
    if raw.startswith("| "):
        return {"k": "tr", "c": [_text(c) for c in _CELL.split(raw)[1:-1]]}
    return {"k": "p", "t": _text(raw)}


def book_view(book: Book) -> dict[str, Any]:
    raw = print_book(book).text.split("\n")
    lines = [x for x in map(_line, raw) if x]
    at = {x["t"]: i for i, x in enumerate(lines) if x["k"] == "h5"}  # "###": one heading per sheet
    sheets = []
    for s in sheets_of(book):
        title = unesc(f"{esc(s.number)} {esc(s.name)}")
        line = next((i for t, i in at.items() if t == title or t.startswith(f"{title} (")), None)
        if line is not None:
            sheets.append({"label": title, "line": line})
    pages = {q.id: q for q in book.sources}
    finds = {}
    for f in book.finds:
        q = pages.get(f.page)
        finds[f.id] = {
            "fact": f.fact,
            "quote": f.quote,
            "app": f.app_name,
            "url": q.url if q else "",
            "page": f"{f.page} {q.title}".strip() if q else f.page,
            "read": str(q.read) if q else "",
            "query": q.query if q else "",
        }
    return {
        "label": book.label,
        "status": book.status,
        "sheets": sheets,
        "lines": lines,
        "finds": finds,
    }
