"""``research_book.md`` from the JSON, by code. Wave 0 holds only the entrance."""

from __future__ import annotations

from dataclasses import dataclass

from mde_research_agent.domain.book import Book


@dataclass(frozen=True)
class Printed:
    text: str
    addresses: tuple[
        str, ...
    ]  # for every line of the text the record it comes from ("S02 states[1]"), "" for a heading


def print_book(book: Book) -> Printed:
    raise NotImplementedError("wave 1")
