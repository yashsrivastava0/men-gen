"""Is a quote on the page? The page readers give markdown, so bold marks, links, tables and headings stand between the words
of a true quote. Both sides are cleaned by the same function, then the engine's own check decides (``core/quotes.py``:
no fuzzy matching)."""

from __future__ import annotations

import html
import re
from functools import lru_cache

from mde_research_agent.core.quotes import NormalizedText, normalize_with_offsets, verify_quote

_RULES: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"<!--.*?-->", re.S), " "),
    (
        re.compile(r"!\[([^\]\n]*)\]\([^)\s]*(?:\s+\"[^\"]*\")?\)"),
        r" \1 ",
    ),  # a picture: its words stay
    (re.compile(r"\[([^\]\n]*)\]\([^)\s]*(?:\s+\"[^\"]*\")?\)"), r"\1"),  # a link: its words stay
    (re.compile(r"\[([^\]\n]+)\]\[[^\]\n]*\]"), r"\1"),
    (re.compile(r"</?[A-Za-z][^<>\n]{0,200}>"), " "),
    (re.compile(r"^\s{0,3}(?:#{1,6}|>+)\s*", re.M), ""),
    (re.compile(r"^\s*(?:[-*+]|\d{1,3}[.)])\s+", re.M), ""),
    (
        re.compile(r"^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$", re.M),
        " ",
    ),  # the line under a table head
    (re.compile(r"\|"), " "),
    (re.compile(r"(\*\*|__|~~|`+)"), ""),
    (re.compile(r"(?<![\w*])\*(?=\S)|(?<=\S)\*(?![\w*])"), ""),
    (re.compile(r"(?<![\w_])_(?=\S)|(?<=\S)_(?![\w_])"), ""),
    (re.compile(r"\\([\\`*_{}\[\]()#+\-.!|>~])"), r"\1"),
    (re.compile(r"[ \t]+([.,;:!?])"), r"\1"),
    (re.compile(r"[ \t]{2,}"), " "),
)


def plain(text: str) -> str:
    """Markdown without its marks. The words, their order and the line breaks stay."""
    out = html.unescape(text)
    for pattern, by in _RULES:
        out = pattern.sub(by, out)
    return out


@lru_cache(maxsize=256)
def _page(text: str) -> NormalizedText:
    return normalize_with_offsets(plain(text))


def quote_on_page(quote: str, page_text: str, *, min_chars: int = 8) -> bool:
    """``page_text`` as the reader gave it. A short quote (a table cell, a button) needs at least ``min_chars``."""
    return verify_quote(_page(page_text), plain(quote).strip(), min_chars=min_chars).ok
