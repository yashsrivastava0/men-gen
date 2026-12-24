"""How much a book may use, from ``data/book/limits.yaml``."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.domain.book_work import BookLimits

DATA = Path(__file__).resolve().parent.parent / "data" / "book"


@lru_cache(maxsize=1)
def _rows() -> dict[str, dict[str, Any]]:
    return yaml.safe_load((DATA / "limits.yaml").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def limits_for(size: str) -> tuple[BookLimits, str]:
    """``(limits, note)`` of a size; an unknown size takes the small row. The note is for the reader of the book."""
    rows = _rows()
    row = rows.get(size) or rows["small"]
    note = str(row.get("note", ""))
    if "takes" in row:
        row = rows[str(row["takes"])]
    return BookLimits.model_validate({k: v for k, v in row.items() if k != "note"}), note
