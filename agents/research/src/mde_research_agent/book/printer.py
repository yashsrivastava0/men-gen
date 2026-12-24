"""Print ``research_book.md`` from the numbered records. Nothing is written twice.

The same book always gives the same text. The parts stand in the order of the book's sections; a part with nothing in it is
left out together with its line in the contents. A layout reference is printed once, under the first screen sheet that uses
it; other sheets point to its number.
"""

from __future__ import annotations

from mde_research_agent.book import print_layouts, print_more, print_sheets
from mde_research_agent.book.print_md import esc, plain_block, words
from mde_research_agent.domain.book import LayoutReference, ResearchBook


def _front(book: ResearchBook) -> list[str]:
    about, text = book.about, words()
    out = ["# Research book", ""]
    banner = text["banners"].get(about.label, "")
    if banner:
        out += [f"> **{banner}**", ""]
    if about.status == "partial":
        out += [f"> **{text['partial']}**", ""]
    c = about.counts
    out += [
        text["what_it_is"],
        "",
        f"**App:** {esc(about.app)}  ",
        f"**Size:** {esc(about.size)}; **place:** {esc(about.place) or 'not stated'}; "
        f"**languages:** {', '.join(esc(x) for x in about.languages) or 'not stated'}  ",
        f"**Run:** {esc(about.run_id)}, {about.label}, {about.status}, made on {esc(about.made_on)}  ",
        f"**Work:** {c.searches} searches, {c.pages_read} pages, {c.pictures_read} pictures, "
        f"{c.model_calls} model calls, {c.finds_kept} finds kept, {c.finds_dropped} dropped",
        "",
    ]
    if about.notes:
        out += ["## Notes", "", *(f"- {esc(n)}" for n in about.notes), ""]
    out += [
        "## How to read it",
        "",
        *(f"- {m}" for m in text["marks"]),
        "",
        text["address_rule"],
        "",
    ]
    return out


def _screens(book: ResearchBook, names: dict[str, str]) -> list[str]:
    """Screen sheets; every layout reference under the first screen that uses it, the rest at the end."""
    by_id = {y.id: y for y in book.layouts}
    home: dict[str, str] = {}
    out: list[str] = []
    for s in book.screens:
        wanted = [*s.layout_refs, *(y.id for y in book.layouts if s.id in y.helps)]
        mine: list[LayoutReference] = []
        other: dict[str, str] = {}
        for yid in dict.fromkeys(wanted):
            if yid not in by_id:
                continue
            if yid in home:
                other[yid] = home[yid]
            else:
                home[yid] = s.id
                mine.append(by_id[yid])
        out += print_sheets.screen(s, names, mine, other)
    rest = [y for y in book.layouts if y.id not in home]
    if rest:
        out += ["### Other layout references", ""]
        for y in rest:
            out += print_layouts.reference(y, names.get(y.app, ""))
    return out


def _parts(book: ResearchBook) -> list[tuple[str, str, list[str]]]:
    """``(title, count words, lines)`` of every part that has something."""
    names = {a.id: a.name for a in book.apps}
    ten = [
        *print_more.offers(book.offers),
        *print_more.figure_checks(book.figure_checks),
        *print_more.answers(book.answers),
        *print_more.not_found(book.not_found),
    ]
    parts = [
        (
            "Summary",
            f"lines: {len(book.summary)}",
            plain_block("The first things to know", "summary", book.summary),
        ),
        (
            "App profiles",
            f"apps: {len(book.apps)}",
            [x for a in book.apps for x in print_more.app(a)],
        ),
        (
            "Must-have table",
            f"features: {len(book.must_have)}",
            print_more.must_have(book.must_have) if book.must_have else [],
        ),
        (
            "Feature sheets",
            f"sheets: {len(book.features)}",
            [x for s in book.features for x in print_sheets.feature(s, names)],
        ),
        (
            "Journey sheets",
            f"sheets: {len(book.paths)}",
            [x for s in book.paths for x in print_sheets.journey(s, names)],
        ),
        (
            "Screen sheets",
            f"sheets: {len(book.screens)}, layout references: {len(book.layouts)}",
            _screens(book, names),
        ),
        ("The look", f"directions: {len(book.look.directions)}", print_more.look(book.look)),
        (
            "Real content",
            f"sheets: {len(book.content)}",
            [x for s in book.content for x in print_more.content(s)],
        ),
        (
            "Build hints",
            f"hints: {len(book.build_hints)}",
            [x for s in book.build_hints for x in print_more.build_hint(s)],
        ),
        (
            "Offers, checks and what was not found",
            f"offers: {len(book.offers)}, figure checks: {len(book.figure_checks)}, "
            f"answers: {len(book.answers)}, not found: {len(book.not_found)}",
            ten,
        ),
        ("Finds", f"finds: {len(book.finds)}", print_more.finds(book, names)),
        ("Sources", f"pages: {len(book.sources)}", print_more.sources(book, names)),
    ]
    return [p for p in parts if p[2]]


def print_book(book: ResearchBook) -> str:
    """The whole book as Markdown: same book, same text."""
    parts = _parts(book)
    out = _front(book)
    out += ["## Contents", ""]
    out += [f"{n}. {title} ({count})" for n, (title, count, _) in enumerate(parts, 1)]
    out.append("")
    for n, (title, _, lines) in enumerate(parts, 1):
        out += [f"## {n}. {title}", "", *lines]
    text = "\n".join(out)
    while "\n\n\n" in text:
        text = text.replace("\n\n\n", "\n\n")
    return text.rstrip() + "\n"
