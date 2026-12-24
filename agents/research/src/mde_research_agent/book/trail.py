"""Reading the trace: the run as a tree, and the way back from a line of the book to its order."""

from __future__ import annotations

from pathlib import Path


def tree(run: Path) -> str:
    """The run with times and counts, and where searches were wasted."""
    raise NotImplementedError


def why(run: Path, address: str) -> str:
    """From an address or a number of the book to its finds, pages, searches, questions and orders."""
    raise NotImplementedError
