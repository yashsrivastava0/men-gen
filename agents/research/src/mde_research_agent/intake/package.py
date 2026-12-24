"""What Research takes from the complete package (``brief.package``), when an export carries one.

Research needs little of it: what was refused (never to be researched or suggested), what to look up and which package
numbers each look-up helps, which older records are only guesses, and the size. A small tolerant reading of its own
(Research imports no other agent and not Spec's reader): a broken record is left out, never an exception.
"""

from __future__ import annotations

from collections.abc import Mapping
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
