"""The build book as files, printed from the records by code. The same records give the same bytes."""

from __future__ import annotations

from collections.abc import Callable

from .book import RECORDS_FILE, Book, dumps
from .print_global import (
    app_md,
    behaviour_md,
    contract_yaml,
    data_md,
    decisions_md,
    messages_md,
    names_md,
    navigation_md,
    phone_md,
    pretend_file,
    pretend_md,
    routes_file,
    rules_md,
    shared_md,
    words_file,
)
from .print_looks import (
    character_md,
    components_md,
    drawings,
    layouts_md,
    look_md,
    look_tokens,
    patterns_md,
    printed_looks,
    research_files,
)
from .print_screens import path_sheet, screen_sheet
from .print_start import start_md
from .testlist import tests_md
from .texts import with_words

# the files that are about the whole app; a portion reads a cut of them, made by printing a book that holds less
GLOBAL: dict[str, Callable[[Book], str]] = {
    "works/global/app.md": app_md,
    "works/global/behaviour.md": behaviour_md,
    "works/global/navigation.md": navigation_md,
    "works/global/routes.json": routes_file,
    "works/global/data.md": data_md,
    "works/global/contract.yaml": contract_yaml,
    "works/global/shared-state.md": shared_md,
    "works/global/rules.md": rules_md,
    "works/global/phone.md": phone_md,
    "works/global/messages.md": messages_md,
    "works/global/pretend-data.md": pretend_md,
    "works/global/pretend-data.json": pretend_file,
    "works/global/decisions.md": decisions_md,
    "works/global/names.md": names_md,
    "looks/character.md": character_md,
    "looks/patterns.md": patterns_md,
    "looks/components.md": components_md,
}


def _tests(book: Book) -> str:
    text = tests_md(book)
    return text if any(x.strip() and not x.startswith("#") for x in text.splitlines()) else ""


def print_book(book: Book) -> dict[str, str]:
    """``{path inside book/: text}``. When a look is chosen, only that one is printed."""
    records, book = dumps(book), with_words(book)
    out = {"START.md": start_md(book)}
    out.update({path: make(book) for path, make in GLOBAL.items()})
    for p in book.paths:
        out[f"works/paths/{p.id}.md"] = path_sheet(book, p)
    written = {x.id for x in book.works} | {b.id for b in book.briefs if book.in_scope(b.id)}
    for screen in sorted(written):
        out[f"works/screens/{screen}.md"] = screen_sheet(book, screen)
    for look in printed_looks(book):
        out[f"looks/look-{look.number}.md"] = look_md(book, look)
        out[f"looks/look-{look.number}.tokens.json"] = look_tokens(look)
    for s in book.screen_looks:
        out[f"looks/screens/{s.id}.md"] = layouts_md(book, s)
        out.update(drawings(book, s))
    out.update(research_files(book))
    for language in book.meta.languages:
        out[f"words/{language}.json"] = words_file(book, language)
    out["tests.md"] = _tests(book)
    out[RECORDS_FILE] = records
    return {path: text for path, text in sorted(out.items()) if text}
