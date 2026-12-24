"""What a check of the book is (prompt 16, section 10): a plain function from the book to findings.

Each module ``checks_*.py`` holds a table ``CHECKS`` from the number of section 10 to its function; ``checks.run_checks``
runs them all. A finding names the record and the **order** that would close it (``screen_works:SCR-003``), so that one
re-ask can be sent with the exact message. What is still open afterwards becomes a flag: a flagged hole is honest, a hidden
one is a bug.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Any, Literal

from .base import Rec
from .book import Book
from .limits import BookLimits, limits


class Finding(Rec):
    check: int
    where: str  # a record id, or a file for the checks that read files
    what: str  # what is wrong, in words a writer can act on
    fix: str = ""
    severity: Literal["hole", "note"] = "hole"
    order: str = ""  # "<call>:<record id>"; "" when no call can close it


@dataclass
class CheckInput:
    book: Book
    limits: BookLimits = field(default_factory=limits)
    files: Mapping[str, str] = field(default_factory=dict)  # the printed book, path -> text
    plan: Mapping[str, Any] = field(default_factory=dict)  # build/plan.json
    memory: tuple[Mapping[str, Any], ...] = ()  # looks already given out (section 6.4)


Check = Callable[[CheckInput], list[Finding]]
