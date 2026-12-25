"""What the printer writes with: the words of ``data/book/print.yaml``, the escaping of text from the web, the marks and a
writer that keeps one address for every line it writes."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.domain.book import Line

_DATA = Path(__file__).resolve().parents[1] / "data" / "book" / "print.yaml"

_AMP = re.compile(r"&(?=#?\w+;)")
_MARKDOWN = re.compile(r"([\\`*|])")
# only here a bracket makes a link or a picture; "[day]" in a text of the app stays as it is
_LINK = re.compile(r"\](?=[(\[:]|$)|!(?=\[)")
_UNDERSCORE = re.compile(r"(?<![^\W_])_|_(?![^\W_])")  # not inside a word
_UNESCAPE = re.compile(r"\\([\\`*_\[\]!|#+\-.=~])")


@lru_cache(maxsize=1)
def words() -> dict[str, Any]:
    return yaml.safe_load(_DATA.read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def esc(text: object) -> str:
    """Text of the web or the package on one line, so that it cannot make a heading, break a table, or add a link or a
    picture. ``unesc`` gives the words back."""
    flat = " ".join(str(text).split())
    flat = _AMP.sub("&amp;", flat)
    flat = _MARKDOWN.sub(r"\\\1", flat)
    flat = _LINK.sub(r"\\\g<0>", flat)
    flat = _UNDERSCORE.sub(r"\\_", flat)
    flat = flat.replace("<", "&lt;").replace(">", "&gt;")
    return flat.replace("://", "&#58;//").replace("www.", "www&#46;")


def unesc(text: str) -> str:
    out = _UNESCAPE.sub(r"\1", text)
    for entity, char in (("&#58;", ":"), ("&#46;", "."), ("&lt;", "<"), ("&gt;", ">")):
        out = out.replace(entity, char)
    return out.replace("&amp;", "&")


def link(url: str) -> str:
    """An address of a source as it is, with the marks of markdown percent-encoded."""
    return re.sub(r"[\s<>\[\]()|`\"'\\]", lambda m: f"%{ord(m[0]):02X}", url)


class Writer:
    """Lines with the address of the record each comes from ("" for a heading or a gap between blocks)."""

    def __init__(self) -> None:
        self.lines: list[str] = []
        self.addresses: list[str] = []

    def add(self, text: str, address: str = "") -> None:
        self.lines.append(text)
        self.addresses.append(address)

    def gap(self) -> None:
        if self.lines and self.lines[-1]:
            self.add("")

    def heading(self, level: int, text: str) -> None:
        self.gap()
        self.add(f"{'#' * level} {text}")
        self.add("")

    def label(self, text: str, address: str = "") -> None:
        """A small title of a list inside a sheet."""
        self.gap()
        self.add(f"**{text}**", address)

    def para(self, text: str, address: str) -> None:
        """A line of its own, so that markdown does not join it to the list above."""
        self.gap()
        self.add(text, address)
        self.add("")

    def item(self, text: str, address: str, *, indent: int = 0) -> None:
        self.add(f"{'  ' * indent}- {text}", address)

    def field(self, name: str, value: str, address: str) -> None:
        """``name: value``; nothing when the value is empty."""
        if value:
            self.add(f"- {name}: {value}", address)

    def table(self, head: Sequence[str], rows: Iterable[tuple[Sequence[str], str]]) -> None:
        self.gap()
        self.add("| " + " | ".join(head) + " |")
        self.add("|" + " --- |" * len(head))
        for cells, address in rows:
            self.add("| " + " | ".join(cells) + " |", address)
        self.gap()

    def text(self) -> str:
        while self.lines and not self.lines[-1]:
            self.lines.pop()
            self.addresses.pop()
        return "\n".join(self.lines) + "\n"


def mark_of(line: Line) -> str:
    """The short, even form: ``[Found K03, K07]``."""
    name = words()["marks"][line.mark]
    return f"[{name} {', '.join(line.finds)}]" if line.finds else f"[{name}]"


def marked(line: Line, lead: str = "") -> str:
    head = f"{lead}: " if lead else ""
    return f"{head}{esc(line.text)} {mark_of(line)}"


def ids(values: Sequence[str]) -> str:
    return ", ".join(esc(v) for v in values)


def joined(values: Sequence[str]) -> str:
    """Values one after the other: a semicolon between names, nothing more after a whole sentence."""
    out = "; ".join(esc(v) for v in values)
    return re.sub(r"(?<=[.!?]);(?= )", "", out)
