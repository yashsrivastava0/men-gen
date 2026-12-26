# Our input: what agent 5 receives from agent 3

Read from code and the two sample books on 2026-12-26. Nothing was run against a model. Tokens = characters / 4, measured on compact JSON (`plan.json` counts / 3, `book-limits.yaml:61`).

Short names: **SC** = `packages/spec-core/src/mde_spec_core/book/`, **SP** = `agents/spec/src/mde_spec_agent/lanes/book/`, **OWNER** = `docs/harness-study/requirements/OWNER-REQUIREMENTS.md`, **B** = `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/` (Box by Box), **A** = same folder, `run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/` (Morning Bread). `book-limits.yaml` is in `packages/spec-core/src/mde_spec_core/data/`.

## Verdict

- `records.json` is a good source. Names, data shapes, calls, routes, shared state, words and colours are typed. Code can generate them.
- Behaviour is mostly prose (when a button shows or works, which mode is on, where back goes). A model must write that.
- Split the work by bottom-bar tab plus one "getting in" group. From B this gives 5 journeys of 3 to 5 screens.
- Both samples are STAND-IN (B `README.md:5`). A has only 7 of 30 screens written (A `records.json:11-20`). B is the only whole book: 20 screens.

## 1. What agent 5 receives

**Folder** (printed from the records by code, `SC/printer.py:68`): `START.md`, `works/global/` (14 files), `works/screens/`, `works/paths/`, `looks/`, `words/<lang>.json`, `tests.md`, `build/plan.json` with `build/portions/`, `records.json`.

| Sample | Screens / written | Paths, steps | `records.json` on disk | Files |
| --- | --- | --- | --- | --- |
| A | 30 / 7 | 18, 103 | 2.45M chars (611k tok) | 103 |
| B | 20 / 20 | 14, 88 | 3.13M chars (782k tok) | 172 |

B printed, per file: screen sheet 3.8k to 16.2k tok (average 10.0k); layouts 1.9k to 7.9k (3.8k); path 1.2k to 2.7k (1.8k); `contract.yaml` alone is 278k chars (70k tok).

**IDs and links.** `SCR-006` screen; `.done` part, input or button; `.done.not_found` failure; `.m.x` moment; `.t1` test; `.layout.A`. Others: `ROL ENT OP SHD RUL FLW MSG PHN CMP PAT DEC CHK OFF NIN FLG REQ`. Records link by ID (screens, rules, roles) and also by code name: `action.operation = "markTaskDone"`, sources like `"listTasks.tasks.title"`, component names in layouts (`SC/screens.py:50,113,220`).

**Every record.** Most also carry `origin, mark, from_lines, reason, stand_in` (`SC/base.py:33`). Dropping these and empty fields saves 18% (623k to 514k tok). `*` = free prose.

| Record (line) | Fields | By | B chars | B tok | A tok |
| --- | --- | --- | --- | --- | --- |
| `meta` (`SC/book.py:42`) | name, language, languages, size, research, only, label, research_sheets, chosen_look, look_chosen_by | code | 186 | 46 | 64 |
| `lines` (`SC/base.py:57`) | id, record, kind, text*, case, to, mark, words, reason*, about | code | 245k | 61k | 78k |
| `app`, `refused`, `not_needed` | line: id, topic, text* / what, kind, also_called, quote, falls_away / what, because* | code, last one model | 48k | 12k | 13k |
| `people` (`SC/works.py:13`) | id, name, first_screen, main_places (the tabs), lines* | code | 1.6k | 0.4k | 1.2k |
| `decisions`, `open_points`, `offers` (`:23,47,59`) | question*, decision*, about / options, stand_in*, answer / title, what*, costs*, taken | model; points code | 102k | 25k | 25k |
| `names`, `name_requests` (`:87,99`) | kind, name, owner, meaning* / asked_by, needs*, answer | code / model | 75k | 19k | 21k |
| `things` (`:134-176`) | id, name, label, means*, how_many*, fields[name, type, required, many, choices, refers_to, unit, limits*, written_by*, seen_by*, formula, example], states[name, label, start, final], moves[frm, to, who*, by, others_see*, message], whose*, screens | model | 94k | 24k | 29k |
| `routes` (`:197`) | id (= screen), name, path, needs[name, type, required], works_on, who, sign_in, not_allowed*, when_missing*, back*, after_leaving*, opened_from, from_outside, main_place, main_for | model; openers code | 24k | 6k | 7k |
| `shared` (`:224`) | id, name, means*, fields[name, type, many, refers_to, choices], kept*, written_by, read_by, emptied_when*, reload_after* | model; readers code | 26k | 7k | 7k |
| `operations` (`:239-258`) | id, name, method, path, does*, sign_in, who, whose*, ins/outs[name, type, many, required, ref, of, with_error, means*], errors[code, when*, status], second_call*, all_or_nothing*, paging*, live*, reloads, screens | model; standard calls code (`SC/standard_calls.py:43`) | 149k | 37k | 54k |
| `rules` (`:288`) | id, text*, exceptions*, figures, example[formula, inputs, expected, text*], screens, operations, people | text code, examples model | 67k | 17k | 17k |
| `everywhere`, `phone`, `messages` (`:314,300`) | topic, text* / ability, asked_when*, asks_with, if_refused*, iphone*, android*, expo_part, link, screens / when*, to, channel, text, opens, with_values, switch, if_refused* | model (messages start from code) | 25k | 6k | 5k |
| `paths` (`:331-347`) | id, name, who, starts*, steps[screen, action, does*, hands_over*, worries*], branches[at, case*, way_out*, leads_to], left_half_way*, done_when* | code + model | 131k | 33k | 15k |
| `briefs` (`SC/screens.py:21`) | id, name, main, kind, family, wave, people, features, main_place, start, lines, rules, words, facts*, forms* | code; facts/forms/kind model | 107k | 27k | 35k |
| `works` (`:187`) | job*, first_question*, kind, main, modes[name, when*], **parts**[id, what*, says, sources, format*, missing*, longest*, modes, in_place_of, rules], **inputs**[label, what*, type, required, limits*, starts_as*, when_wrong*, kept*, writes], **actions**[id, label, does*, stands*, works_when[condition*, says_otherwise], operation, sends[name, comes_from], never*, second_press*, locked*, danger*, changes*, says, leads_to, other_ways[leads_to, when*, hands_over], hands_over, reloads, empties, failures[code, mode, kept*, says, next*, leads_to], no_internet*, answer_lost*, others_see*], **moments**[moment*, happens*, says, can_do*, leads_to], tests[given*, when*, then*], rules, handover*, reader_order, answered, still_open | model | 643k | 161k | 70k (7) |
| `pretend`, `recipes` (`SC/works.py:360`) | thing, set (typical, full, broken), values / thing, more*, empty* | model | 19k | 5k | 5k |
| `words` (`:375`) | key, language, text, where, draft | key code (`SC/texts.py:170`), text model | 151k | 38k | 24k |
| `character`, `ideas`, `looks` (`SC/looks.py:136`) | 3 looks: colours[role, light, dark], fonts[role, family, points, weight], corner_points, spacing_points, shapes*, depth*, icons*, pictures*, motion[what*, how_fast*], parts[component, looks*, states*], spoilers* | model | 104k | 26k | 26k |
| `patterns`, `components` (`:173,183`) | topic, name, how*, for_looks / name, job*, holds*, states*, used_on | model | 65k | 16k | 17k |
| `screen_looks` (`SC/screens.py:306`) | 2 or 3 layouts: idea*, zones[from%, to%, stays, parts[part id, component, width%, height, text_role, colour_role, content, touch*, only_when*]], moments*, large_text*; same_in_all*, touches* | model | 405k | 101k | 39k (7) |
| `page`, `flags`, `research` | second-yes page; id, code, where, text; sheet text | model / code | 11k | 3k | 2k |

**Validators.** 20 code checks (`SC/checks.py:10-30`): every package line used, every button answered, every value sourced, routes and paths walk, states, rules, names, nothing refused, no layout in the fixed half, parts placed, layouts differ, contrast, looks apart, texts, no invented facts, pretend data fits, depth, no repeats, portions fit, same bytes. One repair, then open holes become `flags` (`SP/step_connect.py:95-130`).

**Limits** (`book-limits.yaml`): `screens_max 60` (17), `main_places_max 5` (19), layouts 3 main / 2 ordinary (31-32), `portion_tokens_max 28000` (60).

## 2. The three context levels (B)

**Global, same bytes for every worker.** Generate it as short signatures, not as records.

| Part (from) | chars | B tok | A tok |
| --- | --- | --- | --- |
| App lines, people, refused things | 5.0k | 1,258 | 1,655 |
| `everywhere` (8 topics) | 9.1k | 2,269 | 1,982 |
| Route table + screen index | 1.6k | 402 | 688 |
| Call signatures: name, ins, outs, error codes (full records: 30k tok) | 11.4k | 2,857 | 5,302 |
| Thing types + shared-state shape | 3.6k | 911 | 1,195 |
| Component catalog: name, job, states | 10.3k | 2,564 | 2,700 |
| 8 chosen patterns | 10.6k | 2,637 | 3,081 |
| Chosen look: idea, shapes, motion, spoilers, per component | 15.2k | 3,800 | 3,709 |
| Character: in short, must, must not | 1.2k | 309 | 350 |
| Foundation API names (`START.md`, from `SC/print_start.py:88`) | 3.0k | 752 | 752 |
| **Total** | **71k** | **17.8k** | **21.4k** |

**Journey:** its path sheets (those with most steps inside), its full routes, behaviour of its calls (does, whose, second call, paging, live, error meanings), its shared states in full, the text of its rules once.

**Screen:** `works` without `tests, answered, written, still_open, reader_order`; the recommended layout with `same_in_all` and touches; the word keys for its texts. B: 2.6k to 10.3k tok, median 7.0k (one layout 1.1k to 4.2k of it; all layouts 1.9k to 11.0k). Word keys add 0.2k to 1.3k. Tests add 0.7k to 1.7k (leave them to the checker). A's 7 sheets, with rules and route: 5.1k to 15.4k, median 6.8k.

**Leave out:** `lines` (61k), `decisions` (17k), `words` as a file (38k), `ideas`, other looks, `from_lines` and reasons.

| Journey (section 5) | Journey ctx | Its screens | Global + journey + largest screen | All its screens kept |
| --- | --- | --- | --- | --- |
| Getting in, 001-005 | 19.3k | 28.9k | 44.1k | 66.0k |
| Tasks, 006-009 | 18.8k | 32.6k | 46.9k | 69.1k |
| Boxes, 010-012 | 8.8k | 24.9k | 35.3k | 51.5k |
| Children, 013-015 | 7.8k | 19.3k | 33.0k | 44.8k |
| Our move and Me, 016-020 | 15.2k | 29.1k | 41.5k | 62.1k |

About 293k tok of reading for all five. The book's own plan is 52 workers and 1.17M tok at its own / 3 count (about 0.88M at / 4), and cuts 19 of 20 screens in two (B `build/plan.json`). Ignore that plan.

## 3. What plain code can generate, and what it cannot

| Code can generate | From | Too loose for code |
| --- | --- | --- |
| TypeScript types | `things`, typed fields, choices, states | 6 (B) and 22 (A) `choice` values in calls point to no field, so have no value list; `listTasks.group` lists them only in prose (B `records.json:31174`) |
| API client | method, path, ins, outs, error codes. Every path parameter is among the ins (both books) | what the call does: `does`, `second_call`, `paging`, `live`, computed values such as `days_to_moving_day` |
| Route files, sign-in guard, tabs | `routes`, `people.main_places` | `back`, `when_missing`, `not_allowed` are sentences (B `records.json:26964`) |
| Shared store | names and fields | when to keep, empty, reload |
| Words file and `say()` keys | `words` (880 in B) | `parts`/`actions` hold no key; match by `where` + `draft` |
| Theme: 17 colour roles light and dark, fonts, corner, edge | `looks[chosen]` (`SC/print_looks.py:211`) | shapes, depth, motion, component looks |
| Demo records | `pretend` (B 42 rows, A 46; all fit the fields) | no call responses; at most 6 rows per thing; recipes are prose |
| Rule unit tests | `example.formula` via `SC/calculator.py:237` | only 24 of 99 (B), 9 of 105 (A) have a formula |
| Permissions and packages | `phone.expo_part`, `asks_with` | versions |
| Component names, empty stubs | `components` | the components themselves |
| - | `tests` (392 in B), `modes.when`, `works_when`, `stands`, moments | all prose; no machine condition |

## 4. Missing, ambiguous, contradictory

1. **The book tells the builder to write into the book.** `START.md` asks for `build/chosen.json` (`SC/print_start.py:39`); the owner says nobody writes `/spec` (OWNER:44).
2. **Foundation API** (`server.<call>`, `useShared`, `say`, `loadAgain`, `openedFrom`, ...) is promised to every screen only in printed text, not in `records.json` (`SC/print_start.py:88`). The harness must implement exactly these.
3. **A failure that jumps to another screen cannot pass a value:** `Failure` has `leads_to`, no `hands_over` (`SC/screens.py:93`). A `SCR-001.cancel_yes.ordering_closed` goes to SCR-007, which needs `order_id` (A `records.json:60740`); 6 such cases in A.
4. **Text placeholders are not tied to data.** A `SCR-001.morning` says "Bread for {day}", sources `listBreads.morning` (A `records.json:59380`). No source has the placeholder's name for 76 of 141 (A), 10 of 133 (B).
5. **Layouts do not place everything.** In B's 42 layouts, 194 of 813 times a part, input or button is in no zone; check 10 accepts prose instead (`SC/checks_screens.py:202`). A screen cannot be built from zones alone.
6. **Demo data is too thin.** The rule says 24 usual tasks (B `records.json:7669`), `pretend` has 5 `ReadyTask` rows. Dates are fixed (2026-2029). A's picture is `https://example.com/pictures/rye-loaf.jpg` (A `records.json:71579`). No picture search list per screen.
7. **Motion:** owner wants 4 styles (OWNER:97); a look has 3 entries (B), 2 or 3 (A).
8. **No app icon, splash, country, currency or time zone field** (`SC/book.py:42`; owner wants them, OWNER:105). Money apps carry currency only as a data field (A `Order.currency`); the country is open (A open points).
9. **Open holes ship in the book:** B `FLG-001` to `FLG-005` are failures with no words (`records.json:101056`).
10. **Partial books look complete:** A has 30 routes and 18 paths but 7 sheets. Agent 5 must refuse `meta.only != []`.
11. **No promised format.** `schema: "spec.book.v1"` (`SC/book.py:38`) and strict models exist, but no published JSON schema (OWNER:318).
12. **Verify never sees a book** (next section). `look_chosen_by` is "recommended": no user picked (both `meta`).

## Verify and the build test

- **Verify reads only the old pack** (graph + pack; no mention of the book in `agents/verify/src`; book runs say `checked_by: ["self_check"]`, B `../run.json:6-8`).
- It does: code findings and structure checks (`agents/verify/src/mde_verify_agent/checks.py:106,293`), then 3 model calls (structure critic, one "canary" reader per task card, final critic; `agents/verify/README.md`). It reports `Defect{cls A/B/C, node, field, change, reason, severity}`, patches and canary questions in `evidence/verify.json` (`packages/spec-core/src/mde_spec_core/verify_port.py:95-162`, `agents/verify/src/mde_verify_agent/evidence.py:21`). It never edits.
- **Build test (old pack, not the book):** the booking could not be finished: slot stored under two names, role not passed, one address spelled two ways (`docs/status/context-audit-2026-12-22/build-test-2026-12-24.md:51-57`). "What the global sheet names, parallel builders agree on" (`:63`). So global context must name hand-overs, helpers and keys before any parallel work.

## 5. Splitting into journeys from the data as it is

Paths cannot be used directly: they overlap (B `SCR-006` is on 7 of 14). Use code only:

1. Tabs = all `people[].main_places` (B: 006, 010, 013, 016).
2. Entry = screens with `routes.sign_in = not_needed`.
3. Walk `routes[].opened_from` (filled by code, `SP/connecting.py:74`) from entry and all tabs at once; each screen joins the source that reaches it first, entry winning ties.
4. Merge a group under 3 into the one it links to most; cut a group over 7 along its paths.
5. Inside a group build the tab screen first, then by distance.

- **B:** 001-005, 006-009, 010-012, 013-015, 016-020. Five workers, no merging needed.
- **A** (links partly guessed, 23 sheets missing): sizes 7, 2, 1, 4, 4, 3, 3, 6. Needs step 4.
- **Example screens** (owner: 2 or 3 first): the main role's `first_screen` (006), its detail (007), one form (008). `briefs.wave == 0` marks agent 3's own anchors, not a good pick for looks.

## 6. Checks plain code can derive

| Check | Records |
| --- | --- |
| Every part, input, button has a `testID` equal to its ID (B: 260 parts, 25 inputs, 88 buttons) | `works` |
| Every route file exists with its path and parameters; every screen has an opener | `routes`, `people`, `messages.opens` |
| Every `leads_to` (button, other way, failure, moment) is a real route, and the code navigates only there | `works.actions`, `moments` |
| Required parameters are handed over (B 13/13 fine, A 6 of 11 not) | `hands_over`, `routes.needs` |
| A button calls its operation, sends every required input, and handles each error code (the shared `signed_out` aside) | `actions.sends`, `operations` |
| After success: `loadAgain` for `reloads`, empty for `empties` | `actions` |
| Every screen reads its declared sources | `parts.sources` |
| No literal text; every key exists; placeholders match | `words`, `says` |
| Only theme values and catalog components; contrast | `looks`, `components` |
| Demo rows fit types (`SC/pretend.py:49`); formula examples pass | `pretend`, `rules` |
| Permissions and packages present | `phone` |
| Tap-through script from path steps (51 of 88 steps in B name a button; the rest is typing or reading) | `paths` |

**Code cannot check:** that a mode or moment shows at the right time, `second_press`, `locked`, where back goes, or looks. Those need fixtures written by a model, a walk through the app, and a reviewer.
