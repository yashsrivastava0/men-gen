# Scale audit of the Spec agent hand-over (20 / 60 / 120+ screens)

Measured 2026-12-22, offline only (mock model text). Repo not changed. Labels: **[M]** measured here, **[C]** read in code,
**[I]** inferred. Mock text is a placeholder: only structure and numbers are judged.

Runs are under `agents\spec\.runtime\runs\` (git-ignored). Scripts are beside this file:
`run_bench.py`, `run_every.py`, `measure.py`, `curve.py`, `derive_probe.py`, `cap_sweep.py`, `one_over.py`, `churn.py`, `est.py`, `thin.py`, `mk_single.py`.

## 0. Short answer

- The packager itself scales. 140 screens in one app and 240 screens in a synthetic graph assemble without truncation, and a screen's own
  file stays about 2k tokens at every size.
- What does not scale is (a) the depth of the input behind each screen, (b) the plan that lets 30 to 68 workers build one app, and
  (c) anything that happens after the first release or after approval.
- In the only real Thorough export, 68 of 132 screens and 15 of 22 entities come from Compass's own failure fallback. No token budget fixes that.

## 1. Measurements [M]

| | synth 20 | real produce marketplace | synth 60 | real freight | synth 120, one app | freight remade as ONE app, "everything" | synth 4 x 35 |
|---|---|---|---|---|---|---|---|
| Run id ends in | GSP2M | J8SZG | XF20M3 | YCJGH | JMZ407 | N21 | RBCZF |
| Apps / screens in (Compass) | 1 / 20 | 4 / 28 | 1 / 60 | 5 / 132 | 1 / 120 | 1 / 132 | 4 / 140 |
| Screens after Spec adds system and derived ones | 20 | 37 | 60 | 140 | 120 | 140 | 140 |
| Written in Phase 1 / waiting | 20 / 0 | 37 / 0 | 60 / 0 | 65 / 75 | 120 / 0 | 140 / 0 | 140 / 0 |
| Final status | approved | approved | approved | approved | **partial, no hand-off** | approved with 1 blocker acknowledged | approved |
| Files | 93 | 140 | 213 | 242 | 369 | 285 | 403 |
| Pack tokens (3.0 chars/token) | 146k | 214k | 343k | 331k | 612k | 473k | 577k |
| Prefix tokens (cap 10k) | 1,367 | 2,500 | 1,908 | 3,917 | 2,093 | 3,879 | 2,580 |
| Tasks: foundation + pilots + bulk | 1+3+5 | 4+12+7 | 1+5+11 | 5+25+11 | 1+5+26 | 1+5+25 | 4+20+48 |
| Screens per screen task, mean (max) | 2.5 (4) | 1.95 (10) | 3.75 (6) | 1.81 (12) | 3.87 (6) | 4.67 (12) | 2.06 (3) |
| Task read min / median / max (budget 28k) | 9.8 / 18.2 / 24.8k | 8.3 / 9.6 / 20.5k | 10.8 / 22.2 / 27.5k | 9.5 / 10.4 / 27.5k | 11.0 / 21.9 / 27.7k | 10.1 / 21.6 / 28.0k | 11.6 / 16.7 / 23.3k |
| Share that is screen files / shards / prefix / front-end allowance | 26/42/8/24% | 24/25/19/31% | 38/33/9/19% | 25/15/29/30% | 38/33/10/19% | 41/20/19/19% | 25/34/15/24% |
| Same tasks at 2.5 chars/token: over 28k | 1 of 8 | 0 of 19 | 7 of 16 | 4 of 36 | 11 of 31 | 13 of 30 | 0 of 68 |
| Foundation task: recorded / true read | 5.4k / 59.7k | 6.5k / 61.2k | 5.9k / 62.1k | 7.9k / 63.7k | 6.1k / 64.7k | 7.9k / 66.7k | 6.6k / 65.9k |
| `depends_on` edges | 23 | 160 | 71 | 455 | 161 | 155 | 1,232 |
| Navigation links crossing tasks / inside a task | n/a (synth) | 44 / 15 | n/a | 107 / 24 | n/a | 204 / 82 | n/a |
| Shared blocks / built by 2+ tasks | 0 | 0 | 0 | 1 / 1 | 0 | 18 / 18 (up to 4 tasks) | 0 |
| Files no task card reads (tokens) | 45 (34k) | 67 (46k) | 97 (95k) | 129 (90k) | 149 (175k) | 86 (65k) | 203 (149k) |
| Model calls (mock run) | 26 | 25 | 75 | 84 | 108 (stopped before Verify) | 120 | 155 |
| Estimate, live USD | 0.10-0.17 | 0.14-0.25 | 0.31-0.54 | 0.40-0.67 | 0.55-0.94 | shown 0.31-0.52, for 64 screens | 0.59-1.00 |
| Estimate, live minutes | 8-16 | 9-17 | 12-28 | 13-34 | 15-41 | shown 12-26 | 15-42 |
| Offline wall / peak memory | 13 s / 97 MB | 25 s / 105 MB | 54 s / 160 MB | 49 s / 123 MB | 99 s / 137 MB | 81 s | 92 s / 133 MB |

Notes. Synthetic inputs skip Compass intake and the release planner, so the 60-screen cap is never applied to them, and their modules are
round-robin, so their cross-task links are an artefact and are marked n/a. The estimate is the repo's own formula; its constants are
marked as judgement in the data file. One live anchor exists: the saved Thorough live run cost USD 0.538 with 83 calls, 10 fallbacks, and
a largest task card of 27,868 of 28,000 tokens (`docs/spec-agent/outputs/live-2026-11-14/run_01M7CQCXT7XKPQKGVVT7JGYTQH.report.json`).

### Growth curve, one synthetic app, assembly only [M]

| Screens | prefix | routes.json | openapi index | events.json | auth-matrix | build plan (warning cap 8k) | pack | blockers |
|---|---|---|---|---|---|---|---|---|
| 20 | 889 | 814 | 1,194 | 888 | 768 | 3,458 | 78k | none |
| 60 | 1,006 | 2,446 | 2,590 | 2,569 | 1,748 | 6,476 | 219k | none |
| 80 | 1,073 | 3,263 | 3,237 | 3,378 | 2,205 | 11,364 | 287k | V-28 (over 60) |
| 100 | 1,123 | 4,078 | 3,974 | **4,244** | 2,728 | 13,172 | 359k | V-28, V-26 |
| 120 | 1,189 | 4,895 | **4,637** | **5,093** | 3,185 | 11,243 | 428k | V-28, V-26 x2 |
| 240 | 1,556 | 9,790 | 8,783 | 10,223 | 6,060 | 20,447 | 895k | V-28, V-26 x3 |

(Here entities grow with screens, 44 at 120. The freight remake has 22 entities, so it passes these three files at 140 screens.)

## 2. Input depth falls as the app grows [M]

| Real export | Screens | From the floor template | Entities | Median fields | Entities with 2 fields or fewer |
|---|---|---|---|---|---|
| Quick yoga | 13 | 0 | 5 | 4 | 0 |
| Standard marketplace | 28 | 0 | 10 | 4.5 | 3 |
| Thorough freight | 132 | **68** | 22 | **2** | **15**, all exactly `name`, `details` |

- The 68 are 17 features x list / details / new-or-edit / status, with the exact names and purposes of the `floor:` block in
  `agents/compass/src/mde_compass/catalog/structure_patterns.yaml`. That file says a floor "is a failure to be fixed in a live run, never a feature". [C]
- 25 of the 65 released freight screens are floor screens. The Driver app gets both "My Trips (list)" and "trip updates and delivery proof (list)".
  `SCR-094` "trip updates and delivery proof: new or edit" is a form with two text inputs, `name` and `details`: no photo, signature or time.
- Intake computes `structure.source = mixed` with 9 fallbacks for freight, but nothing in `agents/spec/src` reads it; the run shows no banner and the
  card's provenance says `compass:SCR-094`. [C, M]
- The Spec module call can append fields (`prod_module/patch.py`), so a live run is better than this mock run. How much better was not measured: the
  live pack is not in the repo, only its report.

## 3. What happens at screen 61

**It is a phase split with consent, not a hard cut, in the planner; and a blocker in the checker.**

- `scope_cap_per_app_phase: 60` in `packages/spec-core/src/mde_spec_core/data/spec-config.yaml`. No environment variable, run option or API field. Doc 15 calls
  it "a starting value, not a limit". [C]
- `derive/release.py`: over the cap, the least critical features go to Phase 2 with everything that depends on them. A feature the user asked for in their
  own words as a must is not deferred without consent. G1.5 shows lists, reasons and consents. [C]
- The freight export as ONE app with every screen core (140 screens) [M]:
  - cap 60: 64 written, 76 waiting. User musts block the last four, so it stays over the cap.
  - 7 of 20 journeys disappear and 9 of the 13 kept lose steps, silently: `flows_dropped` is computed and read by nothing.
  - One screen over a cap of 139 removes 4; caps of 120, 100 and 80 give 107, 100 and 79.

**Defects around the cap**

1. **V-28 ignores the user's choice.** `validators/release.py` raises a blocker for any app over 60 even when the user chose "Everything in one release" or
   accepted the over-cap conflict at G1.5. The 140-screen run reached G2 with that one blocker and had to be approved "anyway". [M]
2. **"Everything in one release" does not mean everything.** It only skips the capacity step. On the real freight export it leaves 65 screens at 65; the 75
   outside Compass's core set still wait, while the page answers "Recorded: everything goes in one release". [M, C: `release.py` line 429, `views/g15.js`]
3. **The estimate is not refreshed** after that choice: the 140-screen run still showed the 64-screen estimate. Choosing it also clears checkpoints, so the
   plan, product and design calls ran twice. [M]
4. **The synthetic 120-screen run ended `partial`**: V-28, plus `contract/events.json` (5,093) and `contract/openapi.yaml` (4,638) over the 4,000 cap. The step that ends
   the run is BN-17, which only looks at an app's own `scope_cap`; synth sets it and real inputs do not. For a real app the two contract breaches should be
   blockers to acknowledge at G2; no automatic repair ran here. [M for synth, I for a real app]

**What a deferred screen leaves behind** [M on real freight unless said]

- Good: no dangling screen links, actions or journey steps in any run; later entities, operations and contract files are marked later.
- 9 features stay "in" although some of their screens wait. The outline is written only for features that are "later", so 13 waiting screens have no outline
  and 10 are named nowhere in the pack. Example: "Trip documents" is in, but its list, details, form and status screens are gone; what counts as its coverage is
  one "Trip Document form".
- In the one-app variant "finance management" is still "in", while its only remaining screens are People, Person details and Invite or edit a person. V-19
  passes because any citing screen counts. One released entity points to a later one (`ENT-004.customer_company_id` to `ENT-001`).
- The code engine is told only through `global/scope-ledger.json` (no task card reads it) and one line in `apps/<APP>/app.md`.

**Phase 2 generation exists only in the design docs** (doc 15 section 6.3, doc 19 BG-13). In code it is a label in views. [C]

**Route names.** Paths are `/` + slug of the screen name. The 140-screen app has two screens at `/staff_access`; no validator checks that paths are unique. Expo Router is
file-based, so two workers would claim the same file. [M; the consequence is I]

## 4. Budgets

- All numbers are marked `[J]` (judgement) in the config and come from doc 15 section 5.2: prefix 10k + shards 6k + module 3k + one slice 5k + front-end allowance 4k = 28k.
  The loader refuses an inconsistent set, which is good. [C]
- All three consumer profiles have about a 1M nominal window and `effective_context_tokens: null`: nobody has measured where quality drops. 28k is a
  defensible, conservative size for a weak model, and the weak route costs 5x above 100k. It is not evidence-based. I would keep small tasks and spend the
  spare room on missing context, not on more screens. [I]
- **The profile is a label only.** `assemble_and_check` never passes the profile's 2.5 chars/token, a larger `task_read_budget` or `k_fe`. Everything is
  counted at 3.0, so tasks are under-counted by about 20%: 13 of 30 tasks of the 140-screen app are really over 28k. [C, M]
- **Nothing is silently truncated by the packager.** Over-cap screens move long texts to `.detail.md`, then it fails loudly. [C]
- **But the foundation task hides its size.** It lists `routes.json` and `tokens.dtcg.json` as reads and does not count them: true read 60k to 67k at every size, recorded 5k
  to 8k. V-26, the simulator and the pack lint use the same rule. [M, C]
- `tokens.dtcg.json` is about 53k because it ships three design directions; the usable theme of one is about 7.6k. The rest is contrast reports and name maps. [M]
- **No cap on output.** The largest task writes 12 screens. The budget counts reading only. [M]
- Prefix growth is slow: the index lists modules, not screens; the glossary is capped at 700 and drops names with a `dropped` list that never reaches the pack; rules grow
  one line per rule (52 rules = 1.9k). At about 37 tokens a rule, the prefix reaches 10k at roughly 200 rules. If it did, the whole build fails with
  `PREFIX_OVER_CAP`; there is no automatic split. [M, C; the threshold is I]
- Silent cuts happen earlier, in the seed: at most 2 entities per screen (3 freight screens hit it, 5 in the 140-screen variant), 8 regions, 7 inputs on a phone form.
  Extra ones are dropped with no note. No form lost fields in these exports, because the entities are so thin. [C, M]

## 5. Can 30 to 68 workers build one coherent app?

| Needed | In the pack today |
|---|---|
| Route map | Yes, `routes.json`; read only by the foundation task. Each screen file carries the routes it links to |
| Shared types / API | OpenAPI, resources, schemas exist and are good; the 16 to 88 schema files are read by no task |
| Exclusive ownership | Yes, `owns` per screen; but only for screens and one "foundation" label |
| Names and vocabulary | Yes, glossary and stable ids |
| One design direction | **No.** Three directions are in every worker's prefix and nothing marks the chosen one. Doc 15 promises a pick at G2; the G2 request has no such field |
| Shared component inventory with owners | **No.** 18 shared blocks in the 140-screen app, all built by 2 to 4 tasks, no owner; wave W1 "shared" is always empty |
| Interface freeze (store slices, i18n namespaces, analytics names, prop types) | **No.** Only in docs 15 and 19 |
| Design record / decision log | **No.** AGENTS.md says consistency "is NOT guaranteed by the pack" and tells the engine to write its own |
| Pilots first | Yes, waves W2 then W3. But W3 waits for ALL pilots of ALL apps (each of the 48 bulk tasks of the 4-app program depends on 24 tasks) |
| Merge, journey or integration checks | **No.** Checks are tsc, lint, render-all-states, a11y-labels, token-lint. W4 and W5 are empty, W6 and W7 are one text line each |
| Behaviours, integrations, roles, navigation, copy, assets | In the pack, listed in the index, but on no task card; workers must think to open them |

71% of the navigation links in the 140-screen app cross a task boundary (204 of 286), and 9 of its 11 modules are split over 2 to 5 tasks. [M]

Cards name sample records such as `ENT-006:draft`; that label is defined nowhere else in the pack. Up to three unlabelled examples per entity sit in the schema files. [M]

## 6. Feedback loop

- `raise_decision` appears once in the code: as a sentence in AGENTS.md. No receiver, no `deviations.json`, no `decisions/`. [C]
- After G2 the run is final; `resume_run` refuses and says to start a new run. No change set, no incremental build. Compass has its own change sets for the Brief,
  and the old `packages/spec-builder` has an incremental engine the Spec agent does not use. [C]
- **The base for it is good** [M, code-only derivation on real freight]: ids do not shift. The same input gives identical bytes. One new field in one entity changes 12 of 182
  files and 2 of 65 screen files. Moving one later feature in adds 9 screens and leaves 42 of 65 byte-identical. Only task ids shift (25 of 34 kept).
- In a new live run the model texts would be written again, so real churn would be larger. Not measured. [I]

## 7. Ranked changes

Effort: S = under a day, M = 2 to 4 days, L = 1 to 2 weeks of a developer's work. [I]

| # | Change | For | Failure it prevents | Effort |
|---|---|---|---|---|
| 1 | Compass: mark floor screens and entities in the export, re-draft them, and refuse or warn at Gate 1. Spec: read `structure.source`, show a banner, enrich thin entities before writing screens | 60, 120 | A delivery-proof form with only `name` and `details`; two trip lists in one app | M |
| 2 | Pick one direction (G2 or default), mark it in the prefix, ship only its theme; move contrast reports to evidence | all | 30 workers each choose among three looks; a 60k foundation read | S |
| 3 | Count every listed read; use the profile's chars/token, budget and parallelism; add a cap on screens (output) per task | all | A 65k task reported as 6k; 13 of 30 tasks over budget unseen | S |
| 4 | Cap logic: V-28 honours recorded consent; "Everything" includes the not-core screens or is renamed; refresh the estimate; make the cap a run option; split `events.json` and `openapi.yaml` | 61+ | User picks everything, pays, then meets a blocker; or 75 screens are missing after "everything" | S to M |
| 5 | Record every waiting screen in the ledger, also for features that stay "in"; list trimmed journeys at G1.5; V-19 needs a screen of the feature's own | 60, 120 | "finance management" marked in with only People screens | S |
| 6 | Unique route paths: a validator plus a deterministic suffix | 120 | Two workers write `/staff_access` | S |
| 7 | Real W1: shared blocks, types, store slices, i18n namespaces and API client as owned tasks, frozen before W3; name behaviours, integrations and roles on the cards that need them | 60, 120 | 18 blocks built 2 to 4 times each | M to L |
| 8 | Real W4/W5: one journey task per primary journey and a merge check after each wave; per-app waves, so W3 depends only on its own app's pilots | 60, 120 | Screens pass alone, the booking journey breaks between tasks | M |
| 9 | Change path: a decision inbox, then regenerate by input hash, emit a pack diff and the affected task list | all | One wrong field means a full new run | L |
| 10 | Phase 2 on the same base, keeping Phase 1 frozen | 120 | 75 of 140 freight screens have no way to be built later except a new run | L |
| 11 | Measure effective context with the canary on real cards at 15k, 28k, 60k | all | 28k stays a guess | S, needs live budget |

## 8. What is good

Deterministic bytes; no truncation in the packager; self-contained screen files with constant size; a small, cacheable prefix; a consistent budget set; consent with reasons
at G1.5; user musts protected; no dangling links in any run; stable ids; per-file hashes; fast, light offline runs (140 screens in 81 to 92 s, under 170 MB where measured).

## 9. Limits of this audit

No live call was made, so text quality is not judged. There is no real single app above 60 screens: the 140-screen one is the freight export with its apps merged. The synthetic
120 is a doubling of the repo's own `big` preset. No code engine exists here, so consequences for a code engine are inferred.
