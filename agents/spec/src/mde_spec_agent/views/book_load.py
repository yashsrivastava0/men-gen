"""The records of a book run, for the views and the second yes. The only place in them that reads files."""

from __future__ import annotations

from mde_spec_agent.run.store import NotFound, RunStore
from mde_spec_core.book import Book, loads

RECORDS = "book/records.json"
PLAN = "book/build/plan.json"
CHECKS = "book-checks.json"


def load_book(store: RunStore, run_id: str, folder: str = "") -> Book | None:
    """``folder``: a copy of the run's files inside its folder (``run/kept.py``)."""
    try:
        return loads(store.read_text(run_id, f"{folder}/{RECORDS}" if folder else RECORDS))
    except NotFound:
        return None


def book_files(store: RunStore, run_id: str) -> list[str]:
    """Every file of the printed book, as paths inside ``book/``."""
    root = store.run_dir(run_id) / "book"
    if not root.is_dir():
        return []
    return sorted(p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file())
