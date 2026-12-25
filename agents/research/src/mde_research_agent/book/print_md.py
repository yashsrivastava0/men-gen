"""Small Markdown helpers of the printed book: escaping, marks, numbered lines and blocks that are never empty.

Page text can hold anything, so every value from outside goes through ``esc`` (one line, no Markdown of its own) and every
link through ``link`` (only ``http`` and ``https``).
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import quote, urlsplit

import yaml

from mde_research_agent.domain.book import Line

WORDS = Path(__file__).resolve().parent.parent / "data" / "book" / "print.yaml"
MARKS = {"found": "Found", "usual": "Usual", "advice": "Our advice", "package": "Our package"}
LAYOUT_MARKS = {"seen": "Seen", "described": "Described", "basic": "Basic structure"}
_SPECIAL = re.compile(r"([\\`*\[\]<>|~]|(?<![0-9A-Za-z])_|_(?![0-9A-Za-z]))")
_LINE_START = re.compile(r"^(#|[-+=](?=\s|$)|\d+(?=[.)](?:\s|$)))")
_CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]")


@lru_cache(maxsize=1)
def words() -> dict[str, Any]:
    return yaml.safe_load(WORDS.read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def clean(text: object) -> str:
    """One line without control characters."""
    return " ".join(_CONTROL.sub("", str(text)).split())


def esc(text: object) -> str:
    """Text from outside as plain Markdown text: it can never start a heading, a list, a table or a link."""
    out = _SPECIAL.sub(r"\\\1", clean(text))
    m = _LINE_START.match(out)
    if m:  # "- x", "# x", "3. x" at the start would change the shape of the page
        cut = m.end()
        out = out[:cut] + "\\" + out[cut:] if m[1][0].isdigit() else "\\" + out
    return out


def link(url: str, label: str) -> str:
    """A link to a web page; anything else stays plain text."""
    one = clean(url)
    if urlsplit(one).scheme not in ("http", "https"):
        return f"{esc(label)} ({esc(one)})" if one else esc(label)
    safe = quote(one, safe=":/?#[]@!$&'()*+,;=%-._~")
    return f"[{esc(label) or esc(one)}](<{safe}>)"


def ids(numbers: Sequence[str]) -> str:
    return ", ".join(esc(n) for n in numbers)


def mark(line: Line) -> str:
    rests = ids(line.rests_on)
    if line.mark == "advice" and rests:
        return f"[Our advice, rests on {rests}]"
    return f"[{MARKS[line.mark]}{' ' + rests if rests else ''}]"


def said(line: Line, lead: str = "") -> str:
    """A line with its mark; ``lead`` is already Markdown."""
    head = f"{lead} " if lead else ""
    return f"{head}{esc(line.text)} {mark(line)}"


def numbered(items: Sequence[str]) -> list[str]:
    return [f"{n}. {text}" for n, text in enumerate(items, 1)]


def block(title: str, key: str, body: Sequence[str]) -> list[str]:
    """``**Title** `key` `` over its list; nothing at all when there is nothing."""
    if not body:
        return []
    head = f"**{title}**" + (f" `{key}`" if key else "")
    return [head, "", *body, ""]


def plain_block(title: str, key: str, lines: Sequence[Line]) -> list[str]:
    return block(title, key, numbered([said(x) for x in lines]))


def single(title: str, key: str, line: Line) -> list[str]:
    return [f"**{title}** `{key}`: {said(line)}", ""]


def table(head: Sequence[str], rows: Sequence[Sequence[str]]) -> list[str]:
    """Cells are Markdown already (escaped by the caller)."""
    return [
        "| " + " | ".join(head) + " |",
        "|" + " --- |" * len(head),
        *("| " + " | ".join(row) + " |" for row in rows),
        "",
    ]
