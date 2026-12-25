"""Markdown made plain, so that a true quote is found although the page has bold marks, links or tables between its words.

A page reader gives markdown. A model that quotes it may keep the marks, drop them, or keep only some. The quote check
(``core/quotes.py``) compares text, so both sides are cleaned here in the SAME way first. Cleaning only takes marks away
or turns them into a space: it never changes, adds or moves a word, so it cannot make a different sentence match.

The cleaned text has the same length as the original while it is worked on (a removed character becomes ``GONE``), so the
place of a quote in the page as it was stored is always known (``locate``).
"""

from __future__ import annotations

import html
import re
from functools import lru_cache

from mde_research_agent.core.quotes import NormalizedText, normalize_with_offsets, verify_quote

GONE = "\x00"
_FENCE = re.compile(r"^[ \t]*(?:```|~~~).*$", re.M)
_COMMENT = re.compile(r"<!--.*?-->", re.S)
_TAG = re.compile(r"</?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?/?>")
_IMAGE = re.compile(r"!\[[^\[\]]*\]\((?:[^()\n]|\([^()\n]*\))*\)|!\[[^\[\]]*\]\[[^\[\]]*\]")
_LINK = re.compile(
    r"(?P<a>\[)(?P<words>[^\[\]]*)(?P<b>\](?:\((?:[^()\n]|\([^()\n]*\))*\)|\[[^\[\]\n]*\]))"
)
_DEFINITION = re.compile(r"^[ \t]*\[[^\[\]\n]+\]:[ \t]+\S.*$", re.M)
_TABLE_RULE = re.compile(
    r"^[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(?:\|[ \t]*:?-{2,}:?[ \t]*)*\|?[ \t]*$", re.M
)
_RULE = re.compile(r"^[ \t]*(?:[-*_=][ \t]*){3,}$", re.M)
_HEADING = re.compile(r"^[ \t]*#{1,6}(?=[ \t])|(?<=[^#\s])[ \t]+#{1,6}[ \t]*$", re.M)
_QUOTED = re.compile(r"^[ \t]*(?:>[ \t]?)+", re.M)
_BULLET = re.compile(r"^[ \t]*[-*+•‣▪][ \t]+(?:\[[ xX]\][ \t]+)?", re.M)
_NUMBER = re.compile(r"^[ \t]*\d{1,3}[.)][ \t]+", re.M)
_ESCAPE = re.compile(r"\\(?=[!-/:-@\[-`{-~])")
_ENTITY = re.compile(r"&(?:#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|[A-Za-z][A-Za-z0-9]{1,30});")
_UNDERSCORE = re.compile(r"(?<![^\W_])_+|_+(?![^\W_])")
_SIGNS = re.compile(r"\*+|`+|~~+")
_PIPE = re.compile(r"\|")
# What is left of a mark when somebody writes a list or a table on one line, or cuts a link in the middle. It is no word.
_HALF_LINK = re.compile(r"\]\([^()\s]*(?:\([^()\s]*\)[^()\s]*)*(?:\)|$)")
_ALONE = re.compile(r"(?<!\S)(?:[-–—*+•‣▪>]|#{1,6})(?!\S)|[\[\]]")
_BLANK_LINES = re.compile(r"\n[ \t]*(?:\n[ \t]*)+")
_SPACES = re.compile(r"[ \t]{2,}")


def _gone(match: re.Match[str]) -> str:
    return GONE * len(match.group(0))


def _space(match: re.Match[str]) -> str:
    return " " + GONE * (len(match.group(0)) - 1)


def _entity(match: re.Match[str]) -> str:
    """The sign an entity stands for, in the place of the entity."""
    sign = html.unescape(match.group(0))
    return sign + GONE * (len(match.group(0)) - len(sign)) if len(sign) == 1 else match.group(0)


def _link(match: re.Match[str]) -> str:
    return GONE + match["words"] + GONE * len(match["b"])


def _same_length(text: str, *, numbers: bool, on_one_line: bool = False) -> str:
    """``text`` with every mark replaced by ``GONE`` (or a space), character for character in its old place.

    ``on_one_line``: marks inside a line go too, for a quote that was written on one line or cut in the middle of a link."""
    text = text.replace(GONE, " ")
    for rx in (_COMMENT, _FENCE, _DEFINITION, _IMAGE):
        text = rx.sub(_gone, text)
    for _ in range(3):  # a picture inside a link, a link inside a link
        text = _LINK.sub(_link, text)
    text = _TAG.sub(_space, text)
    for rx in (_TABLE_RULE, _RULE, _HEADING, _QUOTED, _BULLET):
        text = rx.sub(_gone, text)
    if numbers:
        text = _NUMBER.sub(_gone, text)
    text = _ESCAPE.sub(_gone, text)
    text = _ENTITY.sub(_entity, text)
    text = _PIPE.sub(" ", text)
    text = _SIGNS.sub(_gone, text)
    if on_one_line:
        text = _ALONE.sub(_gone, _HALF_LINK.sub(_gone, text))
    return _UNDERSCORE.sub(_gone, text)


def plain(text: str, *, numbers: bool = False) -> str:
    """Markdown as plain text, line by line. ``numbers`` also takes the numbers of a numbered list away."""
    return _words(text, numbers=numbers)


def _words(text: str, *, numbers: bool, on_one_line: bool = False) -> str:
    out = _same_length(text, numbers=numbers, on_one_line=on_one_line).replace(GONE, "")
    return _BLANK_LINES.sub("\n\n", _SPACES.sub(" ", out)).strip()


@lru_cache(maxsize=32)
def _cleaned(page: str, numbers: bool, on_one_line: bool) -> tuple[NormalizedText, list[int]]:
    """The cleaned page and the old place of each of its characters. Kept, because one page backs many quotes."""
    same = _same_length(page, numbers=numbers, on_one_line=on_one_line)
    kept = [i for i, ch in enumerate(same) if ch != GONE]
    return normalize_with_offsets("".join(same[i] for i in kept)), kept


def _span(
    page: str, quote: str, *, numbers: bool, on_one_line: bool = False
) -> tuple[int, int] | None:
    """Where the quote stands in the page as it was stored, or ``None``."""
    clean, kept = _cleaned(page, numbers, on_one_line)
    check = verify_quote(clean, _words(quote, numbers=numbers, on_one_line=on_one_line))
    if not check.ok or check.end <= check.start:
        return None
    return kept[check.start], kept[check.end - 1] + 1


def locate(page: str, quote: str) -> tuple[int, int] | None:
    """``(start, end)`` of the quote in the stored page, or ``None`` when its words do not stand there in this order.

    Tried with the numbers of a numbered list; without them, because a quote over two steps often drops them; and both once
    more without the marks inside a line, because a passage is often quoted on one line ("choose: - all - none", "said: >
    Too late. ## How it works 1. Open it")."""
    if not quote.strip():
        return None
    return (
        _span(page, quote, numbers=False)
        or _span(page, quote, numbers=True)
        or _span(page, quote, numbers=True, on_one_line=True)
        or _span(page, quote, numbers=False, on_one_line=True)
    )


def quote_on_page(page: str, quote: str) -> bool:
    """Do the words of the quote stand on the page? The one check everybody uses for a page that is markdown."""
    return locate(page, quote) is not None


_PICTURE_IN_LINK = re.compile(r"\[[ \t\n]*(!\[[^\[\]]*\]\(\))[ \t\n]*\]\([^()\n]*\)")
_LINK_NOT_PICTURE = re.compile("(?<!!)" + _LINK.pattern)
_ALT = re.compile(r"!\[([^\[\]]*)\]")


def _short_picture(match: re.Match[str]) -> str:
    alt = _ALT.match(match.group(0))
    words = " ".join(alt[1].split()) if alt else ""
    return f"![{words}]()" if words else ""


def readable(text: str) -> str:
    """The page as a model reads it: words, headings, lists and tables stay, the long addresses of links and pictures
    go. A picture stays as ``![its words]()``, which ``locate`` takes out of a quote just like the full form."""
    text = _DEFINITION.sub("", _COMMENT.sub("", text))
    text = _IMAGE.sub(_short_picture, text)
    text = _PICTURE_IN_LINK.sub(r"\1", text)
    for _ in range(2):
        text = _LINK_NOT_PICTURE.sub(lambda m: m["words"], text)
    return re.sub(r"\n[ \t]*(?:\n[ \t]*){2,}", "\n\n", text).strip()


_LINK_TO = re.compile(
    r"(?<!!)\[([^\[\]\n]{2,400})\]\((https?://[^\s()]+(?:\([^\s()]*\)[^\s()]*)?)[^)\n]*\)"
)


def links_in(text: str) -> list[tuple[str, str]]:
    """``(address, words)`` of every link that stands in a markdown text, each address once, in their order."""
    out: dict[str, str] = {}
    for words, url in _LINK_TO.findall(text):
        out.setdefault(url, " ".join(words.replace("#", " ").replace("*", " ").split()))
    return [(u, w) for u, w in out.items() if w]
