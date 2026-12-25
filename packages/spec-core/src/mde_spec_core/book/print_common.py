"""Small helpers of the printer: the origin letter, escaping, tables that leave empty columns out."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence

from .base import Sourced
from .works import Decision

LETTERS = {"said": "S", "approved": "A", "found": "F", "usual": "U", "decided": "D", "open": "O"}
ORIGIN_KEY = (
    "S said by the user, A approved by the user, F found in research, U usual, "
    "D decided by Spec (with the reason), O open (with the stand-in)"
)


def clean(text: object) -> str:
    """One line of text, safe inside markdown: a text of the app never turns into markup."""
    return " ".join(str(text).split()).replace("<", "&lt;")


def bare(text: object) -> str:
    """Without its full stop, to stand inside a list or a bracket."""
    line = clean(text)
    return line if line.endswith("...") else line.rstrip(".;, ")


def ended(text: object) -> str:
    """With exactly one full stop at the end; nothing stays nothing."""
    line = clean(text)
    return line if not line or line[-1] in ".!?”" else f"{line}."


def listed(items: Iterable[object]) -> str:
    """Several sentences in one line: ``one; two.``"""
    return ended("; ".join(b for x in items if (b := bare(x))))


def cell(text: object) -> str:
    return clean(text).replace("|", "\\|")


_SETTLED = re.compile(r"^settled in ((?:[A-Z]{3}[-.][\w.]+(?:, )?)+)$")


def settled_in(reason: str) -> str:
    """ "settled in DEC-016, DEC-017" says no more than the two numbers."""
    found = _SETTLED.match(reason.strip())
    return found[1] if found else reason


def mark(rec: Sourced) -> str:
    """The origin of a line for somebody who builds: why something was decided stands in the shared files."""
    return f"({LETTERS[rec.origin]})" if rec.origin == "decided" else tag(rec)


def tag(rec: Sourced) -> str:
    """The origin in one letter, in brackets; a decided or open line says why or what stands in."""
    letter = LETTERS[rec.origin]
    if rec.origin == "decided" and rec.reason:
        return f"({letter}: {clean(settled_in(rec.reason))})"
    if rec.origin == "open" and rec.stand_in:
        if clean(rec.stand_in) == clean(
            getattr(rec, "text", "")
        ):  # the line itself is what stands in
            return f"({letter}: this counts until it is answered)"
        return f"({letter}: until answered, {clean(rec.stand_in)})"
    if rec.origin == "found":
        finds = [x for x in rec.from_lines if x[:1] in "KYDJHEX" and x[1:].isdigit()]
        if finds:
            return f"({letter} {', '.join(finds)})"
    return f"({letter})"


def joined(items: Iterable[object], sep: str = ", ") -> str:
    return sep.join(str(x) for x in items if str(x))


def bundled(names: Iterable[str]) -> str:
    """Names with dots, those with the same beginning once: ``order.lines.{name, price}, me.id``."""
    groups: dict[str, list[str]] = {}
    for name in dict.fromkeys(x for x in names if x):
        head, _, last = name.rpartition(".")
        groups.setdefault(head or name, []).append(last if head else "")
    out: list[str] = []
    for head, ends in groups.items():
        inner = [x for x in ends if x]
        if "" in ends:
            out.append(head)
        if len(inner) > 1:
            out.append(f"{head}.{{{', '.join(inner)}}}")
        elif inner:
            out.append(f"{head}.{inner[0]}")
    return ", ".join(out)


def pairs(items: Iterable[tuple[str, object]]) -> list[str]:
    """``- **Label:** value`` for every value that is not empty."""
    return [f"- **{label}:** {clean(value)}" for label, value in items if str(value).strip()]


def bullets(items: Iterable[str]) -> list[str]:
    return [f"- {x}" for x in items if x]


def table(head: Sequence[str], rows: Iterable[Sequence[object]]) -> list[str]:
    """A markdown table; a column that is empty in every row is left out, no rows gives nothing."""
    body = [[cell(x) for x in row] for row in rows]
    if not body:
        return []
    keep = [i for i in range(len(head)) if any(row[i] for row in body)]
    if not keep:
        return []
    out = ["| " + " | ".join(head[i] for i in keep) + " |", "|" + " --- |" * len(keep)]
    return out + ["| " + " | ".join(row[i] for i in keep) + " |" for row in body]


def section(title: str, lines: Sequence[str], level: int = 2) -> list[str]:
    return [f"{'#' * level} {clean(title)}", "", *lines, ""] if lines else []


def doc(title: str, *blocks: Sequence[str]) -> str:
    """The file, or "" when there is nothing but the title."""
    body = [x for b in blocks for x in b]
    if not any(x.strip() for x in body):
        return ""
    text = "\n".join([f"# {clean(title)}", "", *body]).rstrip()
    while "\n\n\n" in text:
        text = text.replace("\n\n\n", "\n\n")
    return text + "\n"


def for_everybody(d: Decision) -> bool:
    """A decision about the behaviour everywhere: every screen has to know it."""
    return any(x.startswith("EVW") for x in d.about)
