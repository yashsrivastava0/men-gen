# The whole project on one page

A person describes an app. Four agents turn the idea into a build book, and the harness turns the book into a working Expo / React Native app.

```
idea ─► Compass ─► Brief ─► FIRST YES ─► Research ─► Spec (Verify inside) ─► book ─► SECOND YES ─► harness ─► app
```

| # | Step | Code | Port | Result |
| --- | --- | --- | --- | --- |
| 1 | **Compass** asks at most about eight questions and some about the look, and writes the Brief with its complete package | `agents/compass` | 8110 | the Brief (Postgres, or memory) |
| | **First yes**: the person approves one version of the Brief by its hash | `engine/gate.py` in Compass | | an export with the approved hash |
| 2 | **Research** reads the web: how good apps solve each feature, path and screen, each find with a checked quote | `agents/research` | 8120 | `research_book.json` |
| 3 | **Spec** writes the build book: a fixed half (what must hold) and a free half (looks and layouts to choose from) | `agents/spec` | 8130 | the book and `records.json` |
| 4 | **Verify** reads the finished book as a second reader, inside Spec's run (step `book_verify`) | `agents/verify` | | `verify.json` |
| | **Second yes**: the person picks a look and approves the plan by its hash | `service_book.py` in Spec | | the final book with its hash in `run.json` |
| 5 | **Harness** checks the book, plans, writes the code, tests it and shows the app | `harness/` (TypeScript) | | the app |

The website (`apps/web/app`, 5180) leads a person through steps 1 to 4. The harness is started by hand today: [make-an-app](../runbooks/make-an-app.md).

A Brief without a complete package takes the older way through Research (`research.json`) and Spec (a Spec pack, with one more approval of the structure). `RESEARCH_BOOK=off` and `SPEC_BOOK=off` force it.

## The ideas behind it

- **Code controls the flow.** In the agents each model call is one question with one checked answer. There is no agent loop and no framework. (The harness is different: it does run loops, by its own rules.)
- **The model proposes, code decides.** Answers are checked against a schema and by code. What fails is asked once more, then a fallback written in code takes over and the gap is said.
- **Nothing moves on without the person.** Both approvals are bound to a hash: [flow-and-gates](flow-and-gates.md).
- **Agents do not know each other.** They hand over files. Shared code is in `packages/`: [repo-layout](repo-layout.md).
- **No agent knows a model vendor.** It names a route (`fast`, `standard`, `deep`); the gateway decides the rest: [llm-gateway](llm-gateway.md).

## Two modes

`LLM_MODE=mock` (the default) needs no key, no network and no money: each call has a stand-in handler. `LLM_MODE=live` uses real models within the budget. `just flow` starts all parts in either mode.

## More

[Where data lives](data-model.md), [security](security.md), one page for each package in `docs/packages/`, the HTTP addresses in `docs/api/`, the harness in [harness-study](../harness-study/README.md).
