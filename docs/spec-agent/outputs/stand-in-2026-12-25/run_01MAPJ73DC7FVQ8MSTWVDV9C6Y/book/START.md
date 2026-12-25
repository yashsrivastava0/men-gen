# Build book: Morning Bread

**STAND-IN:** the texts of this book were not written by the product's own models.

**Partial book:** only SCR-001, SCR-002, SCR-003, SCR-004, SCR-005, SCR-006, SCR-007 are written out; the other screens are not.

**Chosen look:** 1 (the recommended one; the user picked none).

This book says what to build. It has two halves.

## Fixed: `works/` (the app must do this)
Every screen, button, state, failure, route, field, server call, rule and name. Two builders make apps that work the same.
- `works/screens/<SCR>.md`: one complete sheet per screen. `works/paths/<FLW>.md`: each path with its branches.
- `works/global/`: app and people, names, navigation and `routes.json`, data and states, `contract.yaml` (server calls),
  shared state, rules, behaviour everywhere, phone, messages, pretend data, decisions and open points.
- `words/<language>.json`: every text of the app by key; the sheets quote the same wording. A key is `<route name>.<part or button>`, then `.done` (after success), `.not_1` (why it cannot be pressed), `.<error>`. A sentence
in “…” inside a note has a key too: `.asks` (the question before something is lost, then its answers), `.waiting`, `.again`,
`.after`, `.no_internet`, `.answer_lost`, `.wrong`, `.missing`, `.then`; for a special case `<route name>.moment.<case>.also`.
The second one of the same note ends in `_2`, the third in `_3`, in the order they stand there; what the sheet says in
two places has the first key only. The name of a screen is `<route name>.title`, also as the words of a way back to it.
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
`{"look": 1, "patterns": {"bar": "PAT.bar.1"}, "layouts": {"SCR-001": "A"}}`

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

Letters behind a line say where it comes from: S said by the user, A approved by the user, F found in research, U usual, D decided by Spec (with the reason), O open (with the stand-in).
