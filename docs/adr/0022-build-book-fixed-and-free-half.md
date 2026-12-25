# ADR 0022: Spec writes a build book with a fixed and a free half

- **Status:** accepted (owner's prompt 16, D-320 to D-322; built and tried in D-330 to D-433)
- **Date:** 2026-12-24
- **Deciders:** owner, lead

## Context

Spec used to hand over a "pack": what the app does, with nothing about how it looks beyond a line of mood words. Three builders who built one booking from it could not finish, because each invented own names (`docs/status/context-audit-2026-12-22/build-test-2026-12-24.md`). Much of agent 1's package (its paths, people, niche, services) reached no call of Spec at all. And a pack that says where a button stands ties the front-end engine down, while one that says nothing lets it fall back to the same plain screens for every app.

The owner's measure: two engines get the same document. Their apps work the same, may look different, and inside each app all screens look like one family.

## Decision

1. **An export with a package gets a build book, `<run>/book/`.** It has a fixed half (`works/`: routes, data, states, server calls, rules, every button with all its answers, paths, texts by meaning, all names) and a free half (`looks/`: three complete looks, patterns, several layouts per screen, touches). `START.md` says that the engine may make its own at every free level as long as the fixed half holds. Exports without a package run the old way with the same bytes as before; `SPEC_BOOK=off` brings the old way back for all.
2. **One store of records, everything else is printed.** `records.json` (`mde_spec_core.book`) is the only product of the run. No model writes files. The same records give the same bytes. Every record has a number and one origin: said, approved, found, usual, decided (with a reason), open (with a stand-in). Agent 4 and the consoles read the records, not the prose.
3. **Loosen first.** Agent 1 writes fact and form in one sentence. Each package line is split: the fact binds, the form is one offer among others, except what the person typed.
4. **Names before screens.** Things, fields, states, routes, server calls, error codes, shared state and components get their names before the first screen is written, and code freezes them. A writer that misses a name asks for it (`needs_names`); between two waves one call answers all requests together.
5. **An answer is saved under its own input** (`mde_spec_core.book.keys`): call, prompt, schema, route, offline or not, and what the call was given. One mechanism serves a stopped run, an offer taken, an answered point and a changed package, also across runs (`--from-run`). Examples and "names that must stay" do not count for the key. A record whose package lines did not change is kept from the book before, byte for byte.
6. **Depth is counted in answered questions** (`data/book-questions.yaml`), never in pages. One finished screen per family sets the level; every later order carries finished sheets as examples; a critic that plays the engine asks at most six questions per screen, then the screen is written once more. Screen 60 gets the same portion size, examples and questions as screen 1.
7. **The judge is never the writer.** Six ideas from two starting points, a judge keeps three; looks, layouts of main screens and touches are judged with fixed tests (would it fit any other app as well? do the options differ in structure?). Code measures contrast, typefaces, places, zones and the distance between looks, also to looks given out before. One of the three looks shows exactly the colours the person picked, whatever the judge would like better.
8. **A flagged hole is honest, a hidden one is a bug.** Twenty checks by code; bookkeeping is repaired by code; one re-ask with the exact message; then a flag that the user sees at the second yes.
9. **The second yes picks the look.** A change (offer, answer) goes through the same pipeline and gives a new hash; the yes carries the hash and the number of the look; then code prints the final book with that look only. There is no gate in the middle: the user approved features and screens with agent 1.

10. **A text has a length, an answer has none.** `book-limits.yaml` says how many characters of text a sheet and the layouts of a screen may have. The order says the number, code counts and sends back what is longer. What may go is what stands there twice; an answer, a value, a name or a sentence the person reads may not. A worker reads at most 28,000 tokens, and gets only what the foundation does not already hold: not the whole contract, state, texts or colour values a second time. A screen that is still too big is built in two steps by two portions (what stands there and how it looks, then what happens): leaving out the look would have made the free half worthless on the screens where it matters most.

## Alternatives considered

- **Extend the pack.** Its checks forbid exactly what the book needs (library names, words about form, unlisted files), and the graph behind it comes from agent 1's older sections, which turn sentences into fields. Two contracts side by side are clearer than one with exceptions.
- **One writer per screen for both halves.** Cheaper, but in the test designs the logic was bent to make a layout pretty, and buttons were forgotten in the layout.
- **A list of moods per category of app.** This is how all apps of one kind become the same. The character is derived from the package of this one app instead.
- **A key per run and input file, as before.** Any change of the package would have repeated every call.

## Consequences

- Agents 1 and 2 stay as they are. `research_in.py` is the only place that reads the research book of agent 2.
- Verify (agent 4) does not know the book yet; a book run skips its pack checks. What it has to check in the book is listed in `docs/packages/spec-agent.md`.
- More calls than before; the estimate before a run counts them (`views/book_estimate.py`). The money limit per run (USD 5.00) is unchanged.
- Apps above 60 screens are refused before a run starts; "area by area" has one marked place in the code (`lanes/book/sorting.py`).
- The front-end engine writes its choices to `build/chosen.json`.
- **The free half does not by itself make two builds of one book look different.** Two builders who read the same text arrange a screen the same way, whatever the text asks of them (measured three times, `docs/evals/reports/spec-book-stand-in-2026-12-25.md`). It makes apps look different from each other and from the average. Whoever wants a second face for the same app has to choose another look or other layouts for that build.
