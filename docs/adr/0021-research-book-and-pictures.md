# ADR 0021: The research book as the result of agent 2, and pictures through the gateway

- **Status:** accepted (owner's approval D-300, by sending prompt 15)
- **Date:** 2026-12-25
- **Deciders:** owner (design), lead (build)

## Context

Agent 1 now hands over a complete package (D-285). The older Research engine answers topics such as payment rules and market facts: of 68 sampled facts 13 were useful, none said how similar apps look, and a finished plan cited 3 of 209 finds. The front-end engine needs layouts, looks, states, real content and build hints for each feature, path and screen.

Two things did not fit the existing build: the result is no longer a list of topic facts, and the best source for a layout is a picture, while the gateway could only send text.

## Decision

1. **A second engine inside `agents/research`** (`book/`), not a new agent. An export with a package gets a research book, an export without one runs the older engine, unchanged. `RESEARCH_BOOK=off` brings the older way back.
2. **One result, `research.book.v1`,** numbered records in `research_book.json`; `research_book.md` is printed from it by code. A sheet carries the number of the package record it belongs to. Every line has exactly one mark: found, usual, advice.
3. **The book is the run's result.** Stores, events, spend record and console stay. A run folder holds `research_book.json` in the place of `research.json`; no database change.
4. **Code steers, the model proposes.** Twelve calls `rsch.book.*`, each structured, versioned, with a mock and a fallback that leaves out instead of inventing. Code gives numbers, counts, checks quotes on the stored page, figures and app names against the finds, contrast and typefaces.
5. **Pictures go through `packages/llm-gateway` and nowhere else.** A picture is a value of the gateway, taken out of the call's input by the renderer and put on `ProviderRequest`. Its hash is part of the cache and cassette key, its tokens part of the estimate before the call. `mde_contracts` does not change. Only the call `see_screen` uses it. The book holds text, never a picture.
6. **Search services are data** (`data/providers.yaml`): Keenable first for a book, Tavily and Serper as the reserve; the store search and its reviews beside them. `SearchPort` and `FetchPort` stay the only seams.
7. **Other agents read the book through `mde_compass_intake`** (`sheet_for`, `ideas_for`), because agents never import each other.

## Alternatives considered

- **A new agent folder.** It would repeat the adapters, the quote check, the stores, the spend record and the console.
- **Changing the older engine to answer new topics.** Its catalogue, slots and coverage rules are made for facts about a market; a sheet needs comparison, layout and advice.
- **A model that searches by itself with tools.** Not repeatable, not bounded, and against the repository's rule that calls which read web text have no tools.
- **Pictures as an input type of `mde_contracts`.** The contracts are frozen, and no engine but this call needs pictures.
- **Storing pictures for the front-end engine.** They belong to others. The text of a layout reference is what may be used.

## Consequences

- Two engines live side by side until the older one is retired; both use the same ports and guards.
- A layout reference is only as good as the pictures a help centre or store shows. Where there are none, the book says "described" or "basic structure".
- A vendor that cannot read pictures makes `see_screen` fall back: the book then has no "seen" references and says so.
- A later change of the book's shape is a new schema version; readers must stay tolerant to missing parts.

## References

[Prompt 15](../build-prompts/15-market-research-agent-prompt.md), [design](../frontend-engine/AGENT-2-DESIGN.md), D-300, D-302 and later, [ADR 0018](0018-research-agent-architecture.md).
