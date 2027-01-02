"""How names are compared: ``listItem``, ``list_items`` and ``ListItems`` are one name in three spellings."""

from __future__ import annotations

import re
import unicodedata

# no field, screen, call, thing or component may be called like a word of the language the app is written in
RESERVED = frozenset(
    ["break", "case", "catch", "class", "const", "continue", "debugger", "default", "delete", "do", "else", "enum", "export", "extends", "false", "finally", "for", "function", "if", "import", "in", "instanceof", "new", "null", "return", "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void", "while", "with", "yield", "let", "static", "await", "async", "implements", "interface", "package", "private", "protected", "public", "arguments", "eval", "constructor", "toString", "valueOf", "hasOwnProperty"]
)  # fmt: skip


def words_of(text: str) -> list[str]:
    """``Order for {day}``, ``orderLine``, ``order_line`` as plain words in lower case, ASCII only."""
    flat = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    flat = re.sub(r"['’]s\b", "", flat).replace("'", "")
    flat = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", flat)
    return [w.lower() for w in re.findall(r"[A-Za-z0-9]+", flat)]


def alike(name: str) -> str:
    """Two spellings of one name give the same: ``listItem``, ``list_items``, ``ListItems``."""
    words = words_of(name)
    if words and len(words[-1]) > 3:
        words[-1] = re.sub(r"(?<=[^s])s$", "", words[-1])
    return "".join(words)


def values_of(path: str) -> list[str]:
    """The names of the values in an address: ``/items/:item_id`` and ``/items/{item_id}`` both give ``item_id``."""
    return re.findall(r"[:{]([A-Za-z_]\w*)", path)


def shape_of(path: str) -> str:
    """The address without the names of its values: two addresses of one shape cannot be told apart."""
    return re.sub(r":\w+|\{\w+\}", ":", path.rstrip("/")) or "/"
