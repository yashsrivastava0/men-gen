# Spec agent HTTP API (`mde_spec_agent`, the Spec Bench backend)

Standalone app, one process, one address: `http://127.0.0.1:8130/` (static front end `apps/spec-bench/` plus `/api/*`).
Loopback only, same-origin only (no CORS), strict CSP, no cookies. It is **not** part of the main flow and imports
nothing from `mde_flow`, `context-api`, `web` or any other agent. Design: `docs/architecture-v3/19-spec-big-apps-bench-and-result-first.md`.

**Adapter contract (designed here, not built):** input = a Compass export plus an optional Research output
(`research.v5`); output = a Spec Pack folder (`MANIFEST.json`, `index.json`, files), its manifest, and the
`spec.event.v1` event stream. A later adapter into the main flow is a thin layer over exactly this.

## Conventions
- JSON everywhere. Errors: `{ "error": { "code", "message", "fix?" } }`; codes: `bad_request`, `not_found`, `conflict`,
  `run_active`, `not_ready`, `budget_blocked`, `refused_estimate`, `gate_required`, `bad_origin`.
- Money is integer micro-USD (`*_micros`). Timestamps are UTC ISO-8601 with offset. Ids: `run_<ulid>`.
- A pack holds user and model text: clients render it as text only (`textContent`), never as HTML.
- Single-flight: one active run per program; the same input hash joins the running run (`200` with `joined: true`).

## Health, budget, profiles
| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | `{ready, mode: "live"\|"offline_only", reasons[], fake: bool, version}`; `fake` is true only for the test fake app |
| `GET /api/budget` | `{period_id, cap_micros, tripwire_micros, spent_micros, reserved_micros, remaining_micros, state: ok\|tripwire\|exhausted}` |
| `POST /api/stop` | graceful stop of every active run: checkpoint and end `partial` (also SIGTERM) |
| `GET /api/profiles` | consumer profiles (id, capability class, effective window, `whole_pack_tokens`, `k`), with unset fields named |
| `GET /api/config` | the [J] numbers in force (read only) |

## Inputs (step 1) and auto-select
| Method and path | Purpose |
| --- | --- |
| `GET /api/inputs` | every Compass export found (`docs/compass/research-inputs`, `agents/spec/.runtime/inputs`, `SPEC_INPUT_DIRS`) classified: `{id, path, format, tier, size_band, profile, readiness{ready, missing[]}, drift_flags[], research_matches[]}` and every Research run found `{id, path, status, input_hash}` |
| `GET /api/inputs/auto?size=compact\|standard\|deep\|program` | the proposed pairs: `{compass_id, research_id\|null, reason, gaps[]}`; one-click override by passing other ids to `POST /api/runs` |
| `POST /api/inputs/upload` | a Compass export (and optionally a research.json); size-limited; stored under `.runtime/inputs/` |

## Runs (steps 2 to 6)
| Method and path | Purpose |
| --- | --- |
| `POST /api/preview` | the same body as `POST /api/runs`. The zero-cost preview of an input **before any run exists**: nothing is created, reserved or called. Returns the run preview shape (below, `GET /api/runs/{id}/preview`) plus `mode` (`live` or `offline`, from the `offline` flag), `profile_id`, `remaining_micros`, `budget_state` and `live: {allowed, blocked}`; when a live run could not start now, `blocked` carries the code, message and fix the start would answer with (`budget_blocked`, `refused_estimate`, `not_ready`, with `missing` setting names only). The Bench shows this and asks for an explicit confirm before it starts a run |
| `POST /api/runs` | `{compass_id, research_id?, consumer_profile?, offline: bool}` -> `202 {run_id}`. Refused with `refused_estimate` when the estimate's upper bound exceeds the remaining budget (plain message) |
| `GET /api/runs` | run history |
| `GET /api/runs/{id}` | snapshot: `{status: queued\|running\|paused_g15\|awaiting_g2\|approved\|partial\|failed, step, profile, gates{g15, g2}, spend_micros (this run in every period), estimate{low_micros, high_micros}, banners[], checked_by[], critic_vendor}` |
| `GET /api/runs/{id}/preview` | zero-cost preview (no model call): derived profile, inventory count, phases, estimated cost range, calls by step |
| `GET /api/runs/{id}/events?after=<seq>` | resumable SSE of `spec.event.v1` (`id: <seq>`, `event: <type>`); cursor also via `Last-Event-ID`; keepalive comments |
| `POST /api/runs/{id}/stop` | graceful stop (checkpoint, `partial`) |
| `POST /api/runs/{id}/resume` | continue from the last checkpoint; ends with the same bytes as an uninterrupted run. 409 `budget_blocked` when the period or this run has used its money |
| `POST /api/runs/{id}/g15` | `{decision: approve\|change, moves[]?, everything_in_one_release?: bool}`. `moves` are `{item, to}`: `item` is a feature id or an inventory item the page lists (a screen stands for the features it serves, so moving it moves those features; a system screen cannot be moved), `to` is the first release (`in`, `Phase 1 (first release)`) or later (`later`, `Phase 2 (later)`). Unknown items or places are refused (400) and nothing changes. `change` APPLIES the moves: the release plan is derived again with them, the run goes back to `queued` and stops at G1.5 once more with the new split (`applied: true`); a move to later is the person's own deferral (`reason: user`), a move in pulls the feature's screens in. The requests are kept (`g15_changes`) and `approve` records every move in force in the gate record (the I-4 override record) |
| `POST /api/runs/{id}/g2` | `{decision: approve, content_hash}`; binds the content hash; refused when the pack has a missing builder need When any check of the gate-3 report failed with blocker status the approval is refused (`gate_required`, with `blocking_checks`, up to 20, and `blocking_checks_total`) unless the body carries `acknowledge_blockers: true`; the acknowledgement is recorded in the gate record as `acknowledged_blockers` (code and where). `GET /views/g2` lists them as `blocking_checks`. |

### `spec.event.v1`
`run.queued`, `run.started`, `plan.ready`, `step.started`, `step.finished`, `call.finished` (kind, tokens, cost_micros, repaired), `validators.done`
(gate, blockers, warnings), `repair.rcode`, `repair.reask`, `banner` (e.g. `weak_route`), `gate.opened` (g15, g2), `gate.closed`, `checkpoint`,
`run.partial` (reason: `budget_cap`, `budget_tripwire`, `stop`, `rate_limit`, `no_credit`, `crash`), `run.resumed`, `run.finished`, `run.failed`.
Every event: `{seq, type, at, run_id, step?, data{}}`; `seq` is dense and starts at 1.

## The pack (read only, per run)
| Method and path | Purpose |
| --- | --- |
| `GET /api/runs/{id}/pack/tree` | files with token sizes per file; per task read totals |
| `GET /api/runs/{id}/pack/file?path=` | one file's text (`text/plain`); `path` is validated against the manifest |
| `GET /api/runs/{id}/pack/manifest` | `MANIFEST.json` |
| `GET /api/runs/{id}/pack/tasks` | task cards by wave |
| `GET /api/runs/{id}/pack/budget` | budget report: tokens by file kind and by format, task totals against the budget |
| `GET /api/runs/{id}/pack/checks` | every validator result with `{code, severity, where, why, fix}`; the builder-needs matrix (BN-01..17); the coverage matrix |
| `GET /api/runs/{id}/pack/selfcheck` | `evidence/self-check.json`: R-code changes, re-asks, flags, banners |
| `GET /api/runs/{id}/pack/verify` | `evidence/verify.json` (deep): findings, patches, rounds, canary results per task card |
| `GET /api/runs/{id}/views/g15` | structure view data: app map, roles and access, entities in plain words, inventory, phase split |
| `GET /api/runs/{id}/views/g2` | G2 view data: summary, flows, content maps, data in plain words, differences from the Brief, assumptions, ranked confirm list (top 20), capability tiers, store rules, suggestions, degraded nodes, code fixes and flags, risks |
| `GET /api/runs/{id}/views/screen/{sid}?profile=` | content map data of one screen on a mock profile (regions by importance with no position; MUST, USUALLY, COULD kept apart) |
| `GET /api/runs/{id}/views/journey/{flow_id}?role=&profile=` | stories, emotion line, moments that matter, unhappy paths, steps by declared entries and exits |
| `GET /api/runs/{id}/views/graph?role=` | navigation graph data (nodes, edges, in/later, unreachable, dead ends) |
| `GET /api/runs/{id}/views/data` | entities and lifecycles, operations, fixtures, mock behaviours, integrations with interrupted-flow and pending-timeout rules |
| `GET /api/runs/{id}/views/needs` | needs, blocks, assets, motion intents, stories, opportunities |
| `GET /api/runs/{a}/diff/{b}` | file-level diff of two pack versions by hash |
| `GET /api/runs/{id}/export/preview.html` | one self-contained offline `preview.html` for the pack |

## A run that writes a build book (an export with a package)

An export of agent 1 that holds a `package` gets a **build book** instead of a pack (ADR 0022; `SPEC_BOOK=off` brings the old way back).
Its record carries `book: true`, `chosen_look` (0 until the yes) and `can_take_back` (a change ended without a new book; see below). There is no gate in the middle: the run goes
`queued -> running -> awaiting_g2`. An app of more than 60 screens is refused before a run exists (400, with the reason).

| Method and path | Purpose |
| --- | --- |
| `POST /api/runs` | also takes `only: ["SCR-001", ...]` (a partial book) and `from_run: <run id>` (saved answers whose input did not change are used again) |
| `GET /api/runs/{id}/views/looks` | the page of the second yes: `{main_screen{id, name}, looks[{number, name, idea, sentence, recommended, relation, colours[{role, light, dark, yours}], typefaces[{name, families[]}], spoilers[], drawing}], recommended_look, chosen_look, look_chosen_by, picked_look, in_short, will_be_built[], offers[{id, title, what, why, costs, taken}], open_points[{id, question, options[{text, changes}], stand_in, expensive, answer}], answered[], differs[], holes[{where, text, count, code, details[]}], research_note, label, partial[], status, content_hash, can_take_back}`. At most 8 offers and 5 open points, the expensive ones first. `differs` begins with what the person would mind most; show the first eight and fold the rest. `holes[].text` is written for a person, `details` for an engineer |
| `GET /api/runs/{id}/drawings/{SCR}.{A}.svg?look=&dark=` | one layout drawn in one look, `image/svg+xml`, with a policy that forbids scripts and loading |
| `POST /api/runs/{id}/changes` | `{content_hash, offers{id: bool}, answers{id: text}, look?}`. Offers or answers that change something: 202 `{status: queued, rerun: true}`, the run goes on and waits again with a **new** hash; only the orders whose input changed are written again. A look alone: `{rerun: false}`, same hash. 409 with the new `content_hash` for an old hash, 409 for an approved book (start a new run with `from_run`), 400 for a number the book does not have. A live run is refused before it starts when the high end of the change's own estimate is more than what is left (422 `refused_estimate`, with `high_micros` and `remaining_micros`) |
| `POST /api/runs/{id}/changes/preview` | the same body as `changes`; costs nothing and changes nothing. `{mode, rerun, estimate{low_micros, high_micros, minutes_low, minutes_high, priced}, calls_by_step, screens[], remaining_micros, limit_micros, refused, refusal_message?, refusal_fix?, live{allowed, blocked}}`. Only the calls that can be made again are counted. `low` counts the screens the points and offers name. `high` is the dearer of two cases: those screens at worst, or every screen that shows a thing they speak of at the expected size. `calls_by_step` belongs to the second case |
| `POST /api/runs/{id}/take-back` | only when `can_take_back` is true. The book from before the change waits for the yes again, byte for byte and with its old `content_hash`; the event is `gate.opened` with `taken_back: true`. It costs nothing, and the answers already paid stay saved. 409 while the change is still being written (stop it first) and when there is no unfinished change |
| `POST /api/runs/{id}/g2` | the yes: `{decision: "approve", content_hash, look: 1..3}`. Without `look` the recommended one is taken and the book says so. The final book holds the chosen look only; the record keeps the approved hash and the hash of the final book |
| `GET /api/runs/{id}/views/progress` | `{status, step, screens[{id, name, main, written, layouts}]}` while the run goes on |
| `GET /api/runs/{id}/views/plan` | `build/plan.json`: the workers, their order, and exactly what each reads |
| `GET /api/runs/{id}/views/trace` | `{text}`: the run as a tree with times, tokens and cost, also while it goes on. The same text as `book trace` |
| `GET /api/runs/{id}/views/why?number=` | `{text}`: where a line comes from, by its number (`SCR-003.send_order`, `RUL-005`) or some of its words. The same text as `book why`; an unknown number is answered in the text |

`pack/tree`, `pack/file` and the views `graph`, `data`, `g15`, `g2`, `journey`, `screen` answer a book run in their old shapes, made from
the records. `views/looks`, `views/trace`, `views/why` and `changes` answer 409 for a run without a book. `simulate`, `probe` and `pack/tasks` know packs only.
Files of a run: `book/` (the product), `book-checks.json` (findings and numbers of the twenty checks), `book-previous.json` and
`changes.json` (after a change), `trace.jsonl` (what `book why` and `book trace` read), `before-change/`.

**A change is safe to begin.** Before it starts, every file of the run is copied to `before-change/`, except the logs (`events.jsonl`,
`trace.jsonl`) and what is only added to (`checkpoints/`, `looks-memory.jsonl`). When the change is stopped, runs out of money or breaks, the
run is `partial` or `failed` and `can_take_back` is true. Then `resume` goes on (only from `partial`), or `take-back` puts the copy in its place.
Until one of the two happens, `views/looks`, `graph`, `data`, `g15`, `g2` and the drawings show the book from before the change. `views/progress` shows the new one as far as it is.

**Two limits of money, one setting.** `SPEC_LIVE_BUDGET_USD` holds for all runs of a budget period together, and once more for each run over
all periods. A call must fit both. `remaining_micros` of a change is the smaller rest of the two.

## The mock front end's role (simulator and probe)
| Method and path | Purpose |
| --- | --- |
| `GET /api/runs/{id}/simulate?mode=all\|one\|parallel&consumer=<profile>&screen=<sid>` | `all`: allowed only if the pack fits the profile's `whole_pack_tokens` (else says why not); `one`: the exact files and bytes a worker reads (prefix + card + closure) and the token total against the budget; `parallel`: task cards by wave, worker slots from the profile's `k`, a dry-run timeline. Totals equal the packager's task totals |
| `POST /api/runs/{id}/probe` | `{task_id, offline: bool}`: the weakest profile reads the task card and returns `{outline[], blocking_questions[], assumptions[], acceptance_coverage[]}` (live inside the budget, or an offline stub) |

## Headless (Claude Code)
`uv run python -m mde_spec_agent bench auto --size deep` prints the proposed pair; `bench run --input <path> [--research <path>] [--offline]`
runs end to end and prints the run folder, gate results and the pack hash. For a build book: `[--from-run <run>] [--only SCR-001,SCR-002]`, and
`book show|why|trace <run> ...` reads the trail and `book take-back <run>` takes an unfinished change back ([runbook](../runbooks/spec-agent.md)). Both use the same auto-select function as the UI.
`bench export --run <run_id> [--out <dir>] [--label <text>] [--mode live|mock|auto] [--allow-skip] [--no-index]` copies a finished run
(found under the Spec data folder, or given as a run folder path) into `docs/spec-agent/outputs/<mode>-<date>/<run_id>/`: the manifest-listed pack files,
the evidence, graph and run record, `report.json`, `summary.json` and a plain-words README. Before anything is written it scans every file with the
repo's own guard patterns; a file that hits is not copied and is listed in `EXPORT-NOTES.md` (exit 1, or 0 with `--allow-skip`). It rewrites the parent
folder's index `README.md` and exits 2 on bad input (unknown run, run still going, a mode that disagrees with the run). The same code is
`scripts/spec_export_outputs.py`; see "Saving a run's output under docs/" in [spec-agent/README](../spec-agent/README.md).

## Files under `agents/spec/.runtime/`
`runs/<run_id>/{run.json, input.json.gz, events.jsonl, graph.json, checkpoints/, pack/, evidence/}`, `spend-record.json` (+ `.lock`), `inputs/`, `logs/`, `app.pid`.

## Response shapes the Bench front end reads (the backend must produce these)
The front end tolerates missing fields; these are the shapes it was built and tested against (`apps/spec-bench/tests`).
- `GET /api/inputs` -> `{compass:[{id, path, format, tier, size_band, profile, readiness{ready, missing[]}, drift_flags[], research_matches[ids]}], research:[{id, path, status, input_hash}]}`. `GET /api/inputs/auto` -> one proposal `{compass_id, research_id|null, reason, gaps[]}` or 404 when a size has none.
- `POST /api/runs` -> `{run_id, joined?}`; the run starts at once and pauses at G1.5 (`paused_g15`) for deep apps or when a capacity deferral is proposed, so Preview and G1.5 work on an existing run. `refused_estimate` carries `error.message` and `error.fix`.
- `GET /api/runs` -> `{runs:[{id, status, profile, spend_micros, created_at, pack_hash}]}`. Snapshot adds `gates:{g15, g2}` ("open"|"closed"), `last_seq`, `partial_reason`, `checked_by[]`, `critic_vendor`, `content_hash`.
- `GET /api/profiles` -> `{profiles:[{id, label?, capability_class, effective_window, whole_pack_tokens, k, unset[]}]}`.
- `GET /api/runs/{id}/preview` -> `{profile{id,label,why}, inventory_count, phases[{name, screens, note}], estimate{low_micros, high_micros}, calls_by_step:{step:n}}`.
- Events: `gate.opened`/`gate.closed` carry `data.gate`; `banner` carries `data.code`; `validators.done` carries `data.gate`, `data.blockers`, `data.warnings`; `run.partial` carries `data.reason`; `call.finished` carries `kind`, `tokens` (number or `{in, out}`), `cost_micros`, `repaired`; `run.finished` carries `data.status`.
- `POST /g15` -> `moves[]` as `{item, to}`; `POST /g2` also accepts `suggestion_choices:{id: bool}` (the include/exclude toggles).
- `GET /views/g15` -> `{app_map[{name, screens, modules[]}], roles[{name, access[], home}], entities[{name, plain, fields[]}], inventory[{id, title, module, phase}], phases[{name, count|items, why, pulled_in[]}], pull_in_rule}`. Since 2026-12-23 it also carries `banners[{code, message, fix}]` (for example `structure_template` when the Brief is part template), `waiting[{screen, part, features[], reason, why}]` (every approved screen not built in the first release, with its reason: `first_release`, `user`, `template`, ...) and `journeys_cut[{journey, role, kept, total, left_out, waiting[], reasons[], plain}]` (each journey that loses steps).
- `GET /views/g2` -> `{summary{text}, content_hash, app_map, flows[{id, title, roles[], steps[]}], content_maps[] (the /views/screen shape), data[{entity, plain}], differences_from_brief[], assumptions[], confirm_list[{category: money|legal|identity|other, text, why}], capability_tiers[], store_rules[{store, plain}], suggestions[{id, text, why}], degraded_nodes[], code_fixes[], flags[], risks[{text, severity}], blocking_needs[]?}`. It must stay readable after approval (the hand-off views use it).
- `GET /views/screen/{sid}` -> `{id, title, purpose, regions[{name, importance, text, items[]}], actions[{label, intent, effect}], states[{name, text}], copy[{key, text}], hero_records[]}` (importance `must|usually|could` for the voice, or separate arrays).
- `GET /views/journey/{flow}` -> `{title, role, stories[], emotion_line[{label, level, feeling}], moments_that_matter[], unhappy_paths[{what, recovery}], steps[{screen_id, title, says, entries[], exits[{label, to}]}]}`.
- `GET /views/graph` -> `{roles[], entries[], nodes[{id, title, app, in: true|"later"}], edges[{from, to, label}], unreachable[], dead_ends[]}`.
- `GET /views/data` -> `{entities[{name, plain, lifecycle[], fields[]}], operations[], fixtures[], mock_behaviours[], integrations[]}`; `GET /views/needs` -> `{needs, blocks, assets, motion_intents, stories, opportunities}` (lists of objects).
- Pack: `/pack/tree` -> `{files[{path, tokens}], tasks[{id, title, read_tokens, budget}], task_read_budget}`; `/pack/tasks` -> `{waves[{wave, tasks[{id, title, tokens}]}]}`; `/pack/budget`, `/pack/selfcheck`, `/pack/verify` free-form objects (verify: `{enabled:false}` or 404 when it did not run); `/pack/checks` -> `{results[{code, severity, where, why, fix}], builder_needs[], coverage}`; `/diff/{b}` -> `{files[{path, status}]}`.
- `GET /simulate`: `all` -> `{allowed, reason, pack_tokens, whole_pack_tokens}`; `one` -> `{files[{part: prefix|card|closure, path, bytes, tokens}], total_tokens, budget_tokens}`; `parallel` -> `{slots, waves[{wave, tasks[{id, title, tokens, slot?, start?, end?}]}]}`.
- `POST /api/inputs/upload` takes the raw JSON text of one Compass export; `/api/health.reasons` is a list of strings.
