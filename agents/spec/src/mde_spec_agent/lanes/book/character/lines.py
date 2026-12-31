"""What the calls about the look are given, and how a baseline reads it back: the lines of the package as ``blocks.py``
writes them (``LOOK.colours [said] Name: description (wish) Not chosen: a, b. (WRD-006)``)."""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass

from mde_spec_agent.lanes.book.blocks import (
    lines_text,
    people_text,
    points_text,
    refused_text,
    words_text,
)
from mde_spec_agent.lanes.book.character.schema import CharacterIn
from mde_spec_core.book import Book
from mde_spec_core.book.look_colours import tidy

LOOK, ABOUT = "LOOK", ("APP", "NICHE")
# rules that say how something must look; all others are for the screens
ABOUT_LOOKS = re.compile(
    r"\b(points?|letters?|typefaces?|fonts?|colou?rs?|contrast|dark|bright|readable|legible)\b",
    re.I,
)
_ROW = re.compile(r"^(?P<id>[A-Z]+(?:-\d+)?(?:\.\w+)*) \[(?P<mark>\w+)\] (?P<text>.*)$")
_WORDS = re.compile(r"\s*\((?:WRD-\d+(?:, )?)+\)")
_BECAUSE = re.compile(r"\s*\(guessed because .*\)$")
_POINTS = re.compile(
    r"\b(?:no|not|never|at least|minimum)\b.*?\b(\d{2})\s*(?:points?|pt|px)\b", re.I
)
_OTHER_SIZE = re.compile(r"\b(?:buttons?|rows?|fields?|touch\w*|targets?|keys?|cards?|pictures?|margins?|gaps?|corners?)\b", re.I)  # fmt: skip


@dataclass(frozen=True)
class Row:
    id: str
    mark: str
    text: str


@dataclass(frozen=True)
class Pick:
    """A choice made with agent 1: its name, the words beside it, and how firm it is."""

    name: str = ""
    description: str = ""
    strength: str = "wish"
    mark: str = "guess"

    @property
    def given(self) -> bool:
        """Did anybody choose something? "You decide" leaves it open."""
        return bool(self.name) and not self.name.casefold().startswith("you decide")


def rows_of(text: str) -> list[Row]:
    out = []
    for line in text.splitlines():
        m = _ROW.match(line.strip())
        if m:
            said = _WORDS.sub("", _BECAUSE.sub("", m["text"]))
            out.append(Row(m["id"], m["mark"], said.strip()))
    return out


def pick_of(rows: Iterable[Row], line: str) -> Pick:
    row = next((r for r in rows if r.id == line), None)
    if row is None:
        return Pick()
    m = re.match(r"^(?P<what>.*?)\s*\((?P<strength>wish|rule)\)", row.text)
    name, _, description = (m["what"] if m else row.text).partition(": ")
    return Pick(name.strip(), description.strip(), m["strength"] if m else "wish", row.mark)


def palette_of(rows: Iterable[Row]) -> dict[str, str]:
    """Role -> colour of ``LOOK.palette``; empty when the package has none."""
    text = next((r.text for r in rows if r.id == "LOOK.palette"), "")
    found = re.findall(r"(\w+) (#[0-9A-Fa-f]{6})\b", text)
    return {role: tidy(colour) for role, colour in found}


def smallest_points(text: str) -> int:
    """The smallest letters somebody asked for ("no text under 16 points"), or 0."""
    parts = re.split(
        r"[.,;:\n]|\b(?:and|but|while)\b", text
    )  # "..., and every button is at least 48 points high"
    return max((int(x) for p in parts if not _OTHER_SIZE.search(p) for x in _POINTS.findall(p)), default=0)  # fmt: skip


def typed(pick: Pick) -> bool:
    """Did the person write something beside this choice? What follows "no" or "not" names no colour to keep."""
    return pick.mark == "said" and bool(pick.description)


def character_in(book: Book, research: str = "") -> CharacterIn:
    """Everything the character rests on, and nothing else: whatever stands here makes the looks new when it changes."""
    look = [x for x in book.lines if x.record == LOOK]
    screens = [
        f"{b.id} {b.name}{' (main)' if b.main else ''}: "
        + " ".join(x.text for x in book.lines if x.record == b.id and x.kind == "purpose")
        for b in book.briefs
    ]
    things = [x.text for x in book.lines if x.kind == "thing"]
    # the rules of the package, not those that settling adds: how the app looks does not hang on them
    approved = {x.record for x in book.lines if x.kind == "rule"}
    rules = [x for x in book.rules if x.id in approved and ABOUT_LOOKS.search(x.text)]
    return CharacterIn(
        look=lines_text(book, records=[LOOK]),
        look_words=words_text(book, [w for x in look for w in x.words]),
        about="\n".join(x for x in (lines_text(book, records=ABOUT), people_text(book)) if x),
        screens="\n".join(screens),
        things=", ".join(things),
        words=words_text(book, [x.id for x in book.lines if x.kind == "words"]),
        rules="\n".join(f"{x.id} {x.text}" for x in rules),
        points=points_text(book, [LOOK, *ABOUT]),
        refused=refused_text(book),
        research=research,
    )
