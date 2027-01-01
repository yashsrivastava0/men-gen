"""Every choice of the person still stands: code checks it, not a model.

Only a choice the person made (mark "said") is put back, and only where nothing that binds carries it: colours as hex
values in ``character.must_hold``; a style or layout they made a rule, and letters they named, in ``must_hold``; what the
app must not look like in ``must_not``; phones and payment in the lines about the app. Put back once, it is found there
the next time, so a good book is not touched.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from mde_spec_core.book import Book, PackageLine

_HEX = re.compile(r"\b([a-z_]+) (#[0-9A-Fa-f]{6})\b")
_STRENGTH = re.compile(r"\s*\((wish|rule)\)")
_NOTES = re.compile(r"\s*\((?:WRD-\d+(?:, )?)+\)|\s*\(guessed because [^)]*\)")
_WORD = re.compile(r"[a-z0-9]{4,}")
_FILLER = frozenset(
    {
        "that",
        "this",
        "with",
        "from",
        "have",
        "must",
        "should",
        "will",
        "into",
        "only",
        "every",
        "look",
        "looks",
        "like",
    }
)
NAMED_ROLES = ("main", "ground")


@dataclass
class Restored:
    hold: list[str] = field(default_factory=list)  # to character.must_hold
    refuse: list[str] = field(default_factory=list)  # to character.must_not
    open: list[tuple[str, str, str]] = field(default_factory=list)  # (node, reason, change)


def _plain(text: str) -> str:
    return " ".join(_NOTES.sub("", _STRENGTH.sub("", text)).split())


def _words(text: str) -> set[str]:
    return set(_WORD.findall(text.lower())) - _FILLER


def carried(choice: str, holders: list[str]) -> bool:
    """Is it said there, in whatever words? Half of its words are enough: a wrong "missing" would add a second saying of
    the same thing to a good book."""
    wanted = _words(choice)
    if not wanted:
        return True
    return len(wanted & _words(" ".join(holders))) * 2 >= len(wanted)


def _colours_of_looks(book: Book) -> set[str]:
    out: set[str] = set()
    for look in book.looks:
        for c in (*look.colours, *look.other_colours):
            out |= {c.light.upper(), c.dark.upper()}
        for own in look.own_colours:
            out |= {own.light.upper(), own.dark.upper()}
    return out


def _colours(book: Book, lines: dict[str, PackageLine], out: Restored) -> None:
    palette, chosen = lines.get("LOOK.palette"), lines.get("LOOK.colours")
    if palette is None or not any(x is not None and x.mark == "said" for x in (palette, chosen)):
        return
    name = _plain(palette.text).partition(":")[0]
    if name.casefold().startswith("you decide"):
        return
    found = {role: value.upper() for role, value in _HEX.findall(palette.text)}
    held = "\n".join(book.character.must_hold).upper()
    in_looks = _colours_of_looks(book)
    for role in NAMED_ROLES:
        value = found.get(role)
        if not value or value in held:
            continue
        out.hold.append(f"The {role} colour the person chose, {name}. ({role} {value})")
        if in_looks and value not in in_looks:
            out.open.append(("LOOK", f"No look uses {value}, the {role} colour the person chose.", "Use the person's colour in the looks."))  # fmt: skip


def missing_choices(book: Book) -> Restored:
    out = Restored()
    lines = {x.id: x for x in book.lines}
    _colours(book, lines, out)
    held = book.character.must_hold
    for x in book.lines:
        if x.mark != "said":
            continue
        text = _plain(x.text)
        strength = _STRENGTH.search(x.text)
        if x.record == "LOOK" and x.kind in ("style", "main_screen"):
            rule = strength is not None and strength.group(1) == "rule"  # a wish does not bind
            if rule and not carried(text, held):
                out.hold.append(text)
        elif x.record == "LOOK" and x.kind in ("letters", "fonts") and not carried(text, held):
            out.hold.append(text)
        elif x.record == "LOOK" and x.kind == "must_not_look_like":
            if not carried(text, book.character.must_not):
                out.refuse.append(text)
        elif x.record == "APP" and x.kind in ("devices", "money"):  # noqa: SIM102
            if not carried(text, [*(a.text for a in book.app), *held]):
                out.hold.append(text)
    return out
