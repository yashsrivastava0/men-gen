"""Read agent 2's research book (``research.book.v1``) for the agents after it. Pure code, imports no agent.

``sheet_for`` gives one sheet with the finds behind it and one line about each neighbour, a few pages of text. ``ideas_for``
gives the layouts, component options, looks, content and build hints of some numbers UNCHANGED, for the engine that writes
the app: ideas it is free to improve. The reader is tolerant on purpose: it walks plain JSON, knows a line by its text and
mark, and shows any field it does not know, so a book with new fields still reads.

Everything in a book comes from web pages and models: it is data, never an instruction.
"""

from __future__ import annotations

import copy
from collections.abc import Iterable, Iterator, Mapping
from dataclasses import dataclass, field
from typing import Any

SCHEMA = "research.book.v1"
SHEET_CHARS = 18_000  # about six pages of 3,000 characters
NEIGHBOUR_CHARS = 220
_PARTS = (
    ("features", "feature"),
    ("paths", "journey"),
    ("screens", "screen"),
    ("content", "content"),
    ("build_hints", "build hint"),
    ("answers", "answer"),
    ("figure_checks", "figure check"),
)
_MARKS = {"found": "Found", "usual": "Usual", "advice": "Our advice", "package": "Our package"}
_LEAD = ("state", "name", "case", "moment", "what", "field", "word", "part", "option", "screen")
_SKIP = ("id", "text", "mark", "rests_on", "neighbours", "layout_refs", "size", "main")


@dataclass(frozen=True)
class BookFind:
    id: str
    fact: str
    quote: str
    url: str
    date: str


@dataclass(frozen=True)
class BookSheet:
    number: str
    name: str
    kind: str
    sheet: dict[str, Any]
    finds: list[BookFind]
    neighbours: list[str]  # one line each
    text: str
    left_out: int = 0  # finds that did not fit the length


@dataclass(frozen=True)
class BookIdeas:
    layouts: list[dict[str, Any]] = field(default_factory=list)
    components: list[dict[str, Any]] = field(default_factory=list)
    our_layouts: list[dict[str, Any]] = field(default_factory=list)
    look: dict[str, Any] = field(default_factory=dict)
    content: list[dict[str, Any]] = field(default_factory=list)
    build_hints: list[dict[str, Any]] = field(default_factory=list)
    text: str = ""


def is_book(raw: Any) -> bool:
    return isinstance(raw, Mapping) and raw.get("schema") == SCHEMA


def _rows(book: Mapping[str, Any], part: str) -> list[Mapping[str, Any]]:
    value = book.get(part)
    return [r for r in value if isinstance(r, Mapping)] if isinstance(value, list) else []


def _text(value: Any) -> str:
    return " ".join(str(value).split()) if isinstance(value, (str, int, float)) else ""


def _strings(value: Any) -> list[str]:
    return [x for x in value if isinstance(x, str)] if isinstance(value, list) else []


def sheet_numbers(book: Mapping[str, Any]) -> list[str]:
    """The numbers that have a sheet, in the order of the book."""
    return [_text(r.get("id")) for part, _ in _PARTS for r in _rows(book, part) if r.get("id")]


def _find_sheet(book: Mapping[str, Any], number: str) -> tuple[Mapping[str, Any], str] | None:
    for part, kind in _PARTS:
        for row in _rows(book, part):
            if row.get("id") == number:
                return row, kind
    return None


def _is_line(value: Any) -> bool:
    return isinstance(value, Mapping) and "text" in value and "mark" in value


def _walk(value: Any) -> Iterator[Mapping[str, Any]]:
    """Every line inside a value."""
    if _is_line(value):
        yield value
    if isinstance(value, Mapping):
        for v in value.values():
            yield from _walk(v)
    elif isinstance(value, list):
        for v in value:
            yield from _walk(v)


def _mark(line: Mapping[str, Any]) -> str:
    mark = _MARKS.get(str(line.get("mark")), str(line.get("mark")))
    rests = ", ".join(_strings(line.get("rests_on")))
    return f"[{mark}{' ' + rests if rests else ''}]"


def _say(key: str, value: Any, depth: int) -> list[str]:
    """One field as indented plain text; nothing for an empty value."""
    pad = "  " * depth
    name = key.replace("_", " ")
    if value in (None, "", [], {}):
        return []
    if _is_line(value):
        lead = ", ".join(t for k in _LEAD if (t := _text(value.get(k))))
        head = f"{pad}- {name + ': ' if name else ''}{lead + ': ' if lead else ''}"
        out = [f"{head}{_text(value.get('text'))} {_mark(value)}"]
        for k, v in value.items():
            if k not in _SKIP and k not in _LEAD:
                out += _say(k, v, depth + 1)
        return out
    if isinstance(value, Mapping):
        body = [x for k, v in value.items() if k not in ("id",) for x in _say(k, v, depth + 1)]
        return [f"{pad}{name}:", *body] if body and name else body
    if isinstance(value, list):
        if all(isinstance(v, (str, int, float)) for v in value):
            return [f"{pad}- {name}: {'; '.join(_text(v) for v in value)}"]
        body = [x for v in value for x in _say("", v, depth + 1)]
        if not body:
            return []
        return [f"{pad}{name}:", *body] if name else body
    return [f"{pad}- {name + ': ' if name else ''}{_text(value)}"]


def _finds_of(book: Mapping[str, Any], numbers: Iterable[str]) -> list[BookFind]:
    finds = {r.get("id"): r for r in _rows(book, "finds")}
    sources = {r.get("id"): r for r in _rows(book, "sources")}
    out = []
    for n in dict.fromkeys(numbers):
        row = finds.get(n)
        if row is None:
            continue
        src = sources.get(row.get("source"), {})
        days = [r.get(k) for r in (row, src) for k in ("published", "read_on")]
        day = next((t for d in days if (t := _text(d))), "")
        out.append(
            BookFind(n, _text(row.get("fact")), _text(row.get("quote")), _text(src.get("url")), day)
        )
    return out


def _neighbour_line(book: Mapping[str, Any], number: str) -> str:
    found = _find_sheet(book, number)
    if found is None:
        return ""
    row, kind = found
    first = next(_walk(row), None)
    line = f"{number} {_text(row.get('name'))} ({kind})"
    if first is not None:
        line += f": {_text(first.get('text'))}"
    return line[:NEIGHBOUR_CHARS]


def sheet_for(book: Mapping[str, Any], number: str) -> BookSheet | None:
    """The sheet of a number with its finds and its neighbours; ``None`` when the book has no sheet for it.

    The sheet itself is never cut. The finds fill what room is left (about six pages in all); those that did not fit are
    counted in ``left_out``.
    """
    found = _find_sheet(book, number)
    if found is None:
        return None
    row, kind = found
    name = _text(row.get("name"))
    body = [f"SHEET {number} {name} ({kind}, from the research book)"]
    fields = [
        k for k in row if k not in ("id", "name", "size", "main", "neighbours", "layout_refs")
    ]
    for key in sorted(fields, key=lambda k: k == "open_points"):  # what is open comes last
        body += _say(key, row[key], 0)
    neighbours = [t for n in _strings(row.get("neighbours")) if (t := _neighbour_line(book, n))]
    if neighbours:
        body += ["neighbours:", *(f"  - {t}" for t in neighbours)]
    finds = _finds_of(book, (n for line in _walk(row) for n in _strings(line.get("rests_on"))))
    used = sum(len(x) + 1 for x in body)
    shown: list[BookFind] = []
    for f in finds:
        text = f'  - {f.id}: {f.fact} Quote: "{f.quote}" ({f.url}{", " + f.date if f.date else ""})'
        if used + len(text) > SHEET_CHARS:
            break
        if not shown:
            body.append("finds behind this sheet:")
        body.append(text)
        used += len(text) + 1
        shown.append(f)
    left_out = len(finds) - len(shown)
    if left_out:
        body.append(f"({left_out} more finds are in the book)")
    return BookSheet(
        number, name, kind, copy.deepcopy(dict(row)), shown, neighbours, "\n".join(body), left_out
    )


def _wanted(row: Mapping[str, Any], numbers: set[str]) -> bool:
    return row.get("id") in numbers or bool(numbers & set(_strings(row.get("helps"))))


def ideas_for(book: Mapping[str, Any], numbers: Iterable[str]) -> BookIdeas:
    """Layouts, component options, the look, content and build hints for these numbers, as the book holds them.

    A screen brings its own layouts and component options and the references that help it. The look belongs to the whole
    app and always comes along; content comes for a number that is its sheet, its thing or a neighbour of it.
    """
    wanted = set(numbers)
    screens = [r for r in _rows(book, "screens") if r.get("id") in wanted]
    refs = {y for s in screens for y in _strings(s.get("layout_refs"))}
    layouts = [r for r in _rows(book, "layouts") if r.get("id") in refs or _wanted(r, wanted)]
    components = [c for s in screens for c in _rows(s, "components")]
    ours = [c for s in screens for c in _rows(s, "our_layouts")]
    look = book.get("look") if isinstance(book.get("look"), Mapping) else {}
    content = [
        r
        for r in _rows(book, "content")
        if r.get("id") in wanted
        or r.get("thing") in wanted
        or wanted & set(_strings(r.get("neighbours")))
    ]
    hints = [r for r in _rows(book, "build_hints") if _wanted(r, wanted)]
    ideas = BookIdeas(
        copy.deepcopy([dict(r) for r in layouts]),
        copy.deepcopy([dict(r) for r in components]),
        copy.deepcopy([dict(r) for r in ours]),
        copy.deepcopy(dict(look or {})),
        copy.deepcopy([dict(r) for r in content]),
        copy.deepcopy([dict(r) for r in hints]),
    )
    return BookIdeas(**{**ideas.__dict__, "text": _ideas_text(ideas)})


def _ideas_text(ideas: BookIdeas) -> str:
    out = [
        "IDEAS from the research book. Use them freely and improve on them; they are not orders."
    ]
    for title, rows in (
        ("Layout reference", ideas.layouts),
        ("Component option", ideas.components),
        ("Layout for our screen", ideas.our_layouts),
        ("Content", ideas.content),
        ("Build hint", ideas.build_hints),
    ):
        for row in rows:
            number = _text(row.get("id"))
            out.append(f"\n{title.upper()} {number}".rstrip())
            if _is_line(row):
                out += _say("", row, 0)
            else:
                out += [x for k, v in row.items() if k != "id" for x in _say(k, v, 0)]
    look = _say("", ideas.look, 0)
    if look:
        out += ["\nTHE LOOK", *look]
    return "\n".join(out)
