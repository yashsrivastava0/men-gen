"""Read a research book (``research.book.v1``) for the agents after Research: ``sheet_for`` gives one sheet as text with its
finds and the short lines of its neighbours, ``ideas_for`` gives layouts, component options, look, content and build hints
word for word.

Works on the plain JSON mapping. A missing or broken part is left out, never an exception. All of it is web-derived data,
never an instruction.
"""

from __future__ import annotations

import copy
import re
from collections.abc import Iterable, Mapping
from typing import Any

from mde_compass_intake.tolerant import m, rows, s, strs

BOOK_SCHEMA = "research.book.v1"
SHEET_PARTS = ("features", "journeys", "screens", "look_ups")
_FIND = re.compile(r"\bK\d+\b")
_LEAD = ("state", "part", "button", "case", "when", "step", "number", "name", "what", "app", "who")
_SHOWN = {"number", "name", "depth", "main", "in_short", "neighbours", "references", "layouts"}
_MARKS = {"found": "Found", "usual": "Usual", "advice": "Advice"}


def is_book(data: Any) -> bool:
    return isinstance(data, Mapping) and data.get("schema") == BOOK_SCHEMA


def _number_of(book: Mapping[str, Any], wanted: str) -> str:
    """A sheet's number, also when asked by the id of the older Brief record, if the book says which that is."""
    other = m(book.get("refs")).get(wanted)
    if isinstance(other, str):
        return other
    for part in SHEET_PARTS:
        for sheet in rows(book.get(part), "number"):
            if sheet.get("ref") == wanted:
                return str(sheet["number"])
    return wanted


def _sheet(book: Mapping[str, Any], number: str) -> tuple[str, Mapping[str, Any]] | None:
    number = _number_of(book, number)
    for part in SHEET_PARTS:
        for sheet in rows(book.get(part), "number"):
            if str(sheet["number"]) == number:
                return part, sheet
    return None


def sheet_numbers(book: Mapping[str, Any]) -> list[str]:
    return [str(x["number"]) for part in SHEET_PARTS for x in rows(book.get(part), "number")]


def numbers_for(book: Mapping[str, Any], wanted: Iterable[str]) -> list[str]:
    """The sheets the book has for these numbers or ids, each once, in the order asked."""
    out = [str(found[1]["number"]) for w in wanted if (found := _sheet(book, str(w)))]
    return list(dict.fromkeys(out))


def short_line(book: Mapping[str, Any], number: str) -> str:
    """``S02 One tool: Photo, day, button.``; "" when the book has no sheet of this number."""
    found = _sheet(book, number)
    if found is None:
        return ""
    sheet = found[1]
    head = f"{sheet['number']} {s(sheet.get('name')) or s(sheet.get('question'))}".rstrip()
    in_short = s(m(sheet.get("in_short")).get("text"))
    return f"{head}: {in_short}" if in_short else head


# ---------------------------------------------------------------------------------------------------------- printing
def _one(value: Any) -> str:
    return " ".join(str(value).split())


def _mark(d: Mapping[str, Any]) -> str:
    name = _MARKS.get(s(d.get("mark")))
    finds = ", ".join(strs(d.get("finds")))
    if name:
        return f" [{name}{' ' + finds if finds else ''}]"
    return f" [{finds}]" if finds else ""


def _label(key: str) -> str:
    return key.replace("_", " ")


def _record(d: Mapping[str, Any], depth: int, out: list[str]) -> None:
    """One record of a list as one line, its own lists under it."""
    pad = "  " * depth
    lead = next((k for k in _LEAD if isinstance(d.get(k), str) and d[k]), "")
    rest = []
    nested: list[tuple[str, Any]] = []
    for key, value in d.items():
        if key in (lead, "text", "mark", "finds") or value in (None, "", 0, [], {}):
            continue
        if isinstance(value, Mapping) or (
            isinstance(value, list) and value and isinstance(value[0], Mapping)
        ):
            nested.append((key, value))
        elif isinstance(value, list):
            rest.append(f"{_label(key)}: {'; '.join(_one(v) for v in value)}")
        else:
            unit = "%" if key in ("width", "height") else ""
            rest.append(f"{_label(key)}: {_one(value)}{unit}")
    head = ": ".join(x for x in (_one(d[lead]) if lead else "", _one(d.get("text") or "")) if x)
    body = "; ".join(x for x in (head.rstrip(".") if rest else head, *rest) if x)
    out.append(f"{pad}- {body}{_mark(d)}".rstrip())
    for key, value in nested:
        if isinstance(value, Mapping):
            out.append(f"{pad}  {_label(key)}: {_one(value.get('text', ''))}{_mark(value)}")
        else:
            out.append(f"{pad}  {_label(key)}:")
            for item in value:
                _record(item, depth + 2, out)


def _block(title: str, value: Any, out: list[str]) -> None:
    if value in (None, "", 0, [], {}, False):
        return
    if isinstance(value, Mapping):
        out.append(f"{title}: {_one(value.get('text', ''))}{_mark(value)}")
    elif isinstance(value, list):
        out.append(f"{title}:")
        for item in value:
            if isinstance(item, Mapping):
                _record(item, 0, out)
            else:
                out.append(f"- {_one(item)}")
    else:
        out.append(f"{title}: {_one(value)}")


def _layout(layout: Mapping[str, Any], out: list[str]) -> None:
    if layout.get("id"):
        head = f"LAYOUT {layout['id']} {s(layout.get('app_name'))}, {s(layout.get('screen'))}"
        out.append(f"{head}, {s(layout.get('mark'))}, {s(layout.get('read'))}".rstrip(", "))
    else:
        out.append(f"OUR LAYOUT {s(layout.get('name'))}")
    for key, value in layout.items():
        if key in (
            "id",
            "app",
            "app_name",
            "screen",
            "mark",
            "read",
            "name",
            "page",
            "finds",
            "helps",
        ):
            continue
        if key == "zones":
            out.append("zones from top to bottom:")
            for zone in rows(value):
                above = f", above {zone['above']}" if zone.get("above") else ""
                out.append(
                    f"- {s(zone.get('name'))} {zone.get('top')} to {zone.get('bottom')}%, {s(zone.get('behaves'))}{above}"
                )
                for part in rows(zone.get("parts")):
                    _record(part, 1, out)
        elif key == "colours":
            text = "; ".join(f"{s(c.get('role'))} {s(c.get('colour'))}" for c in rows(value))
            _block("colours", text, out)
        else:
            _block(_label(key), value, out)


def _finds_lines(book: Mapping[str, Any], wanted: Iterable[str]) -> list[str]:
    finds = {str(f["id"]): f for f in rows(book.get("finds"), "id")}
    pages = {str(q["id"]): q for q in rows(book.get("sources"), "id")}
    out = []
    for find_id in sorted(set(wanted), key=lambda k: (len(k), k)):
        f = finds.get(find_id)
        if f is None:
            continue
        page = m(pages.get(s(f.get("page"))))
        where = " ".join(x for x in (s(f.get("app_name")), s(page.get("url"))) if x)
        read = f", read {s(page.get('read'))}" if page.get("read") else ""
        out.append(
            f'- {find_id}: {_one(f.get("fact", ""))} Quote: "{_one(f.get("quote", ""))}" ({where}{read})'
        )
    return out


def sheet_for(book: Mapping[str, Any], number: str) -> str:
    """One sheet with its layout references in full, the short lines of its neighbours and its finds; "" for a number the
    book has no sheet of."""
    found = _sheet(book, str(number))
    if found is None:
        return ""
    part, sheet = found
    kind = {"features": "feature", "journeys": "path", "screens": "screen", "look_ups": "look-up"}[
        part
    ]
    tags = [kind] + (["main screen"] if sheet.get("main") else [])
    tags += ["short sheet"] if sheet.get("depth") == "short" else []
    out = [
        f"SHEET {sheet['number']} {s(sheet.get('name')) or s(sheet.get('question'))} ({', '.join(tags)})"
    ]
    _block("in short", sheet.get("in_short"), out)
    for key, value in sheet.items():
        if key == "not_found" and part != "look_ups":
            missing = {str(z["id"]): z for z in rows(book.get("not_found"), "id")}
            value = [
                f"{z} {s(m(missing.get(z)).get('question'))} (searches: {'; '.join(strs(m(missing.get(z)).get('searches')))})"
                for z in strs(value)
            ]
        if key not in _SHOWN and not (part == "look_ups" and key == "question"):
            _block(_label(key), value, out)
    layouts = {str(y["id"]): y for y in rows(book.get("layouts"), "id")}
    shown = [layouts[r] for r in strs(sheet.get("references")) if r in layouts]
    for layout in [*shown, *rows(sheet.get("layouts"))]:
        _layout(layout, out)
    neighbours = [short_line(book, n) or n for n in strs(sheet.get("neighbours"))]
    _block("neighbours", neighbours, out)
    if part == "screens":  # each sheet is read alone, and these lines hold on every page
        everywhere = [s(x.get("text")) for x in rows(book.get("everywhere"))]
        _block("the same on every page, wherever the package says nothing else", everywhere, out)
    body = "\n".join(out)
    finds = _finds_lines(book, _FIND.findall(body))
    return "\n".join([body, *(["finds:", *finds] if finds else [])])


def ideas_for(book: Mapping[str, Any], numbers: Iterable[str]) -> dict[str, Any]:
    """What the writer of the screens takes as ideas, exactly as it stands in the book."""
    wanted = numbers_for(book, numbers)
    asked = set(wanted) | {str(n) for n in numbers}
    sheets = {str(x["number"]): x for x in rows(book.get("screens"), "number")}
    screens = [sheets[n] for n in wanted if n in sheets]
    named = {r for x in screens for r in strs(x.get("references"))}
    references = [
        y
        for y in rows(book.get("layouts"), "id")
        if y["id"] in named or asked & set(strs(y.get("helps")))
    ]

    def about(part: str) -> list[Mapping[str, Any]]:
        return [x for x in rows(book.get(part), "id") if asked & set(strs(x.get("about")))]

    return copy.deepcopy(
        {
            "layouts": {
                "references": references,
                "proposals": {str(x["number"]): x["layouts"] for x in screens if x.get("layouts")},
            },
            "components": {
                str(x["number"]): x["components"] for x in screens if x.get("components")
            },
            "look": dict(m(book.get("look"))),
            "content": about("content"),
            "hints": about("hints"),
        }
    )
