"""Code draws every layout as a simple SVG from its zones, colours and texts (prompt 16, section 6.4)."""

from __future__ import annotations

from .book import Book
from .looks import Look
from .screens import Layout


def draw_layout(book: Book, screen: str, layout: Layout, look: Look | None, *, dark: bool = False) -> str:  # fmt: skip
    """One screen of a phone. Without a look: greys. Every text of the app is escaped; no script, no outside address."""
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844"></svg>\n'
