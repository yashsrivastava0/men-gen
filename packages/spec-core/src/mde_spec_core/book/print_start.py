"""``START.md``: how to read the book, what is fixed and what is free, the order of building."""

from __future__ import annotations

from .book import Book
from .print_common import ORIGIN_KEY, clean

BODY = """\
This book says what to build. It has two halves.

## Fixed: `works/` (the app must do this)
Every screen, button, state, failure, route, field, server call, rule and name. Two builders make apps that work the same.
- `works/screens/<SCR>.md`: one complete sheet per screen. `works/paths/<FLW>.md`: each path with its branches.
- `works/global/`: app and people, names, navigation and `routes.json`, data and states, `contract.yaml` (server calls),
  shared state, rules, behaviour everywhere, phone, messages, pretend data, decisions and open points.
- `words/<language>.json`: every text of the app by key; the sheets quote the same wording. A key is
  `<route name>.<part or button>`, then `.done` (after success), `.not_1` (why it cannot be pressed), `.<error>`.
  A sentence in “…” inside a note has a key too: `.asks` (the question before something is lost, then its answers),
  `.waiting`, `.again`, `.answer_lost`, `.wrong`, `.missing`, `.then`; for a special case `<route name>.moment.<case>.also`.
- `tests.md`: given, when, then.

## Free: `looks/` (offers, the engine may do better)
Four levels. Choose once, then keep:
1. **Look**, the whole app: colours, typefaces, shapes, motion (`looks/look-<n>.md`, tokens beside it).
2. **Patterns**, the whole app: bar, list row, detail page, form, sheet, empty state, feedback, motion (`looks/patterns.md`).
3. **Layout**, per screen: `looks/screens/<SCR>.md`, one drawing (`.svg`) per layout.
4. **Special touches**, per screen: one to three ideas, none is fine.

At every level the engine may make its own, as long as the fixed half holds. Each option is complete in itself:
do not mix loose parts of two options.
Write your choices into `build/chosen.json` before the first screen:
`{"look": 1, "patterns": {"bar": "PAT.bar.1"}, "layouts": {"SCR-001": "A"}}`

## Order of building
`build/plan.json` says who builds what and exactly which files and parts each worker reads. The text of each worker lies
ready in `build/portions/`: nobody has to read more than that one file. `short` in the plan means that a file is printed
there in the short form a screen needs.
First the foundation (theme, routes, client, shared state, patterns, components), then groups of screens. A screen that is
too big for one worker is built in two steps, one after the other: `shows` builds all that stands there and how it looks,
`does` gets that code and the whole sheet, and adds what every touch, answer and special case does.

## Not in this book
Finished code, a forced layout, library versions, features nobody asked for, chapters about law or privacy,
the choice of outside companies. There is no server yet: the app first runs on the pretend data behind the same calls.
"""


def start_md(book: Book) -> str:
    m = book.meta
    head = [f"# Build book: {clean(m.name)}", ""]
    if m.label:
        head += [
            f"**{m.label}:** the texts of this book were not written by the product's own models.",
            "",
        ]
    if m.only:
        head += [
            f"**Partial book:** only {', '.join(m.only)} are written out; the other screens are not.",
            "",
        ]
    if m.chosen_look:
        how = (
            "by the user"
            if m.look_chosen_by == "user"
            else "the recommended one; the user picked none"
        )
        head += [f"**Chosen look:** {m.chosen_look} ({how}).", ""]
    else:
        head += ["**The look is not chosen yet:** all looks are here until the user's yes.", ""]
    return (
        "\n".join([*head, BODY, f"Letters behind a line say where it comes from: {ORIGIN_KEY}."])
        + "\n"
    )
