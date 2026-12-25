# ADR 0021: The research book, and pictures in the gateway

- **Status:** accepted
- **Date:** 2026-12-24
- **Deciders:** lead, on the owner's order (build prompt 15, D-300)

## Context

Agent 1 now hands over a complete package: numbered features, paths, screens, rules, a look. The Research agent (ADR 0018) reads and checks pages well, but answers topics, not the package. The developer of the app, which later is agent 5, needs to know for each screen what stands where, what each button does and what happens when something goes wrong. Much of that is only visible in pictures, and the gateway could send only text.

## Decision

1. **One book of numbered sheets** (`research.book.v1`): one sheet for every feature, path and screen, plus layouts, look, content, build hints, answers and checks of our guesses. JSON is the original; code prints the Markdown.
2. **An export with a package gets a book; one without runs the older engine, unchanged.** `RESEARCH_BOOK=off` brings the older way back for every export. Both use the same service, queue, budget, events and store.
3. **Twelve fixed steps in plain code.** Every model call is one structured call; nothing chooses its own next step. After the first draft one call plays the builder and asks what would have to be made up; code turns that into new searches; then every sheet is written a second time.
4. **Each line has one mark:** `found` (names finds), `package` (our own package says it, names where), `usual`, or `advice` (names what it rests on). Code checks marks, numbers, names of apps, refused things, repeated and empty sentences. Sheets that touch each other are read together for contradictions. One repair changes only the wrong lines; what it could not put right is taken out, or stays as an open question.
5. **Every find has a quote that code finds on the page.** The page and the quote are cleaned the same way (`core/markdown.py`), because page readers return Markdown. The older quote check stays as it is.
6. **Everything of a run lies in its folder** and is never done twice: searches, pages, pictures, finished calls, finished steps, and a trace with one line for each. A stopped run goes on with the same command.
7. **Pictures enter through the gateway only.** `mde_llm_gateway.pictures.Picture` is a field type of a call's input. The renderer takes the picture out before the prompt is made. Its hash is part of the cache and cassette key only when there is a picture, so older recordings stay valid. `mde_contracts` is unchanged. One call uses it (`rsch.book.see_screen`); it writes the screen down in words. The book and git hold no picture.
8. **Model calls write flat records.** The gateway allows five levels of nesting, which every vendor accepts; a complete sheet needs up to nine. The model names the sheet in each record, and code puts the sheet together.

## Alternatives considered

- **Let the older engine write into the sheets:** its topics, slots and lanes answer other questions. Kept beside it instead.
- **An agent that searches freely until it is content:** no limit on cost, no way to resume, and web text could steer it. Rejected by the repo's rules and by the order.
- **A new picture field in `mde_contracts`:** the contracts are frozen, and one call uses it.
- **Raise the nesting limit of the schemas:** it would bind the calls to the vendors that allow more (rule 14).
- **Keep the pictures in the book:** they belong to others. An exact description with the address and the day is enough to build from.

## Consequences

- Agent 5 can ask for one sheet by its number (`mde_compass_intake`, `sheet_for`) and gets the layouts and finds it names with it.
- The book costs more model calls than the older result: sheets are written twice. The limits stand in `data/book/limits.yaml`.
- Store pictures and web pages change; the book says on which day it saw them.
- Spec reads a book when it is given one, but its service does not fetch one yet.

## References

`docs/build-prompts/15-market-research-agent-prompt.md`, `docs/frontend-engine/AGENT-2-DESIGN.md`, ADR 0018, D-300, D-302.
