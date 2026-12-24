"""The name book (prompt 16, section 7): every name the code will use, before the first screen is written.

:func:`collect` reads them off the records, so there is one source and no name is typed twice. The names of buttons join
when a screen is written; what a writer misses it asks for (``NameRequest``) and never invents alone.
"""

from __future__ import annotations

from collections import Counter

from .book import Book
from .works import Name


def collect(book: Book) -> list[Name]:
    """Every name of the records, in the order of the book. ``added`` of an older entry is kept."""
    out: list[Name] = []

    def add(kind: str, name: str, owner: str, meaning: str) -> None:
        if name:
            out.append(Name(kind=kind, name=name, owner=owner, meaning=meaning))  # type: ignore[arg-type]

    for t in book.things:
        add("thing", t.name, t.id, t.means or t.label)
        for f in t.fields:
            add("field", f"{t.name}.{f.name}", t.id, f.means)
        for s in t.states:
            add("state", f"{t.name}.{s.name}", t.id, s.means)
    for r in book.routes:
        add("route", r.name, r.id, r.path)
        for p in r.needs:
            add("param", f"{r.name}.{p.name}", r.id, p.means)
    for sh in book.shared:
        add("shared", sh.name, sh.id, sh.means)
        for x in sh.fields:
            add("shared_field", f"{sh.name}.{x.name}", sh.id, x.means)
    errors: set[str] = set()
    for o in book.operations:
        add("operation", o.name, o.id, o.does)
        for e in o.errors:
            if e.code not in errors:  # one code means the same everywhere
                errors.add(e.code)
                add("error", e.code, o.id, e.when)
    for c in book.components:
        add("component", c.name, c.id, c.job)
    for w in book.works:
        for a in w.actions:
            add("action", a.id, w.id, a.label)
    before = {(n.kind, n.name): n.added for n in book.names}
    return [n.model_copy(update={"added": before.get((n.kind, n.name), "")}) for n in out]


def doubles(names: list[Name]) -> list[str]:
    """Names that stand for two things of one kind."""
    count = Counter((n.kind, n.name) for n in names)
    return [f"{kind} {name}" for (kind, name), n in count.items() if n > 1]


def known(book: Book, kind: str = "") -> set[str]:
    return {n.name for n in book.names if not kind or n.kind == kind}
