# 03 · Spec

## Contents

1. What it does today
2. What is good
3. Gaps and why
4. What to cut
5. Better prompts
6. Optimisations
7. Finding IDs used

Short verdict: Spec writes the build book. The fixed half (sheets, things, routes, server calls, words, checks) is detailed and checked by code. Two things break the question at scale. A main screen's sheet can be too big for one worker, so the worker loses its layouts or paths. And the book refuses anything above 60 screens, so 120 screens cannot be built today. The look is complete on paper, but its layouts are the first thing cut for big screens. Nothing here has run on a real model.

Labels: SEEN means the line was opened or a command was run. INFERRED means worked out from SEEN facts. GUESS means a guess. Proofs come from the Spec collector note (`notes/agent-3.md`). Finding blocks live in the notes; this file uses their IDs. Paths are relative to `/home/user/men-gen`.

## 1. What it does today

Spec reads the Compass export and the Research book, then writes a folder `book/` with one product file, `records.json`.

| Item | What happens | Proof |
|---|---|---|
| Input | Compass export; only a brief with a package takes the book path | `agents/spec/src/mde_spec_agent/service.py:598-599`; `packages/compass-intake/src/mde_compass_intake/book_package.py:318-329` (SEEN) |
| Research in | Three modes (`book`, `facts`, `none`). Only sheets a layout takes from research are kept | `agents/spec/src/mde_spec_agent/lanes/book/research_in.py:37-60`; `lanes/book/step_print.py:62-72` (SEEN) |
| Screen limit | 60 screens in one book; refused before any money is spent | `packages/spec-core/src/mde_spec_core/data/book-limits.yaml:17`; refusal `agents/spec/src/mde_spec_agent/lanes/book/sorting.py:40-45`; `service.py:624-625` (SEEN) |
| Server orders | 12 screens per order of server calls (comment only) | `book-limits.yaml:18` (SEEN) |
| Portion for one worker | 28,000 tokens; 3.0 characters per token. Main screen 1 area, ordinary 3 | `book-limits.yaml:10-11, 60-61`; `packages/spec-core/src/mde_spec_core/book/plan.py:240-272` (SEEN) |
| Sheet limit | Counts only prose strings with a space; the file the worker reads is larger | `lanes/book/maker.py:47-58` (`told`); `book-limits.yaml:48-52` (SEEN) |
| Calls | 20 calls: 9 deep, 11 standard. Default output 16,000 tokens, timeout 300 seconds | `lanes/book/maker.py:85-86`; each `spec.py` (SEEN) |
| Checks | 20 checks, a critic, and a judge that sees no names | `docs/packages/spec-agent.md` (cited in collector note); `lanes/book/judge` (SEEN in list) |
| Output | `records.json`, 35 top-level keys, 2.45 MB in the 12-screen sample | `packages/spec-core/src/mde_spec_core/book/book.py:78-119` (SEEN) |
| Verify | Not called on the book path | `run/pipeline.py:75-89` (BOOK_LAYOUT ends with `book_print`) (SEEN) |
| Gates | The headless helper approves Gate 1.5 and Gate 2 by itself | `service.py:1652-1668` (SEEN) |
| Offline tests | 1,289 passed, 1 skipped, 764.98 seconds, exit 0 | Collector run (DID RUN) |
| Offline bench run | 12 screens, no research, mock mode: 84 calls, 834,509 input tokens, 111,384 output tokens (mock). Cost 0 (mock) | Collector run (DID RUN) |

What agent 5 reads: only `records.json`. The harness reads it in `harness/src/intake/read-book.ts:18,26` and renders its own context from it (`harness/src/context/group-block.ts:70,75`). It does not read `works/`, `looks/`, `words/`, `tests.md` or `build/` (grep, SEEN).

## 2. What is good

- **One product file.** `records.json` is the only thing agent 5 reads. Its records are typed and the harness reads them (SEEN).
- **Checks in code.** 20 checks, validators on every call, and a fallback for each call. Output is flat JSON with no open maps (`maker.py` docstring, SEEN).
- **Honest flags.** Lines the book does not use are flagged, not hidden. The offline run printed 264 flags and says so (collector run).
- **Named errors, never silent cuts.** An input over 110,000 characters gets a named error (`TooLong`), not a cut (`engine.py:314-320`, SEEN).
- **Names and words kept by key.** Every text has a key, and the names book keeps a name list (SEEN in the sample counts).
- **Looks memory.** The run folder keeps the looks given to earlier books, so the next book avoids them (`config.py:42-44`, SEEN).
- **Honest labels in the sample.** The sample README marks the 2026-12-25 run as a stand-in (`docs/spec-agent/outputs/README.md:9-13`, SEEN).

## 3. Gaps and why

Final levels are from the disprove pass (`notes/disprove-team.md`).

### 3.1 MUST

| ID | Gap | Why it is a MUST | Filled by |
|---|---|---|---|
| G-1202 | Above 60 screens Spec refuses. A 120-screen app cannot be built today. The answer is an area-by-area split: several books that share one backbone (things, routes, names, looks), each with at most 60 screens. The MUST is for the 120 case only; 20 and 60 are not affected. | The owner asked for 120. No workaround in agent 5 gets a 120-screen book past intake. The comment at `sorting.py:19-20` says "area by area comes later" | Agent 3: code. One question to the lead: is 120 in the first release? |

### 3.2 WORTH IT

| ID | Gap | Why it is worth it | Filled by |
|---|---|---|---|
| G-1201 | A main screen's sheet is about 68,000 characters (SCR-001 68,340; SCR-003 69,376). The portion limit is 28,000 tokens. Builders lose layouts or paths: W22 reads only layout A of three; W23 has no paths. The proof pass says this is real only if agent 5 reads the portions. | The builder of the front screen gets one layout and no way back | Agent 3: count the whole file against the limit (B-1201) and split a big sheet by section. Decide with G-1203 |
| G-1203 | No agreed reading path between Spec and agent 5. The harness reads `records.json` and builds its own context. Spec also writes `build/plan.json` and 2.1 MB of portions, which the harness never reads (grep, SEEN). | The token guarantee of the plan is not enforced where the harness builds context | Agent 5 decides. Collector's own choice: option (a), records only |
| G-1204 | Verify is not on the book path, and the design page says it is (`docs/frontend-engine/AGENT-3-DESIGN.md`, section 9). This is the Spec side of G-1301; the full block is in `notes/agent-4.md`. | A hole the book's own checks miss goes to agent 5 with no second reader | Agent 4 decides; agent 3 wires or not. Collector's choice: do not wire until the book has run with a real model |
| G-1205 | Cost and time of a 60-screen book are not known. The design's estimate is USD 2 to 3 and is not measured. The guess is 170 to 270 calls and about USD 0.5 to 1 at Haiku list prices (GUESS). | A run can stop at the tripwire (USD 4.50) with the last waves missing | Work out by code: run `views/book_estimate.py` for 20 and 60 screens before the test (module not opened) |
| B-1201 | The sheet limit counts prose, not the file. SCR-001.md is 68,340 characters against a 26,000 prose limit, so it passes at 2.6 times the limit. This is the mechanism behind G-1201. | Cheap fix that enables the G-1201 fix | Agent 3: code |
| B-1202 | The headless run writes "approved" and acknowledges blockers. Nobody read the looks. | A test log reads "approved" as a person's yes | Agent 3: print `WITHOUT A PERSON'S YES` on the summary line for the headless path |
| B-1203 | Doc drift: the design page says Verify runs at the end of the book; the code does not (`run/pipeline.py:75-89`). The package page is right. | A reader trusts the stale design page. The notes give no level for this bug; the level here is my call | Doc fix |
| C-1201 | See section 4 (`lines` and `not_needed` are 18% of the file that agent 5 does not read). | Cut | Agent 3 |
| C-1202 | See section 4 (`build/portions/` and `build/plan.json`, 2.1 MB). | Cut after G-1203 | Agent 3 |
| C-1203 | See section 4 (`tests.md`, 88 KB, a copy of `works[].tests`). | Cut | Agent 3 |
| P-1201 | The second writing (`screen_layouts`) has a patch protocol with single rows, whole layouts and "mend only this". A small model may mix the rules. | Validators would ask again or fall back to the package lines | Agent 3: prompt change (section 5) |

### 3.3 IDEA

| ID | Idea |
|---|---|
| I-1201 | One file per screen (its sheet, layouts, touches and the path files) instead of two workers per screen. Counts tokens first |
| I-1202 | Measure how often two books in a row pick the same look, from the memory file |

### 3.4 Lens items that Spec must also carry

The lens notes hold these. Their levels are from the disprove pass. Only the IDs are listed here; the blocks are in the lens notes.

| ID | Level | One-line reason from the disprove pass |
|---|---|---|
| B-3001 | MUST | Role lines lose their topic, so "never sees" reads as fact |
| G-3204 | MUST | Row-level access is prose agent 5 never reads |
| P-3203 | MUST | Choice inputs must point to their values |
| B-3301 | MUST | In-app message channel name fails intake |
| B-3302 | MUST | Store-policy facts mostly unmapped; premium built as a card form |
| B-3303 | MUST | Reminder timing never reaches the backend worker |
| G-3501 | MUST | Personal, health and money data not marked |
| P-3502 | MUST | Spec prompt: flag personal fields, add account operations |
| G-3504 | MUST | Export and account deletion missing |

## 4. What to cut

What agent 5 never reads, and what to do with it. Sizes are from the 12-screen offline run and the 7-screen sample.

| ID | What | Size | Decision |
|---|---|---|---|
| C-1201 | `lines` (package lines as plain data) and `not_needed` in `records.json`. Only `book why` reads them. | 339 KB and 44 KB (16% and 2% of the file) | WORTH IT: write them to a sidecar file in the run folder; `book why` reads the sidecar |
| C-1202 | `build/portions/` (30 files, 2.1 MB) and `build/plan.json`. The printed copies of the portions. | 2.1 MB | WORTH IT, after G-1203. If agent 5 reads records, stop writing `build/` |
| C-1203 | `tests.md` (given, when, then for each screen and path). `works[].tests` holds the same text. | 88 KB | WORTH IT: print for the owner only, or drop |
| — | `works/`, `looks/*.md`, `words/en.json` printed files. Agent 5 reads the records instead. | About 1.2 MB for `works/` alone | Keep as the owner's reading copy, not as the hand-off |
| — | The `refused` records | 2 KB | Keep: the prompts name them as not built |

## 5. Better prompts

### P-1201 · Screen layouts: whole layout for each letter

File: `agents/spec/src/mde_spec_agent/lanes/book/screen_layouts/system.jinja`, lines 9 and 11.

- Old text, line 9: "To add or change single things, give only their rows in places: a piece that is placed again leaves all its old places in that layout, so give every row it needs there. ..."
- Old text, line 11: ""Mend only this" names small faults of a layout that is good: change just that, with single rows, and keep everything else. ..."
- New text, replacing both lines: "In this second writing, give the whole layout for every letter asked: its row in layouts, all its zones, places, motions and moments. Do not send single rows, even when only one part changes."

Cost: more output per layout, within the 32,000 cap already set. No questions, no new calls. Test with Haiku on one screen first (the collector's advice).

## 6. Optimisations

| Item | What to do | Why | Ref |
|---|---|---|---|
| Limit | Count the whole sheet's file (or the portion tokens) against the limit | The main sheet is 2.6 times its limit and passes | B-1201 |
| Portion | Split a big main sheet by section (what stands there, buttons, states) across workers, not by dropping layouts | A builder keeps every layout and its path | G-1201 |
| Output | Keep the whole layout per letter (P-1201) | Removes the patch protocol that a small model may mix | P-1201 |
| Files | Drop `build/` and `tests.md` from the hand-off; keep `lines` in a sidecar | Smaller hand-off, same tracing | C-1201, C-1202, C-1203 |
| Estimate | Run the estimate module for 20 and 60 screens before the first real run | A number before money is spent | G-1205 |
| Per-screen file | Test the one-file-per-screen idea by counting tokens on the 7-screen sample | Fewer workers, fewer repeated reads of the start page | I-1201 |

Cost: no model calls added. Questions to the owner: one (is 120 in the first release?). Time: a change to the limit and to the plan (small). Context: a smaller sheet, or about one more worker per big screen (GUESS).

## 7. Finding IDs used

| ID | Level | Section |
|---|---|---|
| G-1202 | MUST (120 case only) | 3.1 |
| G-1201 | WORTH IT (proof pass: real only if agent 5 reads the portions) | 3.2 |
| G-1203 | WORTH IT (lowered from MUST; agent 5 decides) | 3.2 |
| G-1204 | WORTH IT (same question as G-1301) | 3.2 |
| G-1205 | WORTH IT | 3.2 |
| B-1201 | WORTH IT | 3.2 |
| B-1202 | WORTH IT | 3.2 |
| B-1203 | WORTH IT (my call; no level in the note) | 3.2 |
| C-1201 | WORTH IT (cut) | 3.2, 4 |
| C-1202 | WORTH IT (cut) | 3.2, 4 |
| C-1203 | WORTH IT (cut) | 3.2, 4 |
| P-1201 | WORTH IT | 3.2, 5 |
| I-1201 | IDEA | 3.3 |
| I-1202 | IDEA | 3.3 |
| B-3001, G-3204, P-3203, B-3301, B-3302, B-3303, G-3501, P-3502, G-3504 | MUST (lens items, pointer only) | 3.4 |

Count for this file: MUST 1 (G-1202, 120 case only), plus nine lens MUSTs listed as pointers in 3.4. WORTH IT 8 (G-1201, G-1203, G-1204, G-1205, B-1201, B-1202, B-1203, P-1201), and the three cuts C-1201, C-1202 and C-1203 (WORTH IT). IDEA 2.

Not checked for this file: the real model's answers (nothing here runs a real model); a run with research; a 20 or 60 screen book (no input of that size exists in the repo); whether the harness's group contexts fit the 28,000 budget (code read, not run); the real size of a `screen_layouts` call; the 35 record schemas beyond the checks opened; look memory across runs; the old pack path (`SPEC_BOOK=off`).
