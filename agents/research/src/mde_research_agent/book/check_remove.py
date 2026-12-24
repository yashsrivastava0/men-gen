"""Take out of the book what is still wrong after the repair: line by line, by code, and nothing is put in its place.

An address of the checks is a place in the file. A line in a list goes away; the opening line of a sheet, which a sheet must
have, is replaced by the sentence that nothing was found. What cannot be taken out because it is missing (a state nobody
described, a second app nobody found) becomes a not-found record: the book says so itself.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Any, TypeVar

from pydantic import BaseModel

from mde_research_agent.book.check_known import Problem
from mde_research_agent.book.check_parts import HOLES, hole_of
from mde_research_agent.book.sheet_build import nothing_found
from mde_research_agent.domain.book import AppWay, FigureCheck, Line, NotFound, ResearchBook
from mde_research_agent.domain.book_lines import NUMBERED

T = TypeVar("T", bound=BaseModel)


def _without(record: T, address: str, bad: frozenset[str], name: str) -> T:
    """The record without what stands at the bad addresses below it."""
    more: dict[str, Any] = {}
    for part in type(record).model_fields:
        value, here = getattr(record, part), f"{address}.{part}"
        if isinstance(value, Line) and here in bad:
            more[part] = nothing_found(name)
        elif isinstance(value, list):
            kept = [
                _without(item, f"{here}.{n}", bad, name) if isinstance(item, BaseModel) else item
                for n, item in enumerate(value, 1)
                if f"{here}.{n}" not in bad
            ]
            kept = [
                i for i in kept if not (isinstance(i, AppWay) and not i.steps and not i.details)
            ]
            if kept != value:
                more[part] = kept
    return record.model_copy(update=more) if more else record


def _without_layouts(book: ResearchBook, gone: set[str]) -> dict[str, Any]:
    """A reference that fell away is no longer named by a screen."""
    if not gone:
        return {}
    screens = [
        s.model_copy(update={"layout_refs": [r for r in s.layout_refs if r not in gone]})
        for s in book.screens
    ]
    return {"screens": screens}


def take_out(book: ResearchBook, problems: Iterable[Problem]) -> ResearchBook:
    """The book without the lines, layouts, directions and offers that have a problem."""
    bad = frozenset(p.address for p in problems if p.rule not in HOLES)
    more: dict[str, Any] = {}
    for part in NUMBERED:
        rows = [r for r in getattr(book, part) if r.id not in bad]
        more[part] = [_without(r, r.id, bad, getattr(r, "name", r.id)) for r in rows]
    more["figure_checks"] = [_verdict(f, bad) for f in more["figure_checks"]]
    more["summary"] = [x for n, x in enumerate(book.summary, 1) if f"summary.{n}" not in bad]
    more["must_have"] = [x for n, x in enumerate(book.must_have, 1) if f"must_have.{n}" not in bad]
    look = _without(book.look, "look", bad, "look")
    keep = [d for d in look.directions if d.id not in bad]
    more["look"] = look.model_copy(update={"directions": keep})
    out = book.model_copy(update=more)
    gone = {y.id for y in book.layouts} - {y.id for y in out.layouts}
    return out.model_copy(update=_without_layouts(out, gone)) if gone else out


def _verdict(f: FigureCheck, bad: frozenset[str]) -> FigureCheck:
    if f"{f.id}.verdict" in bad:
        return f.model_copy(update={"verdict": "not_found"})
    return f


def write_holes(
    book: ResearchBook, problems: Iterable[Problem], names: Mapping[str, str], new_id: Any
) -> ResearchBook:
    """What is missing, as not-found records, each once, and named on its sheet."""
    added: list[NotFound] = []
    for p in problems:
        if p.rule not in HOLES:
            continue
        number, what = hole_of(p.rule, p.address, names.get(p.address.partition(".")[0], p.address))
        if not any(z.what == what and number in z.about for z in [*book.not_found, *added]):
            added.append(NotFound(id=new_id("Z"), about=[number], what=what))
    if not added:
        return book
    more: dict[str, Any] = {"not_found": [*book.not_found, *added]}
    for part in ("features", "paths", "screens", "content", "build_hints", "answers"):
        more[part] = [_named(sheet, added) for sheet in getattr(book, part)]
    return book.model_copy(update=more)


def _named(sheet: Any, added: Iterable[NotFound]) -> Any:
    ids = [z.id for z in added if sheet.id in z.about]
    return sheet.model_copy(update={"not_found": [*sheet.not_found, *ids]}) if ids else sheet
