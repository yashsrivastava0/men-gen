"""Addresses: where a line stands in the book, and how to find it again.

An address is the place in the file, counted from 1: ``S03.states.2`` is the second state of screen sheet S03,
``F02.app_ways.1.steps.3`` the third step of the first app on feature sheet F02, ``summary.4`` the fourth line of the first
page. Numbered records come first by their own number; a part of the book without one is named (``summary``, ``look``,
``must_have``). Pure code: the printer, the trail (``why``), the checks and the hand-over all use these functions, so an
address means the same everywhere.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from pydantic import BaseModel

from mde_research_agent.domain.book import Line, ResearchBook

NUMBERED = (
    "apps",
    "features",
    "paths",
    "screens",
    "layouts",
    "content",
    "build_hints",
    "answers",
    "figure_checks",
    "offers",
    "not_found",
    "finds",
    "sources",
)
"""The lists of the book whose records carry their own number."""


def records(book: ResearchBook) -> dict[str, BaseModel]:
    """Every numbered record of the book by its number. The look directions are numbered too."""
    out: dict[str, BaseModel] = {}
    for part in NUMBERED:
        for record in getattr(book, part):
            out.setdefault(record.id, record)
    for direction in book.look.directions:
        out.setdefault(direction.id, direction)
    return out


def lines_of(record: BaseModel, address: str) -> Iterator[tuple[str, Line]]:
    """``(address, line)`` for every line in a record, in the order of the file. A record may itself be a line."""
    if isinstance(record, Line):
        yield address, record
    for name in type(record).model_fields:
        value = getattr(record, name)
        if isinstance(value, BaseModel):
            yield from lines_of(value, f"{address}.{name}")
        elif isinstance(value, list):
            for n, item in enumerate(value, 1):
                if isinstance(item, BaseModel):
                    yield from lines_of(item, f"{address}.{name}.{n}")


def all_lines(book: ResearchBook) -> Iterator[tuple[str, Line]]:
    """Every line of the book with its address."""
    for n, line in enumerate(book.summary, 1):
        yield from lines_of(line, f"summary.{n}")
    for part in NUMBERED:
        for record in getattr(book, part):
            yield from lines_of(record, record.id)
    for name in ("all_do", "nobody_does"):
        for n, line in enumerate(getattr(book.look, name), 1):
            yield from lines_of(line, f"look.{name}.{n}")
    for direction in book.look.directions:
        yield from lines_of(direction, direction.id)


def at(book: ResearchBook, address: str) -> Any:
    """What stands at an address: a record, a line, a list or a value. ``KeyError`` with a plain reason if nothing does."""
    parts = [p for p in address.strip().split(".") if p]
    if not parts:
        raise KeyError("an empty address")
    node: Any = records(book).get(parts[0])
    if node is None:
        if parts[0] in type(book).model_fields:
            node = getattr(book, parts[0])
        else:
            raise KeyError(f"the book has no {parts[0]}")
    for depth, part in enumerate(parts[1:], 1):
        here = ".".join(parts[:depth])
        if isinstance(node, list):
            if not part.isdigit() or not 1 <= int(part) <= len(node):
                raise KeyError(f"{here} has {len(node)} entries, no {part}")
            node = node[int(part) - 1]
        elif isinstance(node, BaseModel) and part in type(node).model_fields:
            node = getattr(node, part)
        else:
            raise KeyError(f"{here} has no {part}")
    return node
