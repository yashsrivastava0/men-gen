"""What every app does without anybody asking for it: added lines of "behaviour everywhere" (D-483).

Code writes them, so they are the same in every book and are stated once. ``data/platform/app_standards.yaml`` holds
the words and when each line belongs in a book.
"""

from __future__ import annotations

from functools import cache
from importlib import resources
from typing import Any

import yaml

from mde_spec_core.book.base import Line
from mde_spec_core.book.book import Book

ADDED = "added: what every app does"


@cache
def standards() -> list[dict[str, Any]]:
    path = resources.files("mde_spec_core") / "data" / "platform" / "app_standards.yaml"
    return list(yaml.safe_load(path.read_text(encoding="utf-8"))["lines"])


def number(topic: str) -> str:
    return f"EVW.{topic}"


def takes_money(book: Book) -> bool:
    """The package says that somebody pays in the app; the preview only pretends to."""
    return any(x.kind == "money" and "pretend" in x.text.lower() for x in book.lines)


def pays_outside(book: Book) -> bool:
    """Something is paid, at the place or later, and not in the app."""
    money = [x.text.lower() for x in book.lines if x.kind == "money"]
    return not takes_money(book) and any("pay at" in x or "pay later" in x for x in money)


def _holds(book: Book, when: str, signs_in: bool) -> bool:
    if when == "sign_in":
        return signs_in or any(r.sign_in == "needed" for r in book.routes)
    if when == "payment":
        return takes_money(book)
    if when == "paying_outside":
        return pays_outside(book)
    if when == "tabs":
        return any(len(p.main_places) > 1 for p in book.people)
    return True


def add_standards(book: Book, *, signs_in: bool = False) -> None:
    """Put the standard lines that belong in this book behind the lines the writer gave. Running it again changes
    nothing."""
    mine = {number(x["topic"]) for x in standards()}
    book.everywhere = [e for e in book.everywhere if e.id not in mine] + [
        Line(
            id=number(x["topic"]),
            topic=x["topic"],
            text=x["text"].strip(),
            origin="usual",
            reason=ADDED,
        )
        for x in standards()
        if _holds(book, x["when"], signs_in)
    ]
