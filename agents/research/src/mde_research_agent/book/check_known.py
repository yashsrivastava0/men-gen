"""What a line of the book may say: the words, numbers and names behind every record number, and behind our package.

``Known`` is made from a finished book (the final checks) or from the evidence of a run (a draft that is written again), so both
are judged by the same rule.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator, Mapping
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel

from mde_research_agent.book.check_numbers import Counted, bare, counted
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.core.numbers import Figure, figures
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import STOP_WORDS, stem, stems, tokens
from mde_research_agent.domain.book import (
    AppProfile,
    Find,
    LayoutReference,
    Line,
    MustHaveRow,
    ResearchBook,
    Source,
)
from mde_research_agent.domain.book_lines import lines_of, records
from mde_research_agent.domain.book_work import Order

_OR = re.compile(r"\s*(?:,|;|/|\band\b|\bor\b)\s*")
_REST = re.compile(
    r"\s+(?:between|for|of|with|without|about|to|from|in|on|by|at|when|that|which)\b.*", re.S
)
_ADDRESS = re.compile(r"https?://\S+|\b[\w-]+(?:\.[\w-]+)+(?:/\S*)?")
"""Web addresses: they write the name of an app in small letters, which does not make it a common word."""
_SUBTITLE = re.compile(r"\s*[:(|–—]\s*|\s+-\s+")


@dataclass(frozen=True)
class Problem:
    address: str  # where in the book (domain/book_lines.py)
    rule: str
    note: str


def strings(value: Any) -> Iterator[str]:
    """Every text and number inside a record, as words."""
    if isinstance(value, str):
        yield value
    elif isinstance(value, bool) or value is None:
        return
    elif isinstance(value, int):
        yield str(value)
    elif isinstance(value, BaseModel):
        for name in type(value).model_fields:
            yield from strings(getattr(value, name))
    elif isinstance(value, (list, tuple)):
        for item in value:
            yield from strings(item)
    elif isinstance(value, dict):
        for item in value.values():
            yield from strings(item)


def _by_code(record: BaseModel) -> Iterator[str]:
    """What stands in a record and was not written as a line: names, dates, counts, the question of the package."""
    if isinstance(record, Line):
        return
    for name in type(record).model_fields:
        value = getattr(record, name)
        items = value if isinstance(value, list) else [value]
        yield from (str(x) for x in items if isinstance(x, (str, int)))


def in_our_words(record: BaseModel) -> str:
    """What a record says about our app on the word of the package, in the language of the sheets."""
    return "\n".join(line.text for _, line in lines_of(record, "") if line.mark == "package")


def short_name(name: str) -> str:
    """The name people use: a store name loses its subtitle."""
    return _SUBTITLE.split(name.strip())[0].strip()


SHEETS_IN = "en"
"""The language every sheet is written in; the words on the screens stay in the language of the app."""


@dataclass
class Known:
    says: dict[str, str] = field(default_factory=dict)  # record number -> every word behind it
    apps_of: dict[str, frozenset[str]] = field(
        default_factory=dict
    )  # number -> the X ids it is about
    carriers: frozenset[str] = frozenset()
    """What a ``found`` line may rest on: a find, or a layout that was seen or described (it has a page and a date too)."""
    apps: dict[str, str] = field(default_factory=dict)  # X id -> the name people use
    package: str = ""
    package_numbers: frozenset[str] = frozenset()
    stop: tuple[str, ...] = ()
    vocabulary: frozenset[str] = frozenset()  # words that stand somewhere without a capital letter
    names: frozenset[str] = frozenset()  # every word of the evidence and the package, small
    things: frozenset[str] = frozenset()  # stems of what this app is about
    translated: bool = False
    """The package is written in another language than the sheets, so its own words cannot be compared with theirs."""
    table: tuple[MustHaveRow, ...] = ()  # the must-have table: its counts are made by code
    _figures: dict[str, list[Figure]] = field(default_factory=dict)
    _counted: dict[str, list[Counted]] = field(default_factory=dict)

    # --- made from ----------------------------------------------------------------------------------------------
    @classmethod
    def of_book(cls, ctx: BookContext, book: ResearchBook) -> Known:
        known = cls._make(ctx, book.finds, book.layouts, book.sources, records(book))
        known.table = tuple(book.must_have)
        return known

    @classmethod
    def of_evidence(
        cls, ctx: BookContext, ev: Evidence, sheets: Mapping[str, BaseModel] | None = None
    ) -> Known:
        more = {**{a.id: a for a in ev.apps}, **(sheets or {})}
        known = cls._make(ctx, [n.find for n in ev.finds], ev.layouts, ev.sources(), more)
        for app in ev.cast:  # an app may be in the cast and have no profile yet
            known.apps.setdefault(app.id, short_name(app.name))
            known.says.setdefault(app.id, f"{app.name}\n{app.why}")
            known.apps_of.setdefault(app.id, frozenset([app.id]))
        known.table = tuple(ev.must_have)
        return known

    @classmethod
    def _make(
        cls,
        ctx: BookContext,
        finds: Iterable[Find],
        layouts: Iterable[LayoutReference],
        sources: Iterable[Source],
        more: Mapping[str, BaseModel],
    ) -> Known:
        work = ctx.work
        says: dict[str, str] = {}
        about: dict[str, frozenset[str]] = {}
        carriers: set[str] = set()
        pages = {s.id: s for s in sources}
        for i, page in pages.items():
            says[i] = "\n".join(strings(page))
        for f in finds:
            page = pages.get(f.source)
            dates = [f.read_on, f.published, *([page.title, page.published] if page else [])]
            says[f.id] = "\n".join([f.fact, f.quote, *dates])
            about[f.id] = frozenset([f.app] if f.app else [])
            carriers.add(f.id)
        for y in layouts:
            says[y.id] = "\n".join(strings(y))
            about[y.id] = frozenset([y.app] if y.app else [])
            if y.mark != "basic":
                carriers.add(y.id)
        # What a sheet or a profile says is what the finds of its lines say. Its own sentences prove nothing: they are what is
        # being checked, and an invention must not vouch for itself.
        for i, record in more.items():
            if i in says:
                continue
            behind = list(
                dict.fromkeys(
                    k for _, line in lines_of(record, i) for k in line.rests_on if k in carriers
                )
            )
            says[i] = "\n".join([*_by_code(record), *(says[k] for k in behind)])
            about[i] = (
                frozenset([i])
                if isinstance(record, AppProfile)
                else frozenset(x for k in behind for x in about[k])
            )
        package = "\n".join(
            [
                work.package_text,
                *work.package_numbers.values(),
                *(f"{o.name}\n{o.text}" for o in work.orders),
            ]
        )
        everything = _ADDRESS.sub(" ", "\n".join([*says.values(), package]))
        common = writing().common
        translated = any(language != SHEETS_IN for language in work.app.languages)
        things = "\n".join(
            [package, *(in_our_words(r) for r in more.values())] if translated else [package]
        )
        return cls(
            says=says,
            apps_of=about,
            carriers=frozenset(carriers),
            apps={i: short_name(a.name) for i, a in more.items() if isinstance(a, AppProfile)},
            package=package,
            package_numbers=frozenset([*work.package_numbers, *(o.id for o in work.orders)]),
            stop=refused_words(work.stop, work.orders),
            vocabulary=frozenset(re.findall(r"(?<!\w)[^\W\d_A-Z][\w'-]*", everything)),
            names=frozenset(tokens(everything)),
            things=frozenset(
                s for s in stems(things, stop=common | STOP_WORDS) if len(s) > 2 and not s.isdigit()
            )
            - {stem(w) for w in common},
            translated=translated,
        )

    # --- asked by the rules -------------------------------------------------------------------------------------
    def has(self, number: str) -> bool:
        return number in self.says or number in self.package_numbers

    def _text(self, number: str) -> str:
        """The words behind a record, or behind the package (number ""), without record numbers and colour codes."""
        return bare(self.says.get(number, "") if number else self.package, self.has)

    def figures_of(self, number: str) -> list[Figure]:
        if number not in self._figures:
            self._figures[number] = figures(self._text(number))
        return self._figures[number]

    def counted_of(self, number: str) -> list[Counted]:
        """The numbers behind a record with the words after them: what they count. A foreign word after a number of our own
        package is left out: nobody here can say whether it is the same unit."""
        if number not in self._counted:
            found = counted(self._text(number))
            if self.translated and (not number or number in self.package_numbers):
                units = writing().units
                found = [(f, after if after and after[0] in units else ()) for f, after in found]
            self._counted[number] = found
        return self._counted[number]

    def counts_of(self, numbers: Iterable[str]) -> list[Figure]:
        """ "Seen in 3 of 5 apps": what a line may say when it rests on a find, or on all the apps, of a row of the table."""
        given = set(numbers)
        return [
            figure
            for row in self.table
            if given & set(row.finds) or (row.seen_in and set(row.seen_in) <= given)
            for figure in figures(f"{len(row.seen_in)} of {row.of}")
        ]

    def about_apps(self, numbers: Iterable[str]) -> set[str]:
        return {x for n in numbers for x in self.apps_of.get(n, ())}


def refused_words(stop: Iterable[str], orders: Iterable[Order]) -> tuple[str, ...]:
    """What may not be proposed: the refused names, and what a longer name is about ("Chat between neighbours" -> "Chat"),
    unless our own package uses that word for something it wants ("Messages to other flats" must not forbid every message).
    """
    wanted = [f"{o.name}\n{o.text}" for o in orders]
    common = {stem(w) for w in writing().common}
    out: list[str] = []
    for name in stop:
        if stems(name) and name not in out:
            out.append(name)
        for part in _OR.split(name):
            head = _REST.sub("", part.strip())
            words = stems(head)
            if not words or head in out or set(words) <= common:
                continue
            if not any(names_refused(text, [head]) for text in wanted):
                out.append(head)
    return tuple(out)
