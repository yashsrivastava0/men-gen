"""What Research takes from the complete package (``brief.package``), when an export carries one.

The older engine needs little of it (``read_notes``): what was refused (never to be researched or suggested), what to look
up and which package numbers each look-up helps, which older records are only guesses, and the size. The research book needs
all 14 parts (``read_package``). A small tolerant reading of its own (Research imports no other agent and not Spec's
reader): a broken record is left out, never an exception.
"""

from __future__ import annotations

import re
from collections.abc import Iterator, Mapping
from dataclasses import dataclass, field
from typing import Any

from mde_research_agent.intake.tolerant import m, rows, s, strs

NEVER_KINDS = ("refused", "not_picked", "not_possible")  # "later" is only not built yet
SOFT_MARKS = ("guess", "open")  # never to be treated as fact
SIZES = ("small", "medium", "large")
_REF_LISTS = ("features", "screens", "rules", "things", "paths", "people", "messages")


@dataclass(frozen=True)
class LookUp:
    id: str
    ref: str
    question: str
    helps: tuple[str, ...]
    here: str
    mark: str


@dataclass(frozen=True)
class PackageNotes:
    size: str = ""
    refused: tuple[str, ...] = ()  # each refused name, the other names it goes by included
    look_ups: tuple[LookUp, ...] = ()
    soft: Mapping[str, str] = field(default_factory=dict)  # older id -> guess | open
    numbers: Mapping[str, str] = field(default_factory=dict)  # older id -> package number


def read_notes(brief: Mapping[str, Any]) -> PackageNotes:
    """Empty notes for every export without a package."""
    pack = m(brief.get("package"))
    if not pack:
        return PackageNotes()
    refused: list[str] = []
    for n in rows(pack.get("not_included"), "what"):
        if (s(n.get("kind")) or "refused") != "later":
            refused += [s(n.get("what")), *strs(n.get("also_called"))]
    look_ups = tuple(
        LookUp(
            id=str(r["id"]),
            ref=s(r.get("ref")),
            question=s(r.get("question")),
            helps=strs(r.get("helps")),
            here=s(r.get("here")),
            mark=s(r.get("mark")),
        )
        for r in rows(pack.get("look_ups"), "id", "question")
    )
    soft: dict[str, str] = {}
    numbers: dict[str, str] = {}
    for name in _REF_LISTS:
        for r in rows(pack.get(name), "id", "ref"):
            ref = str(r["ref"])
            numbers[ref] = str(r["id"])
            if s(r.get("mark")) in SOFT_MARKS:
                soft[ref] = s(r.get("mark"))
    size = s(pack.get("size")).lower()
    return PackageNotes(
        size=size if size in SIZES else "",
        refused=tuple(dict.fromkeys(x for x in refused if x)),
        look_ups=look_ups,
        soft=soft,
        numbers=numbers,
    )


# ------------------------------------------------------------------------------------- all 14 parts, for the research book

RECORD_LISTS = (
    "people",
    "groups",
    "features",
    "not_included",
    "paths",
    "rules",
    "messages",
    "things",
    "services",
    "screens",
    "assumed",
    "please_check",
    "open_points",
    "look_ups",
    "words",
)
"""The lists of the package whose records carry a number."""
_COLOUR = re.compile(r"#[0-9A-Fa-f]{3,8}")
_NOT_WORDS = frozenset(
    {
        "id",
        "ref",
        "mark",
        "words",
        "edited",
        "origin",
        "source",
        "state",
        "strength",
        "area",
        "kind",
    }
)


@dataclass(frozen=True)
class Said:
    """A sentence of the package and how sure it is (said, usual, guess, open)."""

    text: str = ""
    mark: str = ""


@dataclass(frozen=True)
class Package:
    """The package as it came: every record is a mapping with a number, everything else is empty when it is broken."""

    raw: Mapping[str, Any]
    records: Mapping[str, tuple[Mapping[str, Any], ...]]
    size: str = ""

    def part(self, name: str) -> Mapping[str, Any]:
        """A part that is one record (``app``, ``niche``, ``look``)."""
        return m(self.raw.get(name))

    def list(self, name: str) -> tuple[Mapping[str, Any], ...]:
        return self.records.get(name, ())


def said(value: Any) -> Said:
    """A sentence of the package, also when it is a plain text."""
    if isinstance(value, Mapping):
        return Said(s(value.get("text")) or s(value.get("label")), s(value.get("mark")))
    return Said(s(value))


def sayings(value: Any) -> tuple[Said, ...]:
    """Every sentence of a list; empty ones are left out."""
    if not isinstance(value, (list, tuple)):
        value = [value] if value else []
    return tuple(x for x in map(said, value) if x.text)


def read_package(brief: Mapping[str, Any]) -> Package:
    """All parts of the package. A record without a number and a number that comes twice are left out."""
    raw = m(brief.get("package"))
    records: dict[str, tuple[Mapping[str, Any], ...]] = {}
    seen: set[str] = set()
    for name in RECORD_LISTS:
        kept = []
        for r in rows(raw.get(name), "id"):
            number = str(r["id"]).strip()
            if number and number not in seen:
                seen.add(number)
                kept.append(r)
        records[name] = tuple(kept)
    size = s(raw.get("size")).lower()
    return Package(raw=raw, records=records, size=size if size in SIZES else "")


def every_text(node: Any) -> Iterator[str]:
    """Every text somebody can read in a part of the package; bookkeeping (numbers, marks, sources) and colour codes are
    skipped: their digits would look like figures of the package."""
    if isinstance(node, str):
        if node.strip() and not _COLOUR.fullmatch(node.strip()):
            yield node.strip()
    elif isinstance(node, Mapping):
        for key, value in node.items():
            if str(key) not in _NOT_WORDS or (key == "words" and _are_records(value)):
                yield from every_text(value)
    elif isinstance(node, (list, tuple)):
        for item in node:
            yield from every_text(item)


def _are_records(value: Any) -> bool:
    return isinstance(value, (list, tuple)) and any(isinstance(v, Mapping) for v in value)
