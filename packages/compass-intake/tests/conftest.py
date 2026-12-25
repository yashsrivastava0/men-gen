"""``test_research_book.py`` is agent 2's own test, copied unchanged to the same path so that a later merge does not collide.
It reads agent 2's example book and its change of ``read_research``; until that branch is merged neither is here."""

from __future__ import annotations

from pathlib import Path

_EXAMPLE = (
    Path(__file__).resolve().parents[3] / "agents/research/tests/fixtures/book/example-book.json"
)
collect_ignore = [] if _EXAMPLE.is_file() else ["test_research_book.py"]
