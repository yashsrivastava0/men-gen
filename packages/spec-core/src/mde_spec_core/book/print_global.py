"""``works/global/``: what holds for the whole app. Every function takes the book and gives one file, "" when it has
nothing to say. A portion is cut by giving them a book that holds only the records it needs (``print_cut``)."""

from __future__ import annotations

from collections.abc import Sequence

from .base import Line
from .book import Book
from .contract import openapi_yaml, routes_json
from .pretend import pretend_json
from .print_common import (
    bare,
    bullets,
    clean,
    doc,
    ended,
    for_everybody,
    joined,
    mark,
    pairs,
    section,
    table,
    tag,
)
from .texts import words_json
from .works import Thing

TYPE_NOTE = "Money is a whole number in the smallest unit. A moment carries its time zone."


def _by_topic(lines: Sequence[Line]) -> list[str]:
    """One line stands behind its topic; several stand below it."""
    said: dict[str, list[str]] = {}
    for x in lines:
        topic = x.topic.replace("_", " ").strip()
        said.setdefault(topic[:1].upper() + topic[1:], []).append(f"{clean(x.text)} {tag(x)}")
    out: list[str] = []
    for topic, items in said.items():
        one = len(items) == 1
        out += (
            [f"- **{topic}:** {items[0]}"]
            if one
            else [f"- **{topic}:**", *(f"  - {x}" for x in items)]
        )
    return out


def app_md(book: Book) -> str:
    about = _by_topic(book.app)
    people: list[str] = []
    for p in book.people:
        lines = _by_topic(p.lines)
        head = pairs(
            [
                ("First screen", p.first_screen),
                ("Main places (bottom row, in order)", joined(p.main_places)),
            ]
        )
        people += section(f"{p.id} {clean(p.name)}", [*head, *lines], 3)
    return doc(
        f"App and people: {clean(book.meta.name)}",
        pairs([("Languages", joined(book.meta.languages)), ("Size", book.meta.size)]),
        [""],
        section("About the app", about),
        section("People", people),
    )


def names_md(book: Book) -> str:
    rows = [(f"`{n.name}`", n.kind.replace("_", " "), n.owner, n.meaning) for n in book.names]
    return doc(
        "Names",
        ["Written exactly like this in code. Nobody adds a name alone.", ""] if rows else [],
        table(("Name", "Kind", "Belongs to", "Means"), rows),
    )


def navigation_md(book: Book) -> str:
    rows = [
        (
            r.id,
            f"`{r.name}`",
            f"`{r.path}`",
            joined(f"{p.name}{'' if p.required else '?'}" for p in r.needs),
            r.sign_in.replace("_", " "),
            joined(r.who),
            joined(r.opened_from),
            joined(r.from_outside),
            joined([r.main_place, joined(r.main_for)], " for ") if r.main_place else "",
            tag(r),
        )
        for r in book.routes
    ]
    edges = [
        (
            f"`{r.name}`",
            r.back,
            r.after_leaving,
            r.when_missing,
            r.not_allowed,
            joined(r.works_on),
        )
        for r in book.routes
        if any((r.back, r.after_leaving, r.when_missing, r.not_allowed, r.works_on))
    ]
    head = ("Screen", "Route", "Address", "Needs", "Sign in", "Who", "Opened from")
    return doc(
        "Navigation",
        ["The same table as `routes.json`.", ""] if rows else [],
        table((*head, "From outside", "Main place", "Origin"), rows),
        [""],
        section(
            "Back, missing things, not allowed",
            table(
                ("Route", "Back", "After leaving", "When missing", "Not allowed", "Starts from"),
                edges,
            ),
        ),
    )


def ways_md(book: Book) -> str:
    """The routes as a screen needs them to lead somewhere: the full table is for whoever builds the navigation."""
    rows = [
        (
            r.id,
            f"`{r.name}`",
            f"`{r.path}`",
            joined(f"{p.name}{'' if p.required else '?'}" for p in r.needs),
        )
        for r in book.routes
    ]
    return doc("Where one can go from here", table(("Screen", "Route", "Address", "Needs"), rows))


def states_md(book: Book) -> str:
    """The states of things, in the word of the code and the word people read."""
    lines = [
        f"- `{t.name}.state`: " + joined(f"`{s.name}` ({bare(s.label)})" for s in t.states)
        for t in book.things
        if len(t.states) > 1
    ]
    return doc("States and the words people read for them", lines)


def routes_file(book: Book) -> str:
    return routes_json(book) if book.routes else ""


def thing_block(book: Book, t: Thing) -> list[str]:
    fields = [
        (
            f"`{f.name}`",
            f.type.replace("_", " ") + (f" of {f.refers_to}" if f.refers_to else "")
            + (" (many)" if f.many else ""),
            f.means,
            "yes" if f.required else "no",
            joined([joined(f.choices, " / "), f.unit, f.limits], "; "),
            f.formula,
            f.written_by,
            f.seen_by,
            f.example,
            tag(f),
        )
        for f in t.fields
    ]  # fmt: skip
    states = [
        (
            f"`{s.name}`",
            s.label,
            s.means,
            joined(["start" if s.start else "", "final" if s.final else ""]),
            tag(s),
        )
        for s in t.states
    ]
    moves = [
        (m.id, m.frm or "(new)", m.to, m.who, m.by, m.others_see, m.message, tag(m))
        for m in t.moves
    ]
    head = pairs(
        [
            ("Means", f"{t.means} {tag(t)}"),
            ("Whose", t.whose),
            ("How many", t.how_many),
            ("Screens", joined(t.screens)),
        ]
    )
    return section(
        f"{t.id} {t.name} ({clean(t.label)})",
        [
            *head,
            "",
            *table(
                ("Field", "Type", "Means", "Required", "Limits", "Formula", "Written by",
                 "Seen by", "Example", "Origin"),
                fields,
            ),
            "",
            *table(("State", "Word people read", "Means", "Place", "Origin"), states),
            "",
            *table(("Move", "From", "To", "Who", "By", "Others see", "Message", "Origin"), moves),
        ],
    )  # fmt: skip


def data_md(book: Book) -> str:
    blocks = [x for t in book.things for x in thing_block(book, t)]
    return doc("Data and states", [TYPE_NOTE, ""] if blocks else [], blocks)


def contract_yaml(book: Book) -> str:
    return openapi_yaml(book) if book.operations else ""


def shared_md(book: Book) -> str:
    out: list[str] = []
    for s in book.shared:
        fields = [
            (
                f"`{f.name}`",
                f.type
                + (" (many)" if f.many else "")
                + (f": {joined(f.choices, ' / ')}" if f.choices else ""),
                f.means,
            )
            for f in s.fields
        ]
        out += section(
            f"`{s.name}` ({s.id}) {tag(s)}",
            [
                *pairs(
                    [
                        ("Means", s.means),
                        ("Kept", s.kept),
                        ("Written by", joined(s.written_by)),
                        ("Read by", joined(s.read_by)),
                        ("Emptied when", joined(s.emptied_when, "; ")),
                        ("Loads again after", joined(s.reload_after, "; ")),
                    ]
                ),
                "",
                *table(("Field", "Type", "Means"), fields),
            ],
        )
    return doc("Shared state: what the phone remembers between screens", out)


def rules_md(book: Book) -> str:
    out: list[str] = []
    for r in book.rules:
        out += section(
            f"{r.id}",
            [
                f"{clean(r.text)} {tag(r)}",
                *pairs(
                    [
                        ("Exceptions", r.exceptions),
                        ("Figures", joined(r.figures, "; ")),
                        ("Example", r.example.text),
                        ("Formula", f"{r.example.formula} = {r.example.expected}"
                         if r.example.formula else ""),
                        ("Screens", joined(r.screens)),
                        ("Server calls", joined(r.operations)),
                    ]
                ),
            ],
        )  # fmt: skip
    return doc("Rules", out)


def behaviour_md(book: Book, short: bool = False) -> str:
    """``short``: without the reasons, for somebody who builds screens."""
    origin = mark if short else tag
    return doc(
        "Behaviour everywhere",
        ["Holds on every screen. A sheet says only where it differs.", ""]
        if book.everywhere
        else [],
        [*bullets(f"**{x.topic}** {clean(x.text)} {origin(x)}" for x in book.everywhere), ""],
        section(
            "Decided for every screen",
            bullets(
                f"**{d.id}** {clean(d.question)} {ended(d.decision)}"
                for d in book.decisions
                if for_everybody(d)
            ),
        ),
    )


def phone_md(book: Book) -> str:
    out: list[str] = []
    for p in book.phone:
        out += section(
            f"{p.id} {clean(p.ability)} {tag(p)}",
            pairs(
                [
                    ("Asked when", p.asked_when),
                    ("Asks with", p.asks_with),
                    ("If refused", p.if_refused),
                    ("iPhone", p.iphone),
                    ("Android", p.android),
                    ("Expo part (a hint, not a version)", p.expo_part),
                    ("Read more", joined([p.link, f"read {p.read_on}" if p.read_on else ""])),
                    ("Screens", joined(p.screens)),
                ]
            ),
        )
    return doc("Phone", out)


def messages_md(book: Book) -> str:
    out: list[str] = []
    for m in book.messages:
        out += section(
            f"{m.id} {tag(m)}",
            pairs(
                [
                    ("When", m.when),
                    ("To", joined([joined(m.to), m.to_whom], "; ")),
                    ("Channel", m.channel),
                    ("Text", f"“{m.text}”" + (f" (key `{m.text_key}`)" if m.text_key else "")
                     if m.text else ""),
                    ("Opens", m.opens),
                    ("With", joined(m.with_values)),
                    ("Switch", m.switch),
                    ("If messages are refused", m.if_refused),
                ]
            ),
        )  # fmt: skip
    return doc("Messages", out)


def pretend_md(book: Book) -> str:
    rows = [(r.thing, r.more, r.empty) for r in book.recipes]
    return doc(
        "Pretend data",
        ["There is no server yet. `pretend-data.json` holds the records; this is how to make more.", ""]
        if rows
        else [],
        table(("Thing", "How to make more", "What empty means"), rows),
    )  # fmt: skip


def pretend_file(book: Book) -> str:
    return pretend_json(book) if book.pretend else ""


def decisions_md(book: Book) -> str:
    decided = [
        (d.id, d.kind.replace("_", " "), d.question, d.decision, d.reason, d.was, joined(d.about))
        for d in book.decisions
    ]
    points = [
        (p.id, p.question, p.answer, "" if p.answer else p.stand_in, joined(p.about))
        for p in book.open_points
    ]
    taken = [(o.id, o.title, o.what) for o in book.offers if o.taken]
    refused = bullets(f"{x.id} ({x.kind.replace('_', ' ')}): {clean(x.what)}" for x in book.refused)
    flags = [(f.id, f.where, f.text) for f in book.flags]
    return doc(
        "Decisions, open points and holes",
        section("Decided by Spec (D)", table(
            ("Id", "About what", "Question", "Decision", "Reason", "The package said", "Where"),
            decided,
        )),
        section("Open: only the user can answer (O)", table(
            ("Id", "Question", "The user answered", "Build this until then", "Where"), points
        )),
        section("Offers the user took (S)", table(("Id", "Title", "What"), taken)),
        section("Not built: the user does not want these", refused),
        section("Holes that are known", table(("Id", "Where", "What"), flags)),
    )  # fmt: skip


def words_file(book: Book, language: str) -> str:
    return words_json(book, language) if any(w.language == language for w in book.words) else ""
