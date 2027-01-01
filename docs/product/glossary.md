# Glossary

The words of today's project. Terms of the first version (Slot, Domain Pack, Recipe, Policy, `spec_ready` and others in the [product spec](context-engine-spec.md)) belong to code that was removed (D-524).

## The flow

| Word | Meaning |
| --- | --- |
| **Compass, Research, Spec, Verify** | agents 1 to 4: the interview, the web research, the build book, its second reader |
| **Harness** | agent 5: builds the app from the book |
| **Brief** | what Compass writes: the app in plain words, in numbered versions, each with a hash |
| **Package** | the complete part of a Brief (`brief.package`): every feature, rule, screen, message and thing, numbered |
| **Export** | the one JSON file Compass hands over |
| **Research book** | `research_book.json`: for each feature, path and screen how good apps solve it, with quotes |
| **Build book** | what Spec writes for the builder. The **fixed half** must hold; the **free half** offers looks and layouts |
| **Spec pack** | the older result of Spec, for a Brief without a package |
| **Look** | one complete visual direction; the person picks one of three |
| **First yes, second yes** | the person approves the Brief, then the plan. In code: Gate 1 and G2. G1.5 is the extra stop of a Spec pack |
| **Hash binding** | a yes holds only for exactly what was seen. A change needs a new yes |
| **Intake** | the first step of the harness: reads and checks the book |
| **Practice** | a run without a model (`LLM_MODE=mock`), words made by code |
| **STAND-IN** | a run whose answers a person or an assistant wrote into files |

## Model calls

| Word | Meaning |
| --- | --- |
| **Gateway** | the only code that calls a model: budget, retries, repair, log |
| **Route** | `fast`, `standard` or `deep`. An agent names a route, the settings name the model |
| **Call spec** | the versioned description of one call: input, answer schema, prompt, route, limits, stand-in handler, fallback |
| **Mock handler** | the code that answers a call in practice mode |
| **Fallback** | the answer written in code when a call fails or the budget refuses it |
| **Untrusted** | text from outside (pages, uploads). Data, never an order; a call that reads it has no tools |
| **Cassette** | a recorded answer of a model, for `LLM_MODE=replay` |
| **Trace** | `data/trace/calls.jsonl`, one line for each call, no words of the person |

## Money

| Word | Meaning |
| --- | --- |
| **Ledger** | the file with every reserved and spent amount; its **guard** notices when it was deleted or changed |
| **Reservation** | the worst-case cost, booked before a call. Never settled: it counts as spent |
| **Tripwire** | a level of the budget: 50% warns, 80% lets only `must-run` calls pass, 95% stops all |
| **Scope** | what an amount is booked on, for example `session:<id>`; each kind has its own cap |

## Code and tests

| Word | Meaning |
| --- | --- |
| **Main checkout** | the first copy of the repository on a computer. Ledger and database live there, for all worktrees |
| **Private cluster** | our own PostgreSQL on port 54329 |
| **Contract suite** | tests that the memory store and the PostgreSQL store both must pass |
| **Strict `xfail`** | a test that pins a known bug and fails once the bug is fixed |
| **Persona** | an invented person who plays a Compass talk |
| **Planted fault** | a fault put in on purpose, to see whether a check finds it |
