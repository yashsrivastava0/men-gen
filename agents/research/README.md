# Research agent (`mde_research_agent`)

The second agent of the Context Engine. It writes one of two results, and code picks which:

| The export carries | The run writes | Read by |
| --- | --- | --- |
| a complete package (`brief.package`, D-285) | the **research book**: `research_book.json` (`research.book.v1`) and `research_book.md`, how the best apps already solve each feature, path and screen (D-300, [ADR 0021](../../docs/adr/0021-research-book-and-pictures.md)) | agents 3, 4 and 5 |
| no package, or `RESEARCH_BOOK=off` | the older `research.json` (`research.v5`) | the Spec agent |

## The research book (`book/`)

Twelve steps in plain code, with limits by the size of the app: orders, cast, take each app apart, must-have check, questions, search and read, check each find, first draft, play agent 5, gap round, enhance, final checks. How each works, what was taken from others and what the runs taught: [AGENT-2-DESIGN](../../docs/frontend-engine/AGENT-2-DESIGN.md). Commands: [runbook](../../docs/runbooks/research-agent.md#the-research-book-agent-2-d-300).

```bash
uv run python -m mde_research_agent.book run --export docs/compass/outputs/stand-in-package-small-laundry-room.json --out data/book-runs/my-run --search-only
```

| Part | What is there |
| --- | --- |
| `book/steps.py`, `director.py`, `earlier.py`, `guard.py` | the steps in order; each is saved when it is done, so a stopped run goes on and a changed package writes only its changed sheets |
| `book/orders.py`, `cast.py`, `apps.py`, `must_haves.py`, `questions.py`, `reading.py`, `finds.py`, `gaps.py` | from the package to checked finds |
| `book/layouts.py` | what stands on the screens of other apps, as text, from pictures and help pages |
| `book/writing.py`, `sheets.py`, `look.py`, `summary.py` | the sheets, the look and the first page |
| `book/checks.py`, `loose.py`, `finishing.py`, `mending.py` | the checks by code, one repair, and what is taken out when it is still wrong |
| `book/pool.py`, `trace.py`, `why.py` | every page once; every step in `trace.jsonl`; the way back from a line to its search |
| `book/assemble.py`, `printer*.py` | the JSON, and the text printed from it |
| `calls/book/`, `calls/templates/book_*.jinja` | the twelve model calls |
| `domain/book.py`, `intake/pack*.py`, `data/book/*.yaml` | the shape of the book, the reader of the package, and all limits, words and patterns |
| `book/estimate.py`, `data/book/estimate.yaml` | the cost said before a run, the check that the money can finish it, `cost.json` |
| `adapters/search/keenable.py`, `adapters/search/app_store.py`, `data/providers.yaml` | the search services of the book |

**What it takes in.** Everything in the package. `tests/book/test_reads_compass.py` fails when a package holds a key nothing reads. **What it adds** is marked as a suggestion; what the user said or chose is not changed.

**Depth.** Size sets how wide the search goes (small 150 searches and 250 pages, medium 360 and 550, large from 600 and 900, scaled by features, paths and screens). Every feature the user asked for or that is a must, every main path and every screen with its own data or actions gets a full sheet at every size.

**Models.** High reasoning effort for the search words, the cast, the features, the questions, the check of finds, the sheets and the look; medium for reading pages and the rest.

Other agents read a book only through `packages/compass-intake` (`sheet_for`, `ideas_for`). Its measures and the STAND-IN tool are in `evals/research_book/`.

## The older engine

It is also a **standalone app**: one process, one address (`http://127.0.0.1:8120/`), its own front end (`apps/research-console/`), live models and the live web only. It does not call Compass and is not inside the Compass console. It reads approved Compass exports from a folder (`docs/compass/research-inputs/`, found automatically), searches the web, reads pages, extracts facts that **code** verifies against the page text, has a second model check every fact, and writes one playbook: `research.json` (`research.v5`), indexed by the Brief's ids, with evidence levels, norms (how common, how recent), suggestions, a confirm list, gaps, conflicts, lane quality and one digest per Spec lane; plus an evidence file (pages, quotes, offsets) and a readable Markdown report.

Design: `docs/architecture-v3/13-research-agent-design.md` (v5) and `14-research-proof-plan.md`. Build prompts: `docs/build-prompts/`. HTTP contract: `docs/api/research-agent.md`. Package page: `docs/packages/research-agent.md`. Runbook (how the owner tests it): `docs/runbooks/research-agent.md`. Decisions: ADR 0018 and its addendum, `docs/implementation/DECISIONS.md`.

The import name is `mde_research_agent` (distribution `mde-research-agent`) because `packages/research` already owns `mde_research` (D-126). That older package is untouched and not wired in here.

## How a run goes

1. **Read** a Compass export in any format (`intake/formats.py` is the one place that knows the layout; see `docs/research-agent/compass-contract.md`) and compute the research **load** from its content (features, rule facts, apps, sensitive data, references). Focused below 22, standard 22 to 57, deep from 58 (a 3-point margin below each boundary). The Compass tier is never an input. A missing approval or a changed hash is not a refusal: the Brief is researched and `input_quality.input_binding` (`verified`, `unverified_no_baseline`, `unverified_hash_mismatch`) says so; only a Brief with nothing to research is refused. A Brief that names several countries is read as a list.
2. **Plan** topics across the jobs (features, structure, flows, data, services, design, screens, local, and **trust** when the Brief shows health data, minors, identity checks, several regions or sensitive data, or payments together with two-sided money, and always for deep apps) from data files and **capability signals** found by code. A tiny app with no signal plans only two topics (light mode).
3. **Research**, one worker per topic in parallel: queries (anchor + place + intent), search through `SearchPort` (Tavily or Serper, with failover and a bounded second opinion), triage, read through our own `FetchPort` (tables and lists kept; soft 404s and walls skipped), extract typed items with **verbatim quotes that code verifies**, require every number in the quote (else widen to the sentence or reject), read dates and region from code, **check every item** with a second model (supported, partial, not supported, unsupported fields nulled), coverage audit, gap analyst follow-ups.
4. **Assemble** once: items with evidence level, independence by content, region and entity fit; norms; the main store (about 40,000 tokens) and an **appendix** (nothing is deleted to fit); digests; conflicts; gaps; lane quality and builder-need coverage. Twenty-eight validators (RV-01..28) run before the result is committed. Provider facts, platform constraints and compliance notes are extracted as single facts with one quote each; code builds the provider dossiers, the platform constraints, the compliance register and the lane decisions from the checked items (additive keys of `research.v5`, D-159, D-162).
5. **Stream** `research.event.v1` events over resumable SSE the whole time; the front end shows the plan, the feed, the counters and the cost.

Plain code controls the flow; every model call is one structured, schema-validated call through the shared gateway with a versioned spec, a mock handler (kept for the call contract; the app composition cannot reach it) and a deterministic fallback that never invents content. No agent loops. Web content is untrusted data: no tools on any call that reads it.

## Run the app

```
uv run python scripts/research_app.py start     # detached, prints the address
uv run python scripts/research_app.py status | logs | stop | restart
just research-dev                               # the same server in the foreground
```

The app always runs live. Without a search key it still starts and its Preflight explains; every start-run action is refused with the names of what to set. Money: USD 5.00 in total, tripwire 4.50, one budget-period ledger file each, restartable from the Budget page. See the runbook.

## Run the tests (offline)

```
uv run pytest agents/research -m "not integration and not live" -q     # the offline suite
uv run pytest apps/research-console -q                                 # the front end's helper and static tests
uv run python agents/research/tests/e2e/fake_app.py --port 8140        # the TEST-ONLY fake app for browser checks (offline doubles)
```

The test doubles (fake search and fetch, the in-memory store, a scripted gateway) live only in `tests/support/`; the app's composition root cannot select one (`tests/api/test_app.py` checks it).

## Layout

| Path | What |
| --- | --- |
| `src/mde_research_agent/core/` | pure code: load score, query anatomy, fusion, passages, quote normalisation and verification, **numbers and dates (RV-18)**, URL safety, source classes (registry, public-suffix patterns, `official_inferred`) and independence, currencies, prevalence and recency, norm keys, slots, hashing |
| `src/mde_research_agent/catalog/`, `data/` | the data files (jobs and slot schemas incl. `trust` and `platform`, the dossier layout `dossiers.yaml`, platform `capabilities.yaml`, depth by size `depth.yaml`, typed-value evidence `typed_values.yaml`, the Spec lane decisions in `lanes.yaml`, ceilings and the three caps, load rules, **signals**, authority registry (per country: `fetch`, `verified_on`, `language`), currencies and number words, intent words, template patterns, quality thresholds, estimates, eval tasks, provider prices) and their validating loader |
| `src/mde_research_agent/intake/`, `plan/`, `inputs/` | export reader and trust flags; target plan builder and signals; inputs discovery and the zero-cost preview |
| `src/mde_research_agent/calls/` | the model calls (plan, queries, gap analyst, extract per job, assemble, check v2, bake-off judge, eval probe and judge): specs, mocks, fallbacks, `templates/*.jinja` |
| `src/mde_research_agent/engine/` | director, worker, **in-topic checking**, budget, limiters, verification, spend booking |
| `src/mde_research_agent/assemble/`, `validators/`, `events/` | output assembly, the main store and appendix, quality, RV-01..28, the dossier, platform, register and lane-decision builders, event writer and reducer |
| `src/mde_research_agent/report.py`, `review.py`, `metrics.py`, `spotcheck.py` | the Markdown report, paged review and sources, honest metrics, the spot-check |
| `src/mde_research_agent/adapters/` | Tavily and Serper, failover, fetch, robots, caching, recording and replay |
| `src/mde_research_agent/spend/` | the spend record, budget periods and the budget control |
| `src/mde_research_agent/store/`, `api/` | file and PostgreSQL stores (one contract suite), FastAPI app, security middleware and SSE |
| `src/mde_research_agent/eval/`, `tools.py` | the evaluation harness (planted errors, consumer probe) and the bake-off tool |
| `contracts/` | generated JSON Schemas (`research.v5`, `research.event.v1`) with a drift test |
| `tests/` | unit, scenario, validator, determinism, generality, contract, store, API and CLI tests; `support/` (doubles), `e2e/` (the fake app), `fixtures/` |
| `.runtime/` | the app's data (git-ignored): runs, spend record, uploads, spot-checks, logs |

`rsch.plan`, `rsch.write_queries`, `rsch.gap_analyst`, `rsch.extract.<job>` for the ten jobs (the tenth is `platform`), `rsch.assemble`, `rsch.check`, `rsch.bakeoff_judge`, `rsch.eval_probe`, `rsch.eval_judge`. Routes of the older engine: writers use `fast` and `deep`; its **`standard` route is reserved for the checker** (D-127; the book uses all three routes by the kind of work, not as writer and checker), flagged `checker_vendor: same` when the gateway serves the checker route and the writer route from one vendor (a Haiku writer with a Sonnet checker is still "same"; a cross-vendor checker is `different`). Untrusted page text travels as one `text` field with no tools and no URL, action or tool fields in any output schema. The gateway's cap on untrusted text is raised to 120,000 characters (a checker batch is longer than the 20,000 default).

## Configuration (environment, never code)

`KEENABLE_API_KEY` or `keenable` (the first wins), `TAVILY_API_KEY`, `SERPER_API_KEY` (booleans only through `keys_present()`), `RESEARCH_BOOK` (`on`, `off`), `RESEARCH_SEARCH_PROVIDER` (`auto`, `tavily`, `serper`), `RESEARCH_LIVE_BUDGET_USD` (5.00), `RESEARCH_TRIPWIRE_USD` (4.50), `RESEARCH_DATA_DIR`, `RESEARCH_INPUTS_DIR`, `RESEARCH_UI_DIR`, `RESEARCH_STORE` (`file` or `postgres`), `RESEARCH_MAX_CONCURRENT_RUNS` (1), `RESEARCH_STALE_AFTER_S` (600), `RESEARCH_DEV_TOKEN`, `MDE_ENV_FILE`. The gateway cap is raised by the app to at least USD 6.50 (see the runbook); the repo ceiling stays 8.00 (D-125).

## Validators

RV-01..RV-28 in `validators/registry.py`, one pass test and one fail test each: schema, quotes, sources, tier, no new facts, query hygiene, corroboration, support, caps, coverage, **no private term in a query (RV-11: the owner's rule of 2026-11-13, replacing AD-54)**, budget ceilings, the Brief binding (RV-13: an error on a changed output hash, a warning when the input could not be verified), query anatomy, slots, `applies_to`, the event allowlist, **numbers in the quote (RV-18), independence by content (RV-19), region and entity fit (RV-20), every item checked (RV-21), the store and appendix (RV-22), recomputed evidence, lane quality and builder-need coverage (RV-23), the content aggregates recomputed from the items (RV-24 dossiers, RV-25 platform constraints, RV-26 compliance register, RV-27 lane decisions) and `applies_to` on every item (RV-28)**. RV-04 and RV-13 refuse a commit; a violation of RV-05, 09, 18 to 28 is a bug in assembly: the run still commits but as `partial`.

## Choosing the model (and the vendor)

The agent names routes (`fast`, `standard`, `deep`) and nothing else; it holds no model or vendor name (`tests/test_model_independence.py` fails if one appears). The gateway decides which model serves a route and which vendor serves the model (root rule 14, D-171). To switch, set `MODEL_ROUTES` in the launch environment, never in `.env`:

```
MODEL_ROUTES=fast=claude-haiku-5-5,standard=claude-sonnet-5-5,deep=claude-haiku-5-5   # Claude (needs ANTHROPIC_API_KEY)
MODEL_ROUTES=fast=gpt-6-luna,standard=gpt-6-luna,deep=gpt-6-luna                      # OpenAI (needs OPENAI_API_KEY), the default
MODEL_ROUTES=claude-haiku-5-5                                                          # one model for all three routes
```

The app refuses to start a run, and the Preflight page says why, when a route's model has no price in the gateway's `pricing.yaml` or its vendor's key is not set (names only, never values). Cassettes carry the model id in their key, so a run recorded on one model does not replay on another. The budget is its own period (`RESEARCH_LIVE_BUDGET_USD`, `RESEARCH_TRIPWIRE_USD`, restart on the Budget page) and counts model calls and search together.

