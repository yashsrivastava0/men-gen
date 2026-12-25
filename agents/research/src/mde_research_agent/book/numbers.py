"""New numbers of a book: ``K01``, ``Q07``, ``Y112``. A number is given once and never changed: later rounds go on counting."""

from __future__ import annotations

import re
from collections.abc import Iterable


def number(prefix: str, n: int) -> str:
    return f"{prefix}{n:02d}"


def last_number(prefix: str, ids: Iterable[str]) -> int:
    found = [int(m[1]) for i in ids if (m := re.fullmatch(rf"{prefix}(\d+)", i))]
    return max(found, default=0)
