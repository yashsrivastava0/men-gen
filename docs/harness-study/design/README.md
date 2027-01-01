# Agent 5: the full design

2026-12-27, the fourth version. **All of it is a proposal. Nothing is built, and nothing has been run.** Every time, cost and size in it is a guess.

## Verdict

- **The shape holds.** Plain code runs the build. Models write inside folders they lease. Nothing reaches the preview before it is built and run.
- **It is complete on paper and too big to build at once.** Build the [first slice](00-decisions.md#16-the-first-slice): the runtime, then one screen at a time, then three workers.
- **One thing can still sink it, and no document can settle it:** whether a model, given the context the harness would send, writes a good screen that passes tests it did not write. Test that by hand before any harness code.
- **10 to 15 screens at once is a setting, not a promise.** A group of screens writes one at a time, so a 20-screen app (5 groups) has about 5 screens in the writing. 15 needs a large app and a bigger machine ([4.7](04-conductor-and-parallel-work.md#47-scaling-6-workers-then-10-to-15), [9.7](09-walkthrough-and-failures.md#97-the-same-design-at-60-and-120-screens)).
- **It cannot promise a correct or a beautiful app** ([9.9](09-walkthrough-and-failures.md#99-what-this-design-cannot-promise)).

## Read in this order

| Page | What it settles |
| --- | --- |
| [00 Decisions](00-decisions.md) | the words, names and rules. **Where a chapter disagrees with this page, this page wins** |
| [01 The system](01-system-overview.md) | parts, phases, one build from end to end |
| [02 Book, app model, generators](02-book-app-model-generators.md) | how the book is read and what code writes from it |
| [03 Runtime and server](03-runtime-server-backend.md) | what every app is built on, demo data, the backend |
| [04 Conductor and parallel work](04-conductor-and-parallel-work.md) | tasks, leases, shared changes, the publish gate, recovery, races |
| [05 Workers and tools](05-workers-and-tools.md) | each role, each tool, what each may write |
| [06 Context, cache, models](06-context-cache-models.md) | what each worker reads, caching, budgets, any vendor, cost |
| [07 Checks and repair](07-verification-and-repair.md) | tests, stale results, retries, review, quality |
| [08 The user and changes](08-user-experience-and-changes.md) | what the user sees, changes by chat, phones, logs |
| [09 Walkthrough and failures](09-walkthrough-and-failures.md) | one real build walked through, how it fails, the order of building |
| [10 The app on a phone](10-phone-preview.md) | the preview app, who can get it, accounts and costs (added 2027-01-01) |

The study behind it, and the three outside reviews with what was accepted and why, are in [harness-study](../analysis/README.md) and [reviews.md](../reviews/reviews.md).

## What changed from the third version

- **From the third review:** OpenAI caching needs explicit marks and more than one key at speed; the context budget is checked before each request; test IDs are per item and only where used; old results go stale when anything they depend on changes; an unsteady test on money, rights or saved data now blocks; publishing has a rollback state.
- **Parallel work:** one file for each screen in the app model, changed only by named operations; two shared fixers; a screen is judged inside the batched gate instead of getting a build of its own.
- **Attacking it found more,** mostly in parallel work and in ways a screen could pass and still be wrong. Those rules are in [sections 15 to 19](00-decisions.md#15-rules-found-by-attacking-the-design-they-win-over-any-older-sentence). The worst one: the gate would have blocked every batch, because tests for code not yet written were already failing.

## Choices that are yours

The base is settled: you chose Pi. Items marked (P) in your requirements were proposals, and the design departs from the ones below:

| Your page says | The design does | Why |
| --- | --- | --- |
| §22: you choose which harness to learn from | Pi's loop and model library | **you chose Pi** on 2026-12-27 (D-446) |
| §5 (P): `/shared` wins over the book | the book wins, unless you asked for the change | a model writes `/shared`; it must not overrule what you approved |
| §6 (P): one worker writes a whole journey | one fresh conversation for each screen, grouped by links | keeps the context small. It weakens your "different hands" reason, so the hand test should compare both |
| §6 (P): the kit worker also makes the examples | two roles | they need different instructions and tools |
| §6 (P): plain code makes `/shared` | code makes the skeleton; model workers write rules, call handlers and demo data | the book's rules are sentences |
| §13: the backend is built after you approve | the handlers exist from the first preview; the backend step swaps in the database | one set of rules, so the preview and the backend cannot disagree |
| §20: PGlite | a small store of our own for the preview, PGlite later | faster to reset in tests. **Cheaper to build: PGlite from the start.** My pick: measure PGlite's load time, and drop our store if it is fast enough |
| §20: Hono's typed client | a generated client | calls never throw and keep the book's names |
| §14 (P): few tests | code writes typed checks; a test writer covers actions, money, rights and saved data | without them "done" is the model's own word |
| §11 (P): ask when a wish is unclear | asks only when the answer changes data, money, rights, many screens or cannot be undone | fewer questions |
| §6 (P): the first screen is made alone | three examples, your yes, then one hard screen alone | the hard screen finds gaps in the kit early |
| §18 (P): a worker sees a skill's name until it needs it | the listed skills are loaded in full | the shared block stays the same bytes |
| §20 (P): react-native-reusables fills gaps | it is only the fallback base if HeroUI fails on the web | one base is easier to lock |
| §20: the named checks | adds Playwright for screen checks in the web preview | Maestro needs a phone |

**Also unanswered:** the study's other choices (its own TypeScript project, plain files for state, stopping for your yes on the examples, a real demo server, the hand test first). The design assumes my pick on each: [the table](../analysis/README.md#your-choices).

## What only a run can answer

| Question | Where |
| --- | --- |
| Can the model write a good screen from this context, within 3 tries, at a price you accept? | [9.10](09-walkthrough-and-failures.md#910-the-order-of-building) |
| Does the look pass on your phone? | the same |
| How long do a type check, a trial build and a PGlite load take on this Mac? | [experiments](../analysis/pipeline.md#10-experiments-before-the-harness) |
| Do screens of one group fit together when each has its own conversation? | the same |
| How often does a model act on a note about a shared change? | [4.11](04-conductor-and-parallel-work.md#411-shared-changes-while-screens-are-built) |
| Do the cache marks save what the guides say? | [chapter 6](06-context-cache-models.md) |

**Found on the way, not about the harness:** both sample books fail their own fingerprint. The files do not hash to the `package_hash` they state, so the harness would refuse them. The cause is not known; agent 3 should print them again.
