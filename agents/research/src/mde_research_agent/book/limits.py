"""The limits of a run, from ``data/book/limits.yaml``. A run may lower or raise single ones (``--set pages=80``)."""

from __future__ import annotations

from collections.abc import Mapping
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ConfigDict

DATA = Path(__file__).resolve().parent.parent / "data" / "book"


class Limits(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    apps: int
    searches: int
    extra_searches: int
    store_searches: int
    pages: int
    gap_rounds: int
    pictures: int
    book_pages_from: int
    chars_per_book_page: int
    page_chars: int
    read_chars: int
    side_by_side: int
    hits_per_search: int
    pages_per_search: int
    help_links_per_app: int
    questions_per_order: int
    searches_per_question: int
    orders_per_question_call: int
    finds_per_page: int
    finds_per_check: int
    finds_per_sheet: int
    finds_per_main_sheet: int
    builder_questions: int
    sheets_per_check: int
    short_sheets_per_call: int
    pictures_per_app: int
    picture_bytes: int
    picture_min_bytes: int
    gap_stops_below: float
    offers: int


@lru_cache(maxsize=1)
def _raw() -> dict[str, Any]:
    return yaml.safe_load((DATA / "limits.yaml").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def limits_for(size: str, changes: Mapping[str, Any] | None = None, *, parts: int = 0) -> Limits:
    """``small``, ``medium`` or ``large``; an unknown size counts as large. ``parts``: the features, paths and screens of
    the app, by which a large app's ceilings of searches and pages grow."""
    raw = _raw()
    own = dict(raw.get(size) or raw["large"])
    for name in ("searches", "pages"):
        each = own.pop(f"{name}_per_part", 0)
        own[name] = max(own[name], each * parts)
    return Limits.model_validate({**raw["common"], **own, **(changes or {})})
