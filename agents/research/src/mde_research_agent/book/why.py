"""Reads a trace back: ``trace <run>`` and ``why <run> <line or number>``. Wave 0 holds only the entrances."""

from __future__ import annotations

from pathlib import Path


def show_trace(folder: Path) -> str:
    raise NotImplementedError("wave 1")


def why(folder: Path, what: str) -> str:
    """The way back from a line or number of the book: line, find, page, search, question, order."""
    raise NotImplementedError("wave 1")
