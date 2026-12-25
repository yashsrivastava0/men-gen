"""A part of a printed file: the same printer on a book that holds only the records a portion needs. Text is never cut.

``render(book, files, path, only)`` gives the exact text a worker reads; ``only`` is a list of record keys (server call
names, thing names, word keys, screen ids ...), ``None`` is the whole file."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence

from .book import Book
from .print_global import behaviour_md, states_md, ways_md
from .print_looks import (
    components_use_md,
    layouts_md,
    look_of,
    look_use_md,
    patterns_md,
    patterns_use_md,
)
from .print_screens import does_sheet, shows_sheet
from .print_start import start_md
from .printer import GLOBAL, _tests

SHOWS = "what stands there"  # the first of the two steps a very big screen is built in
DOES = "what happens"  # the second, when it does not fit with the whole sheet: what stands there only by name
_WORKS = re.compile(r"^works/screens/(SCR-\d+)\.md$")
_SHEET = re.compile(r"^looks/screens/(SCR-\d+)\.md$")
_LOOK = re.compile(r"^looks/look-(\d+)\.md$")


def keys_of(book: Book, path: str) -> list[str] | None:
    """What a file can be cut by; ``None`` when it is only read whole."""
    keys: list[str]
    match path:
        case "works/global/navigation.md" | "works/global/routes.json":
            keys = [r.id for r in book.routes]
        case "works/global/data.md":
            keys = [t.name for t in book.things]
        case "works/global/pretend-data.json" | "works/global/pretend-data.md":
            keys = [r.thing for r in [*book.pretend, *book.recipes]]
        case "works/global/contract.yaml":
            keys = [o.name for o in book.operations]
        case "works/global/shared-state.md":
            keys = [s.name for s in book.shared]
        case "works/global/rules.md":
            keys = [r.id for r in book.rules]
        case "works/global/behaviour.md":
            keys = [x.topic for x in book.everywhere]
        case "works/global/phone.md":
            keys = [p.id for p in book.phone]
        case "works/global/messages.md":
            keys = [m.id for m in book.messages]
        case "works/global/names.md":
            keys = [n.name for n in book.names]
        case "works/global/decisions.md":
            keys = [x.id for x in [*book.decisions, *book.open_points, *book.flags]]
        case "looks/components.md":
            keys = [c.name for c in book.components]
        case "looks/patterns.md":
            keys = [p.id for p in book.patterns]
        case "tests.md":
            keys = [w.id for w in book.works] + [p.id for p in book.paths]
        case _:
            if path.startswith("words/"):
                return sorted(w.key for w in book.words if path == f"words/{w.language}.json")
            return None
    return list(dict.fromkeys(keys))


def _cut(book: Book, path: str, only: set[str]) -> Book:
    def keep(items: list, key: str = "id") -> list:
        return [x for x in items if getattr(x, key) in only]

    change: dict[str, object] = {}
    match path:
        case "works/global/navigation.md" | "works/global/routes.json":
            change = {"routes": keep(book.routes)}
        case "works/global/data.md":
            change = {"things": keep(book.things, "name")}
        case "works/global/pretend-data.json" | "works/global/pretend-data.md":
            change = {
                "pretend": keep(book.pretend, "thing"),
                "recipes": keep(book.recipes, "thing"),
            }
        case "works/global/contract.yaml":
            operations = keep(book.operations, "name")
            refs = {v.ref.partition(".")[0] for o in operations for v in [*o.ins, *o.outs]}
            things = [t for t in book.things if t.name in refs]
            change = {"operations": operations, "things": things}
        case "works/global/shared-state.md":
            change = {"shared": keep(book.shared, "name")}
        case "works/global/rules.md":
            change = {"rules": keep(book.rules)}
        case "works/global/behaviour.md":
            change = {"everywhere": keep(book.everywhere, "topic")}
        case "works/global/phone.md":
            change = {"phone": keep(book.phone)}
        case "works/global/messages.md":
            change = {"messages": keep(book.messages)}
        case "works/global/names.md":
            change = {"names": keep(book.names, "name")}
        case "works/global/decisions.md":
            change = {
                "decisions": keep(book.decisions),
                "open_points": keep(book.open_points),
                "flags": keep(book.flags),
            }
        case "looks/components.md":
            change = {"components": keep(book.components, "name")}
        case "looks/patterns.md":
            change = {"patterns": keep(book.patterns)}
        case "tests.md":
            change = {"works": keep(book.works), "paths": keep(book.paths)}
        case _:
            change = {"words": keep(book.words, "key")}
    return book.model_copy(update=change)


# what a worker of screens needs of a file the foundation was built from
SHORT = {
    "works/global/behaviour.md": lambda book: behaviour_md(book, short=True),
    "works/global/navigation.md": ways_md,
    "works/global/data.md": states_md,
    "looks/patterns.md": patterns_use_md,
    "looks/components.md": components_use_md,
}


def render(
    book: Book,
    files: Mapping[str, str],
    path: str,
    only: Sequence[str] | None = None,
    short: bool = False,
) -> str:
    if short:
        if path == "START.md":
            return start_md(book, short=True, step=next(iter(only or ()), ""))
        look = _LOOK.match(path)
        if look:
            own = look_of(book, int(look[1]))
            return look_use_md(book, own, only or ()) if own else ""
        return SHORT[path](_cut(book, path, set(only or ())))
    if only is None:
        return files.get(path, "")
    works = _WORKS.match(path)
    if works:
        return (does_sheet if DOES in only else shows_sheet)(book, works[1])
    sheet = _SHEET.match(path)
    if sheet:  # in full only the layout a worker starts from
        return layouts_md(book, book.looks_of(sheet[1]), only)
    cut = _cut(book, path, set(only))
    if path in GLOBAL:
        return patterns_md(cut) if path == "looks/patterns.md" else GLOBAL[path](cut)
    if path == "tests.md":
        return _tests(cut)
    if path.startswith("words/"):
        from .print_global import words_file

        return words_file(cut, path.removeprefix("words/").removesuffix(".json"))
    return files.get(path, "")
