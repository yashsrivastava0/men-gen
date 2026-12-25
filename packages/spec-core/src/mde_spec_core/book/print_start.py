"""``START.md``: how to read the book, what is fixed and what is free, the order of building."""

from __future__ import annotations

from .book import Book
from .print_common import ORIGIN_KEY, clean

KEYS = """\
`<route name>.<part or button>`, then `.done` (after success), `.not_1` (why it cannot be pressed), `.<error>`. A sentence
in “…” inside a note has a key too: `.asks` (the question before something is lost, then its answers), `.waiting`, `.again`,
`.after`, `.no_internet`, `.answer_lost`, `.wrong`, `.missing`, `.then`; for a special case `<route name>.moment.<case>.also`.
The second one of the same note ends in `_2`, the third in `_3`, in the order they stand there; what the sheet says in
two places has the first key only. The name of a screen is `<route name>.title`, also as the words of a way back to it.
"""

FOR_THE_LEAD = f"""\
This book says what to build. It has two halves.

## Fixed: `works/` (the app must do this)
Every screen, button, state, failure, route, field, server call, rule and name. Two builders make apps that work the same.
- `works/screens/<SCR>.md`: one complete sheet per screen. `works/paths/<FLW>.md`: each path with its branches.
- `works/global/`: app and people, names, navigation and `routes.json`, data and states, `contract.yaml` (server calls),
  shared state, rules, behaviour everywhere, phone, messages, pretend data, decisions and open points.
- `words/<language>.json`: every text of the app by key; the sheets quote the same wording. A key is {KEYS}\
- `tests.md`: given, when, then.

## Free: `looks/` (offers, the engine may do better)
Four levels. Choose once, then keep:
1. **Look**, the whole app: colours, typefaces, shapes, motion (`looks/look-<n>.md`, tokens beside it).
2. **Patterns**, the whole app: bar, list row, detail page, form, sheet, empty state, feedback, motion (`looks/patterns.md`).
3. **Layout**, per screen: `looks/screens/<SCR>.md`, one drawing (`.svg`) per layout. None is the default.
4. **Special touches**, per screen: one to three ideas, none is fine.

What the person came for fills at least half of the first view of a screen, whatever the look: a face of its own shows in
how things are made, never in how much room a title takes.

At every level the engine may make its own, as long as the fixed half holds. Each option is complete in itself:
do not mix loose parts of two options.
Write your choices into `build/chosen.json` before the first screen:
`{{"look": 1, "patterns": {{"bar": "PAT.bar.1"}}, "layouts": {{"SCR-001": "A"}}}}`

"""

ARRANGE = """\
- **Free** is what comes from `looks/`. Look and patterns were chosen for the whole app: keep them. **How this screen is
  arranged is your work, and one should see it.** The layouts show ways that hold; their order says nothing, and somebody
  else who builds from this text will take the first one. So, before you write code: say in one line each what the person
  comes for and what only this app can show here. Then arrange the screen so that this leads, and decide at least two of
  these yourself, otherwise than the layout you started from: what stands first and largest; how things are grouped; the
  form they are shown in (rows, columns, one large thing, a sentence, a drawing); where the main action stands; what is
  open and what opens on a touch. It must be better for the person, not only different: more seen at once, or done with
  fewer touches. If your own way is not better, keep the layout and change nothing. Every part and every button keeps a
  place. Write what you decided in the first lines of the file.
- **Seen at once** counts most, whatever the look: what the person came for fills at least half of the first view, what
  stands above it a quarter at most, and no button is cut through at the edge. Between what one fills in and the button
  that sends it stands no other button.
"""

ARRANGED = """\
- **Free** is what comes from `looks/`. It is built already: you get the code of this screen. Change its arrangement only
  where something you add has no place.
"""

FOR_A_SCREEN = """\
You build screens of this app; others build the rest at the same time, from the same book. This text is all you need.
- **Fixed** is all that comes from `works/`: every button, state, failure, route, field, server call, rule, name and word.
  Two builders make screens that work the same.
{free}- A key of a text is {keys}
"""

EVERYWHERE = """\
## What holds in every call and on every screen
- In calls and in shared state alike: a moment is text in UTC (`2027-01-05T18:40:00Z`), a date `2027-01-05`, a clock time
  `18:40`, money a whole number in the smallest unit, with the three-letter code of its currency beside it. A list kept on
  the phone has the rows and field names of the call that brought it; one the app fills itself, those of the thing named
  beside it. What is kept “one for each” lies in a table from the id to the value. A picture or a file is sent as the id
  its upload gave and comes back as the address to load it from.
- An amount is shown with the sign of its currency, as the app's language writes it, also where an example has only the
  number.
- When a button cannot be pressed for several reasons at once, the first one in its list that holds is said.
- A moment the app writes down itself, to count from it later, is by the clock of the server wherever the app knows it.
- Words wait for a value that is not known yet: never an empty placeholder or a guess.
- The mark against sending twice stays the same for the same try. After a clear answer, or when what is sent has changed,
  a new one is made.
- Where two places differ, the sheet counts, and on it the row counts before a test. A look, a pattern or a layout says
  where something stands and how it looks and moves, never what the app checks, does or says.

The foundation gives every screen these, under these names:
- `server.<call>(values)` never throws. It ends in one of three ways: `{ok: true, value}`; `{ok: false, code, value}`, an
  error; `{ok: false, code: ""}`, no answer (too late, or the connection broke). A code the sheet does not name is treated
  as **failed** in the behaviour everywhere. The sign-in is sent, renewed and emptied by the foundation, never by a screen.
- `shared.<state>`: `get()` (`null` when empty), `set(part)` (changes only the fields it names), `empty()`; on a screen
  `useShared("<state>")`.
- `useLook()`: the chosen look, light or dark as the phone is set: `{colour, letters, space, corner, motion}`, each by the
  names of the look (`colour.main`, `letters.title`). Patterns and components are imported by their names in the book.
- `say(key, values)`: a text of `words/`. `loadAgain(call, ...)`: all that shows the answer of this call loads it again;
  a screen hears it with `whenLoadAgain(call, handler)`.
- `openedFrom()`: the route name of the screen that opened this one, or `message`, `link`, `start`. `useInternet()`: yes or
  no. `awaySince(moment)`: the longest time in seconds the app was out of sight since then, without end when it was closed.
- `onMessage(handler)`: a message that arrives while the app is open: `{number, values}`, the values by the names of its
  text and of the address it opens; it returns the function that ends it. `newMark()`: a mark
  against sending twice. `atNextStart(job)`: what failed and is done again when the app opens. `signInEnded()`: does what
  **signed_out** says.
"""

ORDER = """
## Order of building
`build/plan.json` says who builds what and exactly which files and parts each worker reads. The text of each worker lies
ready in `build/portions/`: nobody has to read more than that one file. `short` in the plan means that a file is printed
there in the short form a screen needs.
First the foundation (theme, routes, client, shared state, patterns, components), then groups of screens. A screen that is
too big for one worker is built in two steps, one after the other: `shows` builds all that stands there and how it looks,
`does` gets that code and the whole sheet, and adds what every touch, answer and special case does. `left_out` names
what a step had no room for: look it up there when it is missing.

## Not in this book
Finished code, a forced layout, library versions, features nobody asked for, chapters about law or privacy,
the choice of outside companies. There is no server yet: the app first runs on the pretend data behind the same calls.
"""


def start_md(book: Book, short: bool = False, step: str = "") -> str:
    """``short`` is what somebody reads who builds screens and has this one text only; who adds what a screen does
    (``step`` "does") gets the arranged page and needs no word about arranging."""
    screen = FOR_A_SCREEN.format(free=ARRANGED if step == "does" else ARRANGE, keys=KEYS)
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
        "\n".join(
            [
                *head,
                screen + EVERYWHERE if short else FOR_THE_LEAD + EVERYWHERE + ORDER,
                # every sheet says it again
                *(
                    []
                    if short
                    else [f"Letters behind a line say where it comes from: {ORIGIN_KEY}."]
                ),
            ]
        )
        + "\n"
    )
