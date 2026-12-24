"""What a call reads from agent 2's research book, as rows of `(line, id of the find the line shows, or "")`.

`research.py` fills them into the call's research share like any other research.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any

from mde_compass_intake import sheet_for, sheet_numbers

from .common import clip

CLAIM_CHARS = 160  # of one line of the digest


def sheet_rows(book: Mapping[str, Any], brief_ids: Sequence[str]) -> list[tuple[str, str]]:
    """The sheets of the call's own numbers, whole: the sheet, its neighbours and the finds behind it."""
    rows: list[tuple[str, str]] = []
    for number in sorted(set(brief_ids)):
        sheet = sheet_for(book, number)
        if sheet is None:
            continue
        of_line = {f"  - {f.id}: ": f.id for f in sheet.finds}
        for line in sheet.text.split("\n"):
            found = next((n for head, n in of_line.items() if line.startswith(head)), "")
            rows.append((line, found))
    return rows


def digest_rows(book: Mapping[str, Any]) -> list[tuple[str, str]]:
    """The plan's view of a book: its first page, then one line for each sheet."""
    rows = [
        f"SUMMARY: {clip(str(x.get('text', '')), CLAIM_CHARS)}"
        for x in book.get("summary", [])
        if isinstance(x, Mapping)
    ]
    for number in sheet_numbers(book):
        sheet = sheet_for(book, number)
        if sheet is not None:
            first = next((t for t in sheet.text.split("\n")[1:] if t.startswith("- ")), "- ")
            rows.append(f"SHEET {number} {sheet.name}: {clip(first[2:], CLAIM_CHARS)}")
    return [(row, "") for row in rows]
