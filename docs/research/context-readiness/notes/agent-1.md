# Agent 1 (Compass): reading notes

Contents

1. What goes in and what comes out
2. Model calls
3. Limits
4. What Compass learns and then drops
5. How to run it offline
6. Bugs
7. Prompts likely to fail on a small model
8. Findings (block 10)

Scope and method: `agents/compass/src/mde_compass` (code), `packages/compass-intake` and `agents/research/.../intake/package.py` (the two readers of the export), `docs/prompts/compass-calls.md`, the two sample exports under `docs/compass/outputs/`. Code wins over docs. Doc pages `AGENT-1-*.md` describe a proposal (their own status line says so); where they differ from code, the code is used.

Labels: SEEN = I opened it. INFERRED = worked out from SEEN facts. GUESS = a guess. DID NOT RUN = not run.

---

## 1. What goes in and what comes out

### 1.1 In

| Input | Where it enters | Limit (path:line) | Proof |
| --- | --- | --- | --- |
| The person's messages and card answers | the turn loop, `engine/service.py` | 8 questions in total for the whole talk (`package_cap`, `config.py:193`); 7 for the one-line budget (`config.py:194`) | SEEN |
| Uploads: PDF, DOCX, XLSX, PPTX, CSV, TXT, MD, EML | `intake/` | 15 MB per file, 10 files, 60 MB per session, 300 pages, 5 URLs (`config.py:251-255`) | SEEN |
| Chosen features and groups (by name) | package starts from them (`engine/package_base.py`, outline input `package_wire.py:202-210`) | at most 5 added features by the model (`package_plan.py:54`) | SEEN |
| Refusals and "later" items | `left_out` in the outline input | not limited | SEEN |
| The look answers | `look` in the outline input | 4 looks, 4 palettes, 2 or 3 layouts from `cmp.propose_look` (`docs/prompts/compass-calls.md:87`) | SEEN doc, not code-checked |
| The ten areas | `catalog/package_areas.yaml` | fixed list | SEEN file exists; count of entries not re-checked |
| Slots and frames (what to ask) | `catalog/slots.yaml`, `catalog/frames/*.yaml` | 44 slots carry a level: 12 must, 24 should, 7 may, 1 generated; 17 frame files | SEEN (grep of `level:`, `ls frames`) |
| Model: the person's words | every `said` line keeps `words` (U numbers) | a `said` line without a U number is rejected | SEEN `domain/package.py:24-28` (docstring), `engine/package_marks.py` |

### 1.2 Out

| Output | Where | Who reads it | Proof |
| --- | --- | --- | --- |
| `brief.json` (Brief, schema v1, hashed) | `domain/brief.py` | the export; the old sections are written from the package | SEEN `domain/package.py:1-10` |
| `brief.package` (the complete package) | `domain/package.py:437-486` | Spec reads it through `mde_compass_intake.book_package` (`packages/compass-intake/src/mde_compass_intake/book_package.py:244-273`); Research reads a small part through `agents/research/src/mde_research_agent/intake/package.py:1-12` | SEEN |
| Consumer views `research`, `blueprint`, `design`, `verify` | `views/consumers.py:248-383`, built by `build_handoff` (`:376`) | the hand-off port only; the product wires `LoggingHandoff` (`compose.py:121`, `engine/handoff.py:28`) | SEEN. None of the four views contains the package (grep for `package` in `views/consumers.py`: no hit) |
| Export file `compass-full-output` (format_version 2) | `GET /v1/compass/sessions/{id}/export` (`api/routes.py:304-312`), built in `engine/service.py:3152-3216` | Spec and Research in practice | SEEN |
| Package as printed document | `GET .../package/document`, `views/package_doc.py` | the person, and any reader | SEEN |
| Approval page | `PackageView` (`views/package_models.py:57-93`) | the person (Gate 1 and Gate 2) | SEEN |

### 1.3 The complete package: the 14 parts, field by field

Package JSON keys are the field names of `Package` (`domain/package.py:437-486`). The 14 parts are named in the package docstring (`domain/package.py:1-10`) and in the record list `RECORD_LISTS` (`domain/package.py:493`). Line numbers in this note were checked with grep on the class and constant names; a few may be off by one or two lines.

| # | Part | Package key (type) | Record kind | Main fields (path:line) |
| --- | --- | --- | --- | --- |
| 1 | The app in one page | `app` (AppPart) | none | name, sentence, problem, goal, place, languages, money, devices, apps (`:67-76`) |
| 2 | The niche | `niche` (NichePart) | none | who, situation, gap, consequences (each with `points`) (`:79-87`) |
| 3 | The people | `people` (PersonRecord) | W | who, wants, signs_in, first_screen, may_see, may_change, never_sees (`:90-101`) |
| 4 | All features | `groups` (FeatureGroupRecord), `areas` (AreaAnswer), `features` (FeatureCard) | G, F | feature card: sentence, why, starts, does, follows, other_side, what_if, not_part, done_when, people, screens, rules, remembers, needs, leads_to, not_applicable (`:104-161`) |
| 5 | Not included | `not_included` (NotIncluded) | N | kind refused / later / not_picked / not_possible; instead; falls_away; also_called (`:164-173`) |
| 6 | Main paths | `paths` (PathRecord) | P | people, screens, steps, what_if, done_when (`:176-189`) |
| 7 | Rules and figures | `rules` (RuleRecord) | R | applies_to, figures, features, screens (`:192-205`) |
| 8 | Messages | `messages` (MessageRecord) | M | when, to whom, text, opens, switch (`:208-217`) |
| 9 | What the app remembers | `things` (ThingRecord) | T | details, how_many, states (`:219-233`) |
| 10 | Outside and offline | `services` (ServiceRecord, V), `offline` (Line list) | V | name, used_for, features, in_preview (`:236-245`) |
| 11 | The look | `look` (LookPart), with `palette` (8 roles, `:258-270`), `style_look` (`:272-283`), `sketch` (`:292-299`) | none | style, colours, main_screen, liked_app, first_sight, letters, tone, pictures, avoid (`:321-338`) |
| 12 | Screens | `screens` (ScreenSheet) | S | people, purpose, comes_from, features, rules, shows, does (with `to`), special (`:346-361`) |
| 13 | Guesses, open points, look-ups | `assumed` (A), `please_check` (C), `open_points` (O), `look_ups` (L) | A, C, O, L | `:363-404` |
| 14 | The user's own words | `words` (UserWords, U) | U | id, asked, text, origin, source (`:406-416`) |

Not one of the 14 parts, but in the package and used:

| Key | What | Proof |
| --- | --- | --- |
| `pretend_world` (Line) | what the preview is filled with (one believable sample world) | `domain/package.py:457`; present in both samples (SEEN) |
| `reading` (ReadingResult) | what the second reading found and what was left | `:428-434`, `:468` (after `:466`) |
| `size`, `size_from`, `written`, `format_version`, `language`, `last` | size band, who set it, written flag, format, language, highest numbers used | `:440-450`, `:468-470` |

Feature card detail: a card holds the 15 named lines of `FEATURE_LINES` (`domain/package.py:121`). Every line has `mark` (said, usual, guess, open), `words`, `reason`. The sample export has 20 features and 26 screens with these keys (SEEN in `docs/compass/outputs/stand-in-package-medium-trek-partners.json`).

Screen sheet detail: name, group, main_place, people, purpose, comes_from, features, rules, shows (list of lines), does (list of actions: text, follows, to), special (empty, limit, not allowed, gone) (`domain/package.py:346-361`). A screen has no `things`, `messages`, `services`, `picture` or state list of its own (SEEN, `:346-361`). The link from a screen to data goes through its features (`remembers`) and rules.

Look detail: palette = 8 named roles, each one `#RRGGBB` (`domain/package.py:258-270`). `StyleLook` = round (0 to 2), density (calm, balanced, full), letters (a style class: plain, friendly, classic, strong, not a font name), dark (bool) (`:272-283`). Motion, transitions, icons, effects, status colours (success, warning, error), type face name, spacing and empty or loading looks are not in the look (SEEN, `:258-338`). See G-1004.

### 1.4 What the readers take

Spec (`packages/compass-intake/src/mde_compass_intake/book_package.py:244-273`) reads: app lines, niche lines, follows, people, features, screens, paths, rules, messages, things, services (names and full sheets), offline, not_included, look, open_points, look_ups, user_words, groups, name, language, size band. It does not read: `pretend_world`, `please_check`, `assumed` (only the marks on lines), `reading`, `areas` (SEEN by grep). A short-numbers shape (`S01`, `F01`) is turned into the long shape by `book_package_short.py:214` (`as_long`) before reading; both samples use the short shape (SEEN: screen ids `S01`, feature ids `F01`).

Research (`agents/research/src/mde_research_agent/intake/package.py:1-12`) reads only: refused items, look-ups with their helps, guesses, and the size.

---

## 2. Model calls

Compass has 30 call specs `cmp.*` (SEEN: 30 lines `_p("cmp.` in `config.py:44-80`). Each call folder has `schema.py`, `system.jinja`, `user.jinja`, `fallback.py`, `mock.py`, `validate.py`, `spec.py`, `adapter.py`, `examples/`. Route names: `fast`, `standard`, `deep` (engines name routes, not models; hard rule 14).

### 2.1 The package calls (the path that matters for 20, 60 and 120 screens)

Products run with `package_enabled=True` (`config.py:322-330`, `PRODUCT_INTERVIEW_POLICY`). The package is written after the talk (`engine/package_write.py:133-196`). Order: one outline call; then one slice call per group (at most 6 features and 9 screens per group, `engine/package_plan.py:55-56`); then shared calls (split from 10 features, `package_plan.py:57`); then one read call per printed part (`engine/package_repair.py:114-135`, each part at most 18,000 chars, `package_wire.py:22`); then repair calls (at most 14, 10 records each, `package_repair.py:35-36`).

| Call | Purpose | Prompt | Sees | Returns | Schema (wire) | Route, cap, timeout (`config.py`) |
| --- | --- | --- | --- | --- | --- | --- |
| `cmp.package_outline` | the skeleton: app, niche, people, areas, groups, screens, rules, messages, things, paths, left-out notes, each with number and name | `calls/package_outline/system.jinja` (1,272 words), `user.jinja` | chosen features, left out, look, known, words, keep | `OutlineOutput` (`engine/package_wire.py:296-308`) | `calls/package_outline/schema.py` re-exports `engine/package_wire.py` | deep, 12,000, 120 s (`config.py:74`) |
| `cmp.package_slice` | feature cards and screen sheets of one group | `calls/package_slice/system.jinja` (1,063 words) | todo (features and screens), app, plan (every number with its name), left out, known, words | `SliceOutput` (`package_wire.py:334-338`) | `calls/package_slice/schema.py` | standard, 12,000, 120 s |
| `cmp.package_shared` | paths, messages, life of things, services, offline, pretend world, look in words, open points, look-ups | `calls/package_shared/system.jinja` | as slice | shared output | `calls/package_shared/schema.py` | standard, 12,000, 120 s |
| `cmp.package_read` | second reading: finds what a builder would stumble on, in the printed package only | `calls/package_read/system.jinja` (567 words) | document (one part), index (every number with name), left out, words | `ReadOutput` with `FoundKind` (`package_wire.py:414-416`) | `calls/package_read/schema.py` | deep, 6,000, 120 s, critic lane |
| `cmp.package_repair` | one repair of the findings | `calls/package_repair/system.jinja` | findings, change (records it may write), around, plan, left out, words | `RepairOutput` | `calls/package_repair/schema.py` | standard, 12,000, 120 s |
| `cmp.package_change` | after a person's change: records that speak of it, cards for features that come in | `calls/package_change/system.jinja` | asked, write, change, around, plan, left out, words | `ChangeOutput` (`package_wire.py:480`) | `calls/package_change/schema.py` | standard, 8,000, 90 s |
| `cmp.package_text` | a typed sentence becomes at most 6 touches, or an answer | `calls/package_text/system.jinja` | text, about, near, lines, plan, left out, assumed, checks, open points, look | touches | `calls/package_text/schema.py` | standard, 3,000, 45 s |
| `cmp.propose_features` | lines of the feature card, in groups over the ten areas | `calls/propose_features/system.jinja` | idea, facts, own words, own features, refused | feature lines | `calls/propose_features/schema.py` | standard, 5,000, 55 s (`config.py`) |
| `cmp.propose_look` | main screen with believable content, 4 styles, 4 palettes, 2 or 3 layouts | `calls/propose_look/system.jinja` (file not opened in this pass) | project, features, main screen idea, said, shown | look options | `calls/propose_look/schema.py` | standard, 5,000, 55 s |

Notes on the package calls (SEEN unless marked):
* The outline prompt sets the order of writing (app, niche, people, areas, adds, groups, screens, rules, messages, things, paths, left-out) and the numbering rules (`calls/package_outline/system.jinja`, lines 1-45 of the file).
* Every call's untrusted fields go through the gateway renderer, which caps each list item and each string at 20,000 characters (`packages/llm-gateway/src/mde_llm_gateway/render.py:153-162`, `gateway.py:132`). The total prompt has no cap of its own (SEEN `render.py`). A long list is not cut as a whole.
* A call that runs out of output tokens is retried once with a larger cap (`packages/llm-gateway/src/mde_llm_gateway/gateway.py:100-135`).
* A failed or refused call is replaced by a deterministic floor (for example `engine/package_floor.floor_outline`, `package_repair.py`), and the name goes into `WriteResult.fallbacks` (`engine/package_write.py:88`). Whether the approval page shows a fallback was not checked (GUESS: it shows only in the export).

### 2.2 The interview calls (the talk before the package)

Product path (planner engine, `config.py:117`): `cmp.understand_turn` (low, 3,500, standard, 60 s), `cmp.plan_questions` (low, 5,000, standard, 90 s), `cmp.audit_questions` (low, 2,000, critic, 60 s), `cmp.decide_answers` (low, 2,000, 30 s), `cmp.rephrase_question` (medium, 1,500, 45 s), `cmp.update_summary` (medium, 2,500, 60 s), `cmp.answer` (medium, 1,500, 45 s), `cmp.scan_ambiguity` (medium, 2,500, critic, 60 s), `cmp.seed_research` (low, 4,500, 60 s), `cmp.probe_handoff` (low, 2,500, canary lane, fast route, 30 s), `cmp.compile_brief` (low, 12,000, 120 s), `cmp.compile_text` (high, 3,500, deep, 90 s), `cmp.situate` (high, 6,000, deep, 90 s), `cmp.interpret_change` (high, 3,500, deep, 90 s), `cmp.make_variants` (high, 2,500, deep, 60 s), `cmp.read_chunk` (medium, 8,000, standard, 90 s), `cmp.merge_claims` (high, 6,000, deep, 120 s). Source for each row: `config.py:44-80`. Purposes: `docs/prompts/compass-calls.md:22-51`. Prompt and schema files: `calls/<name>/system.jinja` and `schema.py` in the same folder.

Dormant in the product path (SEEN):
* `cmp.write_card` is for the legacy engine (`docs/prompts/compass-calls.md:23`; the product default is planner, `config.py:117`).
* `cmp.draft_outline`, `cmp.draft_module`, `cmp.review_structure` run only when `structure_enabled and not package_enabled` (`engine/structure_controller.py:59`). The product sets both flags on (`config.py:328-329`), so these three calls do not run in the product. See C-1001.

### 2.3 Offline check of model calls

The offline runs use the mock handler through the real gateway pipeline; no network, cost 0 (`agents/compass/README.md`, "Mock and live" table; SEEN).

---

## 3. Limits

Numbers come from code unless marked doc.

### 3.1 Questions and the talk

| Limit | Value | Proof |
| --- | --- | --- |
| Questions in the whole talk (package product) | 8 hard cap; 7 target for one-line budget | `config.py:193-194` |
| Question batches | 2 batches of 3 or 4 questions; then at most one last question | `config.py:196-199` (`package_batch`, `package_batches`) |
| Words in one question | 36 | `config.py:200` (`package_question_words`) |
| Ready answers per question | 3 to 5 | `config.py:204` |
| Words in one option (legacy limit) | 8 | `config.py:102` |
| Open share thresholds | 0.7 (one line) and 0.3 (half page) | `config.py:206-208` region |
| Working context per interview call | 4,500 tokens (about 18,000 characters at 4 characters per token) | `config.py:232-246` |

### 3.2 Package size and calls

| Limit | Value | Proof |
| --- | --- | --- |
| Size band from screen count | small up to 20 screens; medium up to 60; large above 60 | `engine/package_write.py:75-76` and `:203-206` (SEEN) |
| Size band in the catalog file | small 8 to 15 screens; medium 20 to 30; large 40 to 60 (open upper) | `catalog/size_bands.yaml` (SEEN) |
| Features per group call | 6 (a bigger group is split) | `engine/package_plan.py:55` |
| Screens per group call | 9 | `engine/package_plan.py:56` |
| Features per shared call | split into two side by side from 10 | `engine/package_plan.py:57` |
| Added features (not chosen by the person) | 5 at most | `engine/package_plan.py:54` |
| Please-check cards | 5 at most | `engine/package_checks.py:30` |
| Assumed (guesses) the person reads | 15 at most | `engine/package_write.py:77` |
| Look-ups | 8 at most | `engine/package_write.py:78` |
| Repair calls | 14 at most, 10 records each | `engine/package_repair.py:35-36` |
| Change call records | 10 at most | `engine/package_change.py:88` |
| Text of a reply | 500 letters | `engine/package_change.py:83` |
| Touches from one typed text | 6 | `engine/package_text_change.py:47` |
| Input field cap (gateway, per list item or string) | 20,000 characters; the package wire keeps each part at most 18,000 | `package_wire.py:21-22`, `gateway.py:132` |
| Document text read into the package | 120,000 characters | `engine/package_words.py:22` |
| Output tokens per package call | 12,000 (outline is deep) | `config.py:45-80` |

### 3.3 Intake

| Limit | Value | Proof |
| --- | --- | --- |
| File size | 15 MB | `config.py:251` |
| Files | 10 per session; 60 MB per session | `config.py:252-253` |
| Pages | 300 | `config.py:254` |
| URLs | 5, each 2 MB, 3 redirects | `config.py:255-259` |
| Chunk size | 3,000 to 4,000 tokens | `config.py:260` |

### 3.4 Money (Compass own cap)

| Limit | Value | Proof |
| --- | --- | --- |
| Compass cap | 3.00 USD, clamped to at most 3.00 | `config.py:282-283`, `load_budget_policy` `:306-319` |
| Stop point | 95% of cap = 2.85 USD | `config.py:285`, `:295` |
| Per session | 0.50 USD | `config.py:286` |

### 3.5 Size of the output (measured on the two samples; INFERRED for 20, 60 and 120)

| Sample | Screens | Features | Package JSON characters | Whole export characters |
| --- | --- | --- | --- | --- |
| medium trek (`stand-in-package-medium-trek-partners.json`) | 26 | 20 | 194,512 | 794,713 |
| small laundry (`stand-in-package-small-laundry-room.json`) | 12 | 16 | 136,895 | not measured |

Average characters per record in the medium sample: feature about 2,800, screen about 2,200, rule about 530, path about 1,500 (SEEN, computed with Python). Old Brief sections are 280,000 characters of the 795,000 (35%), the package 195,000 (24%), the consumer views 144,000 (18%) (SEEN, computed). INFERRED for 120 screens and about 100 features: package roughly 0.6 to 0.8 million characters; export a few million characters. This is file size, not tokens: Spec and Research read the file in code, and no model reads the whole export (SEEN in the readers).

### 3.6 Time

| Item | Value | Proof |
| --- | --- | --- |
| Timeout per package call | 120 s | `config.py:45-80` |
| Live talk total | SSE stream at most 900 s | `config.py:345` (`sse_max_seconds`) |
| Parallel calls | slices and shared calls are launched together with `asyncio.gather` | `engine/package_write.py:147-154` (SEEN); the gateway concurrency defaults are not printed here (`gateway.py:126-127`, `None` means defaults) |

---

## 4. What Compass learns and then drops

What the next agent never receives:

| Learned | Where it goes | Does the next agent get it? | Proof |
| --- | --- | --- | --- |
| The **pretend world** (one believable sample: names, prices, dates) | `brief.package.pretend_world` | No. Spec's reader has no field for it (`book_package.py:244-273`); the only `preview` it reads is on services (`:552`) | SEEN; see G-1002 |
| **Please-check cards** with proposals (C records) | `brief.package.please_check` | No. Spec's reader does not read `please_check` (SEEN by grep) | SEEN |
| **Assumed list** (A records) | `brief.package.assumed` | Only as the `guess` mark on each line and its reason; the list itself is not read by Spec | SEEN |
| **Second reading** findings (`reading`) | `brief.package.reading` | No, not by Spec or Research | SEEN |
| **Ten areas** answers (`areas`) | `brief.package.areas` | Only the group's area name (`book_package.py:546`); the answer and reason are not read | SEEN |
| **Size from features or the person** (`size_from`) | `brief.package.size_from` | Not read by Spec (only the band) | SEEN |
| **Consumer views** (research, blueprint, design, verify) | `consumer_views` in the export and the hand-off port | The hand-off port is a logging stub; none of the four views holds the package | SEEN |
| **The person's words** (U records) | `brief.package.words` | Yes. Spec reads them as `user_words`; the short-to-long mapping keeps the text word for word (`book_package_short.py:345-349`) | SEEN |
| **Refusals and later items** (N records) | `brief.package.not_included` | Yes, Spec reads `not_included` (`book_package.py:485`); Research reads refusals (`intake/package.py:1-12`) | SEEN |
| **Interview answers, summary, facts, sources** | `export.interview`, `export.sources` | Not in the package; Spec reads only what is in `brief` | SEEN in `engine/service.py:3190-3216` |
| **Old Brief sections** (scope, screens, flows, entities, assumptions) | `brief.scope`, `brief.screens`, ... (outside `package`) | Duplicated from the package, and the export carries both (see C-1002) | SEEN (`package.py:1-10` docstring; sample keys) |

Good: nothing the person said is rewritten. `said` lines keep their words, and `edited` records are kept by later calls (`domain/package.py:1-10`, docstring; SEEN).

---

## 5. How to run it offline

Commands (SEEN in `justfile:62-63` and `agents/compass/README.md`):

```bash
cd /home/user/men-gen
env -u LLM_MODE uv run pytest agents/compass -q -m "not integration and not e2e and not live"   # the run done for this note
just compass-test                                                                              # the same, through just
uv run python -m mde_compass --port 8110 --memory                                              # the test UI, no database
```

Result of the run for this note (DID RUN; 363 seconds):

| Passed | Skipped | Deselected | Expected failures (xfail) | Exit |
| --- | --- | --- | --- | --- |
| 4,059 | 3 | 79 | 7 | 0 |

The 7 xfails are known gaps with ids in their reasons: BUG-18, GAP-1, BUG-21, BUG-23, GAP-2, GAP-3, GAP-7 (SEEN in the run output, `/tmp/claude-0/s/215596029020/scratchpad/compass-pytest.txt`). Note: the run included the scenarios (46 `SB-*`) and personas.

To run the package path offline, `COMPASS_PACKAGE` defaults to the product setting; `COMPASS_PACKAGE=off` turns it off (`compose.py:52-54`; SEEN). The mock calls use the deterministic floor, so a mock run tests the code path, not model quality.

Live: DID NOT RUN, by rule. The live smoke is `LLM_MODE=live uv run pytest agents/compass/tests/live -m live -q -s` (`agents/compass/README.md`). Do not run it for this review.

---

## 6. Bugs

Worst first. Each has a proof and how to reproduce.

### B-1001 · Two size scales disagree, and the catalog file leaves gaps

Proof (SEEN): `engine/package_write.py:75-76, 203-206`: small up to 20 screens, medium up to 60, large above. `catalog/size_bands.yaml`: small 8 to 15, medium 20 to 30, large 40 to 60 with open upper. The YAML has no band for 16 to 19 screens or 31 to 39 screens.

Reproduce: read `size_of` with 18 screens (returns small) and the YAML band table (no band fits 18). A 35-screen app is medium in the package but has no band in the YAML.

Harm: the structure path (dormant in the product, C-1001) and the research guidance read the YAML. A reader that uses the YAML band sees no size for 16 to 19 or 31 to 39 screens. Priority: low now (structure is off), high if the structure path returns.

Suggested fix: one table of bands in data, read by both `size_of` and the YAML loaders; no gaps.

### B-1002 · All slice and shared calls start at once, and a failed one is replaced silently

Proof (SEEN): `engine/package_write.py:147-154` launches every slice and every shared call with `asyncio.gather`. The number of slices grows with the screens: about 120 screens at 9 per group is 14 or more slice calls, before shared calls (`package_plan.py:55-57`). A failed call is replaced by the floor and its name goes to `fallbacks` (`package_write.py:88`).

Reproduce (INFERRED, not run live): mock run with a 120-screen plan and a gateway that rate-limits; watch `WriteResult.fallbacks`. The gateway's concurrency defaults were not read in this pass (`packages/llm-gateway/src/mde_llm_gateway/gateway.py:126-127`).

Harm: the package for a large app comes out thin in some groups, with floor text instead of cards, and nothing in the approval view says so (the UI was not checked).

Suggested fix: a semaphore around the calls (a route-level cap), and a `fallbacks` count written into `reading` so the approval page can show "n groups written by the floor".

### B-1003 · The outline call may cut the screen list at 120 screens

Proof (INFERRED): one outline call writes every screen, rule, message, thing and path, with a 12,000 output-token cap that includes reasoning (`config.py` profile for `cmp.package_outline`; `gateway.py:100-135` retries once with a larger cap on a cut answer). For 120 screens, the outline JSON is likely near the cap.

Reproduce: mock is too small to show it; needs a live run or a fake answer with 120 screens. Not run.

Harm: when the retry also cuts, the outline falls to the floor (`engine/package_floor.floor_outline`), which writes a generic skeleton. A 120-screen app would then have floor screens. This is the first thing to check in the morning test (09-morning-test).

Suggested fix: ask for screens and paths in a separate outline call when the plan has more than 60 screens (see P-1001).

---

## 7. Prompts likely to fail on a small model

| Prompt file | Why it is at risk | Guess of failure | Proof |
| --- | --- | --- | --- |
| `calls/package_outline/system.jinja` (1,272 words) | 14 writing steps, cross-number rules ("every number you point to exists"), a 12,000-token output with reasoning, and 120 screens to name in one answer. A small model drops screens or writes numbers that do not exist | high for 60 and 120 screens; medium for 20 | SEEN prompt; GUESS on the rate |
| `calls/package_slice/system.jinja` (1,063 words) | 16 lines per feature, 6 features and 9 screens in one answer. A small model writes fewer lines and uses "not_applicable" where it should ask (a silent gap) | medium | SEEN size; GUESS on behaviour; the file was read only for size |
| `calls/package_read/system.jinja` (567 words, critic lane) | it must say what is wrong, and only that. A small model flags nothing or flags everything | medium; the code checks still run and `reading.by_model` shows whether a model read it | SEEN size; GUESS |
| `calls/propose_look/system.jinja` | four styles, four palettes of eight named colours, and layouts in one answer. Contrast is checked by code (`engine/look_contrast.py`), so a weak palette is caught but costs a repair | medium | file not read; GUESS from the schema in `domain/package.py:258-310` |
| `calls/package_repair/system.jinja` | one repair for many findings; at most 10 records per call and 14 calls, so findings beyond that are left | medium for big packages | SEEN limits `package_repair.py:35-36` |

---

## 8. Findings (block 10)

Levels: MUST, WORTH IT, IDEA. Kinds: FIXED, SUGGESTION, AGENT 5 DECIDES. Proof: SEEN, INFERRED, GUESS.

Count in this note (17 findings): MUST 3 (G-1002, G-1004, P-1003); WORTH IT 11 (G-1001, G-1003, G-1005, B-1001 to B-1003, P-1001, P-1002, C-1001 to C-1003); IDEA 3 (I-1001 to I-1003). Bugs are described in section 6 and indexed in the summary table.

Downgraded or deleted by my own test ("would a real team need this, or is it overdoing it?"): nothing downgraded in this pass. G-1005 is kept as MUST: a team building 60 screens needs one motion and icon rule, or each screen is built its own way. G-1002 is kept as MUST: the pretend world is what makes every screen show the same person and the same price.

### G-1001 · The package is not in the hand-off views

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | every app | SUGGESTION | S | SEEN |

- Missing: one place that says the export is the contract for agents 2 to 4, and that the four consumer views do not carry the package.
- Proof: `agents/compass/src/mde_compass/views/consumers.py:248-383` (no `package`); `engine/handoff.py:28` (logging stub); `compose.py:121`; `engine/service.py:2926, 760`; `engine/service.py:3152-3216` (export holds `brief.package`).
- Harm: a builder that reads only the hand-off views gets no screens, no features and no rules. It works today only because Spec and Research read the export.
- Filled by: agent 1 documents it; the team decides whether the hand-off port should carry the package. Ask the user: no.
- Simplest fix: name the export as the contract in `docs/api/compass.md`, and give the hand-off port the package path as a pointer.
- Cost: no questions, no calls, no money; a few lines of docs.
- My decision: document it now; do not put the package into the four views (that would double the size).

### G-1002 · The next agents drop the pretend world, the please-check cards and the assumed list

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (reader), 1 (emits) | every app with screens that show data | FIXED | S | SEEN |

- Missing: the one sample world (names, prices, dates, places) that every screen must use.
- Proof: `domain/package.py:457` (`pretend_world`, a Line); `packages/compass-intake/src/mde_compass_intake/book_package.py:244-273` (no field for it, `please_check`, `assumed`, `reading`); `book_package_short.py:250` (it is mapped, then dropped). Both samples carry `pretend_world` (SEEN).
- Harm: a 60-screen app where screen S03 shows "Ana, 29, Pune" and S14 shows "Arjun, 31, Mumbai" for the same person, and the trek of S21 is a different one from the trek of S09. Each worker invents its own sample.
- Filled by: agent 3 reads `pretend_world` and writes it into the global sheet (no question, no call). Agent 1 emits it already (it does).
- Simplest fix: one field in the Spec reader and one entry in the global sheet; `please_check` and `assumed` stay in the export for the review view.
- Cost: 0 questions, 0 calls; the reader gets one field.
- My decision: MUST. Fix in agent 3's reader.

### G-1003 · A screen does not say which data it shows or which messages it sends

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 (code join) | every app | FIXED | S | SEEN |

- Missing: for each screen, the things it shows or edits, the messages it triggers, and the services it calls.
- Proof: `domain/package.py:346-361` (ScreenSheet has no such fields); `:140-161` (a feature has `remembers` and `needs`); `:219-233` (things); `:208-217` (messages).
- Harm: a worker building screen S12 "Trek day detail" does not know that it shows the trek plan (T04) and the suggestion message (M03). It invents its own fields, and the next worker invents other ones.
- Filled by: code, in `engine/package_write.py` after the calls (join each screen to the things of its features, and the messages of its rules). No question, no model call.
- Simplest fix: derive `shows_things`, `sends_messages`, `uses_services` lists on each screen in the join step. Keep them derived, not written by the model.
- Cost: no questions, no calls; a few lines of code and a test; a little more JSON.
- My decision: WORTH IT. Derived by code.

### G-1004 · The look does not decide the motion, the icons, the type face, the status colours or the empty and loading states

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 | every app | FIXED (with P-1003) | M | SEEN |

- Missing: one named motion preset (how screens move and how fast), one icon set, one type pair (heading and body face, from a data list), status colours (success, warning, error, info), one empty and loading look, one radius and spacing scale.
- Proof: `domain/package.py:258-270` (palette is 8 roles: ground, card, text, quiet text, main, text on main, second, text on second; no status colours); `:272-283` (StyleLook: round 0 to 2, density, letters as a class, dark as a bool; no font name, no icon set, no motion); `:321-338` (LookPart: first sight, letters, tone, pictures, avoid).
- Harm: screen S05 uses square cards and a slide transition, and S17 uses round cards and a fade, with two icon sets and red for errors on one screen and pink on another. The owner's brief names palette, fonts, icons, effects, transitions and motion; none is decided.
- Filled by: agent 1 assumes a default for each one, based on the look chosen and the niche, and shows it for approval in the look batch (not as a question). Agent 5 decides the details inside those presets.
- Simplest fix: add to `LookPart` a short `motion` (one of 3 to 4 presets in data), `icons` (one set name), `type` (one pair from a data list), `status` (4 colours, checked by the same contrast code), `states` (empty and loading style, one line each). Each one is a preset from data, so nothing is hard-coded to one kind of app.
- Cost: one approval line more; no extra question (the presets are assumed and shown); a little more of the look call's output; no new call.
- My decision: MUST. Presets in data files, not in the prompt.

### G-1005 · Pictures have no record of their own

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps with photos or illustrations on screens | FIXED | S | SEEN |

- Missing: which screen needs which picture, its subject, mood and frame, and where it comes from (stock, the person's upload, or a plain placeholder).
- Proof: `domain/package.py:330-338` (`look.pictures` is one line for the whole app); `:346-361` (screen `shows` are text only). Sample: S01 "one large photo of two people on a mountain path" is text (SEEN).
- Harm: agent 5 builds S01 with a grey box, or with a stock photo that does not match the trek app.
- Filled by: agent 1 adds an optional `picture` line to each screen that needs one (the outline already knows the screen); the user's own photos come later (owner's note in `AGENT-1-PACKAGE.md`, not checked against code).
- Simplest fix: optional `picture` line on `ScreenSheet` and in the outline prompt.
- Cost: a few tokens per screen; no question.
- My decision: WORTH IT.

### B-1001 · Size scales disagree (see section 6)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | every app | FIXED | S | SEEN |

- Missing: one size table. Harm and fix in section 6.
- Proof: `engine/package_write.py:75-76, 203-206`; `catalog/size_bands.yaml`.
- Filled by: code. Cost: none.
- My decision: fix with the table.

### B-1002 · Parallel fan-out without a cap, and silent fallback (see section 6)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps above 40 screens | FIXED | M | INFERRED |

- Missing: a cap on parallel package calls and a count of floor-written groups on the approval page.
- Proof: `engine/package_write.py:147-154`; `:88`.
- Harm: a 120-screen app is thin in some groups without warning.
- Filled by: code. Cost: none; time may go up a little.
- My decision: fix with a cap; show the count.

### B-1003 · The outline may cut at 120 screens (see section 6)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps above 60 screens | FIXED (with P-1001) | S | INFERRED |

- Missing: a split outline for large plans.
- Proof: `config.py` (outline cap 12,000); `gateway.py:100-135`; `engine/package_floor.py` (`floor_outline`).
- Harm: the floor skeleton replaces the model's outline for a 120-screen app.
- Filled by: code (split the outline into two calls when the plan is large). Cost: one more call for large apps only.
- My decision: fix with P-1001; check first in the morning test.

### P-1001 · Outline prompt: ask for screens and paths in a second pass when the plan is large

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps above 60 screens | FIXED | S | SEEN |

- Missing: a rule for large apps. Today the prompt asks for everything in one answer.
- Proof: `calls/package_outline/system.jinja` (step 7 "screens" and step 11 "paths"); `config.py` (12,000 cap).
- Simplest fix: in the prompt, add one sentence: "If there are more than 60 screens, keep each screen to one line of name, group, features and goal, and leave `does` and `shows` to the slices." Then a second outline call for the rest (only if measured to be needed).
- Cost: none now; one call more for large apps if the second pass is added.
- My decision: change the sentence first; measure before adding a call.

### P-1002 · Slice prompt: a missing line must be asked, not silently marked "not applicable"

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | every app | FIXED | S | GUESS (prompt read for size only) |

- Missing: a rule that only the 15 named lines of a card may be "not applicable", and that a missing line becomes an "open" line with a question.
- Proof: `calls/package_slice/system.jinja` (1,063 words); `domain/package.py:118-137` (`FEATURE_LINES`).
- Harm: a feature with no "what if" in its card reaches the build with nothing to build from; the "what if" is what screens need for errors.
- Filled by: agent 1 writes the open line; the person sees it on the review page (no new question beyond the one the review already asks).
- Simplest fix: one sentence in the prompt and a check in `package_checks.py` that counts "not applicable" on what_if and done_when.
- Cost: none.
- My decision: change the prompt, then check the count in the morning test.

### P-1003 · The look prompt must decide the look fields from G-1004 as presets

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 | every app | FIXED (with G-1004) | S | GUESS (prompt not read) |

- Missing: the choice of one motion preset, icon set, type pair and status colours, from the data lists.
- Proof: `calls/propose_look/system.jinja` (not read); `domain/package.py:258-338`.
- Harm: without it the look has no motion, icons or type, and each screen chooses them.
- Filled by: agent 1, in the look call, from data lists (no new question).
- Simplest fix: one paragraph in the prompt that names the four data lists and says "pick one of each, do not invent".
- Cost: a little more output in the look call.
- My decision: MUST, with G-1004.

### C-1001 · Cut: the structure path is off in the product

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | none | FIXED | M | SEEN |

- Missing: nothing. This is a cut.
- Proof: `config.py:328-329` (product sets structure on and package on); `engine/structure_controller.py:59` (structure runs only when package is off); `calls/draft_outline`, `calls/draft_module`, `calls/review_structure` do not run in the product; `consumers.py` `structure_block` and `engine/service.py:3211` still write a structure block when present.
- Harm if removed without care: older exports and tests that read the structure block change. Nothing the package needs.
- Filled by: agent 1 (no fill needed).
- Simplest fix: leave the code; remove the calls from the product config and the structure block from the export after the morning test. About 1,000 to 2,000 lines are involved (GUESS on the count).
- Cost: none; saves three model calls per structure path (dormant anyway).
- My decision: cut after the owner's test.

### C-1002 · Cut: the old Brief sections are written twice in the export

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | none | FIXED | S | SEEN |

- Missing: nothing.
- Proof: `domain/package.py:1-10` (old sections are written from the package); the medium sample has `brief.scope`, `brief.screens`, `brief.flows`, `brief.entities`, `brief.assumptions` (about 280,000 of 795,000 characters) next to `brief.package.screens` and `brief.package.features` (SEEN, computed).
- Harm: a reader that takes the wrong copy gets two versions of one screen; the export is about 35% larger than needed.
- Filled by: agent 1 (no fill).
- Simplest fix: the export keeps `brief.package` and drops the sections that are printed from it, after checking who reads them (Research's hand-off views read some of them; check first).
- Cost: none.
- My decision: cut after checking the readers.

### C-1003 · Cut: the legacy interview path is not in the product

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | none | FIXED | S | SEEN |

- Missing: nothing.
- Proof: `docs/prompts/compass-calls.md:23` (write_card is legacy); `config.py:117` (planner is the default engine); `compose.py` (`COMPASS_INTERVIEW_ENGINE` override).
- Simplest fix: leave the code; remove the legacy calls from the product list in a later cleanup.
- Cost: none.
- My decision: cut later; it is not in the way now.

### I-1001 · A per-screen context written as one file by code

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 1 | apps above 60 screens | AGENT 5 DECIDES | M | GUESS |

- Why it might matter: a worker reads one file per screen, with the screen, its features, its rules, its things, its messages and the look presets, and nothing else. That is the cleanest context for a single worker.
- How to find out: build the per-screen file for the trek sample by code and check that a worker can build one screen from it alone (the harness test).
- Cost: code only; context per worker stays small.

### I-1002 · Motion presets from a data file, with a short demo for each

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 1 | apps with motion as a feature | AGENT 5 DECIDES | M | GUESS |

- Why it might matter: a demo for each preset lets the person choose by looking, not by reading a word.
- How to find out: show three presets to two people on the approval page and see which they pick.
- Cost: a few screens of demo content; a few questions.

### I-1003 · Ask one picture question in the look batch

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 1 | apps where pictures carry the product | AGENT 5 DECIDES | S | GUESS |

- Why it might matter: the person may have photos or a style they want; the look batch is the place.
- How to find out: count how many runs ask for a picture style without being asked; compare with the morning test.
- Cost: one card in the look batch (a question).

---

## Bug and finding summary

| ID | Kind | Level | Size | Proof | Title |
|---|---|---|---|---|---|
| G-1001 | gap | WORTH IT | S | SEEN | Package not in hand-off views |
| G-1002 | gap | MUST | S | SEEN | Pretend world and checks dropped by Spec reader |
| G-1003 | gap | WORTH IT | S | SEEN | Screens do not link to things and messages |
| G-1004 | gap | MUST | M | SEEN | Look has no motion, icons, type, status colours |
| G-1005 | gap | WORTH IT | S | SEEN | No picture record per screen |
| B-1001 | bug | WORTH IT | S | SEEN | Two size scales disagree; gaps in the YAML |
| B-1002 | bug | WORTH IT | M | INFERRED | Unlimited parallel calls; silent floor fallback |
| B-1003 | bug | WORTH IT | S | INFERRED | Outline may cut at 120 screens |
| P-1001 | prompt | WORTH IT | S | SEEN | Outline: split large plans |
| P-1002 | prompt | WORTH IT | S | GUESS | Slice: missing lines must be asked |
| P-1003 | prompt | MUST | S | GUESS | Look prompt: presets for motion, icons, type, status |
| C-1001 | cut | WORTH IT | M | SEEN | Structure path is off in product |
| C-1002 | cut | WORTH IT | S | SEEN | Old Brief sections written twice |
| C-1003 | cut | WORTH IT | S | SEEN | Legacy interview path |
| I-1001 | idea | IDEA | M | GUESS | Per-screen file by code |
| I-1002 | idea | IDEA | M | GUESS | Motion presets with demo |
| I-1003 | idea | IDEA | S | GUESS | One picture question in the look batch |

Note on the finding format: findings in this file use IDs G-1001 to G-1005, B-1001 to B-1003, P-1001 to P-1003, C-1001 to C-1003 and I-1001 to I-1003 (block 10). G-1005 is the pictures gap; the table above is the index only.

Not checked in this pass: `calls/propose_look/system.jinja` (read only for its schema), the slice prompt body, the approval UI for fallbacks, the gateway concurrency defaults, the live behaviour of any call (no live runs, by rule), and the claim in `AGENT-1-PACKAGE.md` that Spec reads features as lines (checked: it reads `lines`, and the short-number shape maps named fields into lines, `book_package_short.py:282-307`).
