# Agent 4, Verify: collected facts and findings

Contents
1. What goes in and what comes out
2. Model calls
3. Limits
4. What Verify learns and then drops
5. Offline run
6. Is Verify reachable from the build book path
7. Bugs
8. Prompts likely to fail on a small model
9. Findings

Labels: SEEN (I opened it), INFERRED (worked out from SEEN facts), GUESS (a guess). Paths are relative to `/home/user/men-gen`.

---

## 1. What goes in and what comes out

**Who calls it.** Spec only. Spec loads the port by entry point `mde.spec.verify` (`agents/verify/pyproject.toml:15-16`, SEEN; loader `packages/spec-core/src/mde_spec_core/verify_port.py:437-470`, SEEN). Verify never imports Spec and never reads files itself. Spec passes in a `ModelCall` built on its own runner (`agents/spec/src/mde_spec_agent/service.py:974-978`, SEEN).

**Inputs, by method** (`agents/verify/src/mde_verify_agent/port.py`):

| Method | Input fields used | Where |
|---|---|---|
| `structure_critic` | `graph` (SpecGraph), `brief` (BriefView), `check` (Spec's CheckReport, optional), `research_notes`, `ledger` | port.py:138-170 |
| `canary` | `task_card` (id, title, reads list), `reads` (path to file text, only the card's own paths) | port.py:174-208 |
| `final_critic` | `graph`, `brief`, `check`, `confirm`, `files` (handover), `differs_from_brief`, `research_notes`, `ledger` | port.py:217-280 |
| `reverify` | node ids, graph, hashes (code only, no model) | port.py:284-324 |

**Model-facing input models:**
- `StructureIn`: language, brief (one block), facts, digest, code_findings (`calls/structure_critic/schema.py`, SEEN).
- `CanaryIn`: task_id, title, criteria, read_paths, reads (`calls/canary/schema.py`, SEEN).
- `FinalIn`: the structure fields plus coverage, freedom, confirm, differs, code_findings (`calls/final_critic/schema.py`, SEEN).

**Outputs.** One `VerifyReport` (`port.py:133-134`, `port.py:328-346`, SEEN) with:
- `critic_vendor` (honest label, `port.py:108`), `rounds_used`, `cost_micros`, `flagged_calls`, `notes`.
- `findings`: list of `Defect` with id, cls (A, B or C), node, field, change, reason, severity (blocker, warning, info), source (code or model), code (for example `V-07`, `S-XAPP`, `M-coverage_gap`).
- `patches`: list of `Patch` with node, field, change, reason, cls. Built by `repair.py:19-54` and `checks.py:481`.
- `degraded_nodes`: node ids a blocker could not be repaired for.
- `canaries`: one `CanaryResult` per card (task_id, outline, blocking_questions, assumptions, acceptance_coverage, run_index, used_fallback, flagged).
- `differs_from_brief`: list of strings (final critic only).
- `summary`: model text (structure and final). **It is set but never saved** (see section 4).

**What is written.** Verify writes no file. Spec writes `evidence/verify.json` from `evidence.py:21-62` (SEEN). Keys: schema `spec.verify.v1`, checked_by, critic_vendor, rounds_used, findings, patches, degraded_nodes, canaries, canary_summary, differs_from_brief, flagged_calls, cost_micros, notes. Spec also writes `MANIFEST.json` fields `checked_by` and `critic_vendor` (`evidence.py:15-18`, SEEN).

**Good: honest labels.** `checked_by` is `["self_check", "verify"]` only when Verify ran, and `critic_vendor` says `same` or another value. Nothing claims independence that did not happen (`evidence.py:12-18`, SEEN; `port.py:108`).

**What Verify does NOT read.** It does not read `records.json`, `build/`, the build book, or the Compass package. A grep of `agents/verify/src` for `records`, `build/` and `book` returns no hit except the word "book" inside prompt text (SEEN, via grep).

**Sample output.** `docs/spec-agent/outputs/stand-in-2026-12-23/run_01MAGYZRT0MW2MSN0MFMDSYR3C/evidence/verify.json` (SEEN, parsed with python):
- schema `spec.verify.v1`, `critic_vendor` `same`, `rounds_used` 1, `cost_micros` 0 (a stand-in run, no real calls).
- 164 findings: 151 cls B, 7 cls A, 6 cls C. Severity: 37 blocker, 127 warning. Top codes: V-07 (39), V-04 (33), V-37 (33), V-05 (19), M-coverage_gap (8), M-contradiction_across_apps (8).
- 162 patches proposed: 149 B, 6 C, 7 A. Patches applied: 0. Patches skipped: 162.
- `degraded_nodes`: empty.
- 80 canary cards, 23 blocking questions, 0 disagreements, 0 flagged.
- `differs_from_brief`: 10 items.
- The sample run in `docs/spec-agent/outputs/` contains no `verify` for `book` runs (no build book sample checked, see section 6).

Other sample files exist: `docs/spec-agent/outputs/mock-2026-11-14/...` (2 runs) and `stand-in-2026-12-23/...` (1 run) each have an `evidence/verify.json` (SEEN by find). I opened only the stand-in-2026-12-23 one.

---

## 2. Model calls

There are three call kinds. Each has a prompt pair (`system.jinja`, `user.jinja`), a schema, a validator, a fallback and a mock handler (SEEN, `calls/*/spec.py`).

| Call id | Purpose | Route | Effort | Max output tokens | Timeout | Repair | Count per run | Sees | Returns |
|---|---|---|---|---|---|---|---|---|---|
| `ver.structure_critic` | judge the structure against the Brief, what code cannot judge | `standard` | medium | 6000 | 120 s | yes | 1 (at the Freeze) | Brief, facts, structure digest, code findings | up to 25 findings, a summary |
| `ver.canary` | a cold reader: what would I build, what stops me, what did I assume, which acceptance lines can I meet | `fast` | low | 4000 | 90 s | yes | 1 per task card (not W0) | only the card's own criteria and read files | outline, blocking questions, assumptions, acceptance coverage |
| `ver.final_critic` | compare the whole spec with the Brief, check confirm ranks and differences | `standard` | medium | 7000 | 150 s | yes | 1 (final pass) | Brief, facts, digest, coverage, freedom, confirm list, differences, code findings | up to 25 findings, confirm moves, up to 30 differences, a summary |

Sources: `calls/structure_critic/spec.py:16-38`, `calls/canary/spec.py:16-36`, `calls/final_critic/spec.py:16-45` (SEEN).

**Prompt files:**
- `agents/verify/src/mde_verify_agent/calls/structure_critic/system.jinja` (391 words), `user.jinja` (109 words).
- `calls/canary/system.jinja` (243 words), `user.jinja` (97 words).
- `calls/final_critic/system.jinja` (345 words), `user.jinja` (179 words).

**Prompt rules that matter.** The structure critic prompt lists what it must not report (code already covers it), asks for a class B or C for each finding, and says "report nothing you are not sure of" (`structure_critic/system.jinja`, SEEN). The untrusted data is the Brief, facts, digest and findings; the gateway treats them as data (`spec.py` `untrusted_inputs`, SEEN).

**Round count.** Only the structure critic and the final critic open a round. The canary does not: "Not code, not a round" (port.py:173-174, SEEN).

**Calls in one deep run (INFERRED).** 1 structure critic + N canaries (one per non-W0 card) + 1 final critic = N + 2, plus any gateway repair retry. In the sample, N = 80 cards, so about 82 calls.

**Money.** Verify keeps `cost_micros` (port.py:102-123). The sample shows 0 because it is a stand-in run. I have no price figure. The money cap is Spec's (`docs/packages/verify-agent.md`, D-182, SEEN in the package page, not checked in code).

---

## 3. Limits

| Limit | Value | Proof |
|---|---|---|
| LLM rounds (structure + final) | 2 | `packages/spec-core/src/mde_spec_core/config` data `spec-config.yaml:102` (`verify.max_llm_rounds: 2`); default in `verify_port.py:228` |
| Canary share, deep | 1.0 (every card) | `spec-config.yaml:101`; `verify_port.py:417-433` (W0 cards skipped) |
| Canary blocking questions per screen | 0.3 max | `spec-config.yaml:103` |
| Class A passes | 3 | `spec-config.yaml:97`; `verify_apply.py:77` (but see B-1301) |
| Repair per node | 1 Verify-driven repair per node | `repair.py:40-43`, `verify_port.py:224` |
| Findings per structure or final call | 25 | `calls/structure_critic/validate.py:8`, `calls/final_critic/validate.py:8` |
| Differences per final call | 30 | `calls/final_critic/validate.py:9` |
| Canary outline | 40 lines | `calls/canary/validate.py:9`, port.py:201 |
| Canary blocking questions | 12 | `calls/canary/validate.py:8`, port.py:202 |
| Research lines into a prompt | 40 | port.py:47 |
| Digest lines per kind | 400, then "N more not listed" | `digest.py:18`, `digest.py:87-92` |
| Chunk size per block | 15,000 characters | `digest.py:17` |
| Max output tokens | 6000 / 4000 / 7000 | the three `spec.py` files |
| Timeouts | 120 s / 90 s / 150 s | the three `spec.py` files |
| Canary read files | only the card's listed paths; extra paths raise | port.py:179-183 |

Not checked: the number of read files per card in a real pack (none opened beyond the sample).

---

## 4. What Verify learns and then drops

| Item | What happens | Proof |
|---|---|---|
| Model `summary` (structure and final) | set on the report, **never written** to evidence and **never read** by Spec | port.py:163, 272; `evidence.py:30-48` has no summary key; grep of `agents/spec/src` for a summary read of the report returns no hit (SEEN) |
| Research lines beyond 40 | cut before the prompt | port.py:47, 52 |
| Digest lines beyond 400 per kind | replaced by a count line in the prompt | `digest.py:87-92` |
| Canary blocking questions beyond 12 | cut silently in the port | port.py:202 |
| Canary outline beyond 40 | cut silently in the port | port.py:201 |
| Canary criteria the reader did not map | recorded as "not judged by the reader", never satisfiable | port.py:75-88, 86 |
| Confirm moves whose item id does not match | dropped without a note | port.py:253-256 |
| Model findings beyond 25 | the validator refuses the output (then repair or fallback) | `calls/*/validate.py` |
| Model output that fails the validator and the repair | the fallback runs; the flag goes to `flagged_calls` | `spec.py` `fallback`; port.py:124-126 |
| Patches for class B and C | kept in the report, then skipped by Spec (see B-1302 and G-1303) | `verify_apply.py:68-76` |
| `reverify` report | returned to Spec; whether it is saved is NOT CHECKED | port.py:284-324 |
| Raw model text | only the validated output is kept (INFERRED from the `CallOutcome.output` shape) | port.py:119-126 |

Verify learns the most in the canary: outline, blocking questions, assumptions, and which acceptance lines a reader could meet. Those survive in `evidence/verify.json` under `canaries` (evidence.py:37). Good.

---

## 5. Offline run

Command run (SEEN): `env -u LLM_MODE uv run pytest agents/verify -q -m "not integration and not e2e and not live"`, with `timeout 900`.

Result: **58 passed in 9.36 s, exit 0.** Log: `/tmp/claude-0/s/215596029020/scratchpad/verify-tests.log`.

Test files (SEEN, counted `def test_`): test_port 22, test_calls 10, test_checks 8, test_hygiene 5, test_handover 3, test_evidence 4. Total 52 functions; pytest reports 58 cases (parametrised).

No model call was made. Mock handlers only (`mock_handler` in each `spec.py`).

---

## 6. Is Verify reachable from the build book path today

**No.** SEEN.

- `agents/spec/src/mde_spec_agent/service.py:967-973`: when the record has `book`, Spec returns the context **before** loading Verify. The code comment says: "the pack's verification does not know the book; agent 4 is designed next". The `ctx.verify = load_verify_port(...)` line is at service.py:974, after that return.
- `agents/spec/src/mde_spec_agent/service_book.py`: a grep for `verify` returns no hit (SEEN). The book path does not call `load_verify_port`.
- `agents/spec/src/mde_spec_agent/lanes/book/`: no hit for `verify` (SEEN by grep).
- `scripts/flow.py`: no hit for `verify` (SEEN by grep). Verify is not started by the flow.
- Verify's own code does not read `records.json` or `build/` (section 1).

**What would have to be wired (INFERRED):**
1. In the book path, call `load_verify_port` the same way as service.py:974-978 (profile, critic vendor).
2. Give Verify the book (records.json and the screen files) as input. Today its inputs are the pack graph, Brief and check report.
3. Rewrite the three prompts' vocabulary from "frozen structure, pack" to the build book's terms (P-1302).
4. Add the cut and per-screen sheet step (G-1302).
5. Decide the profile for 20, 60 and 120 screens (G-1305).

---

## 7. Bugs

Worst first. Each one SEEN in code unless marked.

**B-1302 (worst).** Degraded nodes do not reach the evidence. Level MUST. Proof: `evidence/verify.json` of the sample has `degraded_nodes: []` while 155 class B and C patches were proposed (SEEN). Spec's apply path puts blockers into `applied.degraded_nodes` and flags (`service.py:1181-1183`, SEEN), but `evidence_json` is written from `report.degraded_nodes` (`port.py:341`, `evidence.py:36`). Cause: INFERRED. The G2 list may miss nodes that apply marked. Whether the flags reach the evidence: NOT CHECKED.
- Reproduce: run Spec on a deep pack where a blocker class B finding exists after the final pass, then compare `evidence/verify.json` `degraded_nodes` with the `flags` in the run store.
- Fix: write `applied.degraded_nodes` into the evidence, or merge both lists.

**B-1301.** Class A repair never runs more than one pass. Level WORTH IT. Proof: `agents/spec/src/mde_spec_agent/run/verify_apply.py:81` creates `still = []`, lines 83-89 append only successes to `applied`; a failed patch goes to `skipped` and is never added to `still`; line 90 sets `pending = still`, which is empty after pass 1. So "at most 3 passes that must converge" is really 1 pass. The sample confirms: `class_a_passes: 1`, 7 class A patches, 0 applied. Fix: `still.append(p)` in the `else` branch at line 88. Test: a patch that fixes on pass 2 should apply.

**Bugs found in passing (not opened fully):**
- AGENT-DUTIES.md section 6 says Verify "Divides, by plain code" and "Sends back what is thin or wrong". The code does neither (grep `shared|divide|divide` in `agents/verify/src` returns no hit, SEEN). This is doc drift, not a code bug. Logged as G-1302 and G-1303.
- `docs/packages/verify-agent.md` says "At most 2 LLM rounds" (correct, SEEN) and "returns structured patches that Spec applies" (correct).

---

## 8. Prompts likely to fail on a small model

These are GUESSES until a real run (no model was called).

1. **Canary acceptance coverage (highest risk).** The model must echo each criterion so that `digest.match_criterion` can map it back (`digest.py:45-66`, port.py:75-88). A small model paraphrases or cuts a long GIVEN WHEN THEN line. Then the acceptance line becomes "not judged by the reader" and is never satisfiable. This turns real coverage into noise. Fix: P-1301.
2. **Structure critic, "report only what code does not cover".** A small model may answer with an empty list (valid per rule 2) and miss real contradictions, or it may re-report what the code already found. Both are GUESS. Test with a known contradiction in a fixture.
3. **Final critic output size.** Up to 25 findings, 30 differences, 7000 tokens and the portable schema (depth 3, no optional fields). A small model will overflow, the validator refuses, the repair runs, then the fallback. Fix: P-1303.
4. **Confirm moves.** Mapped by `digest.confirm_item_id` (port.py:254). A paraphrased item id is dropped silently (port.py:255-256). Fix: ask for the exact id.
5. **Vocabulary.** All three prompts speak of "pack", "frozen structure", "Freeze" and "task card". A build book reader would be misled if wired as is (P-1302).

---

## 9. Findings

### G-1301 · Verify is not on the build book path
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 4 | every app (the book is the only path agent 5 reads) | SUGGESTION | M | SEEN |
- Missing: a check of the build book before agent 5 reads it, with Verify's findings and patches.
- Proof: `agents/spec/src/mde_spec_agent/service.py:967-973` (the `book` return before `load_verify_port` at line 974); `service_book.py` and `lanes/book/` have no `verify` hit (grep, SEEN); `scripts/flow.py` has no `verify` hit (grep, SEEN).
- Harm: agent 5 builds a book that nothing has checked as a whole. Example: the screen SCR-011 (customer submits a request) and a staff screen that answers it are not checked as a pair, so agent 5 builds a dead end.
- Filled by: agent 4, by wiring the existing port into the book path (code only, no question to the user).
- Simplest fix: in `service_book.py`, call `load_verify_port(...)` as service.py:974-978 does, behind the same profile rule. Give it the book's records as the graph input (a small adapter, to be designed).
- Cost: 1 structure critic, N canary (one per screen task), 1 final critic. Money: unknown, no price check (INFERRED: about N+2 calls). Time: a run of 82 calls at most. Context: each call sees its own card only.
- My decision:

### G-1302 · The cut into shared part and screen sheets is not in Verify
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 4 | every app (agent 5 needs one global sheet and one sheet per screen) | FIXED | L | INFERRED |
- Missing: the step that divides the checked whole into one shared part per app and one sheet per screen, with a count proving nothing is lost or doubled.
- Proof: `docs/frontend-engine/AGENT-DUTIES.md` section 6, step 7 (SEEN) describes it. `agents/verify/src` has no `shared`, `divide` or `cut` in code (grep, SEEN). `docs/frontend-engine/CONTEXT-MAP.md` section 9 and line 15 describe the same step (SEEN, not opened in full).
- Harm: agent 5 gets a whole book with no per-screen context, so a worker for SCR-005 reads the full 120-screen book and loses focus, or misses the rule that applies to its screen.
- Filled by: agent 4, by plain code after the last repair (as designed in AGENT-DUTIES).
- Simplest fix: a pure function in Verify that groups facts by app and screen id and checks "every fact appears once". No model call.
- Cost: no question, no call, no money. Time: a few hours of code. Context: the sheets are the context agent 5 gets, so their size is the real cost (see 05-what-agent5-needs).
- My decision:

### G-1303 · Repairs for thin or wrong content never reach the lanes
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 4 | every app (the "send back with the exact gap" loop is the only fix for a thin screen) | SUGGESTION | M | SEEN |
- Missing: a route from a class B or C finding back to the lane that wrote the node, with the exact gap, and a second check.
- Proof: `agents/spec/src/mde_spec_agent/run/verify_apply.py:68-76` skips every class B and C patch: "a lane re-write or a decision: the node is degraded and listed at G2" (SEEN). Sample: 149 B and 6 C patches, 0 applied (SEEN).
- Harm: a screen whose empty state is missing ("My bookings: no words for an empty list", AGENT-DUTIES example) is listed as degraded for the user to read at G2, not fixed. Agent 5 builds it with a guess.
- Filled by: agent 3 (Spec) re-writes the node with the gap text. Verify only finds it.
- Simplest fix: for class B, call the lane writer once with the exact gap (one extra call per degraded node, bounded by the existing one-repair-per-node rule in `repair.py:40-43`).
- Cost: one call per degraded node; money and time grow with the number of findings (sample: up to 155). Questions: none. Context: one node per call.
- My decision:

### G-1304 · No walk of the main paths from screen to screen
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 4 | apps with many flows (20 to 120 screens) | FIXED | S | INFERRED |
- Missing: a check that walks each main path (sign up, buy, cancel) through the screen exits and reports where the walk stops.
- Proof: AGENT-DUTIES section 6 step 5 (SEEN). Code has reachability checks (`V-` codes such as V-07 and V-04 appear in the sample, SEEN in the evidence), not a path walk named as such (INFERRED).
- Harm: a path that ends in a dead end is not reported as a path, only as a screen with no exit.
- Filled by: agent 4, by code (a graph walk).
- Simplest fix: a function that starts at each flow's first screen and lists the screens it reaches; report the flows that stop short.
- Cost: no call, no money, code only.
- My decision:

### G-1305 · Verify runs only for the deep profile
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 4 | apps of 20 to 120 screens, depending on which profile Spec picks | AGENT 5 DECIDES | S | SEEN |
- Missing: a decision of which profile a 20, 60 or 120 screen app gets. Only deep runs Verify.
- Proof: `packages/spec-core/src/mde_spec_core/data/spec-config.yaml:100` (`profiles: [deep]`), `verify_port.py:412-414` (compact never, standard only if configured, deep on). Profile choice by size: NOT CHECKED.
- Harm: a 60-screen app that runs as standard gets no critic and carries `checked_by: [self_check]` in the manifest. That is honest (evidence.py:15-18) but weak.
- Filled by: ask the owner once, or assume deep for 20 and above and show for approval.
- Simplest fix: set the profile in config, not in code. Test the three sizes.
- Cost: one owner question; no call; the cost of deep is N+2 calls per run.
- My decision:

### B-1301 · Class A repair stops after one pass
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec applies) | every app that has a class A finding | FIXED | S | SEEN |
- Missing: a retry of failed class A patches on later passes, as the config and docs say.
- Proof: `agents/spec/src/mde_spec_agent/run/verify_apply.py:81-90` (the `still` list is never filled); sample `class_a_passes: 1` (SEEN).
- Harm: a fix that needs a second pass is skipped and the node is not marked, so the graph keeps the wrong text. Screen example: a button label that depends on an earlier fix stays wrong.
- Filled by: Spec, by code.
- Simplest fix: append the failed patch to `still` on line 88.
- Cost: none.
- My decision:

### B-1302 · Degraded nodes missing from the evidence file
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (Spec writes the evidence) | every app with a blocker | FIXED | S | SEEN |
- Missing: the apply step's degraded nodes in `evidence/verify.json`.
- Proof: sample `degraded_nodes: []` with 155 B and C patches (SEEN); `service.py:1181-1183` takes `applied.degraded_nodes` for flags; `evidence.py:36` writes `report.degraded_nodes`. Cause: INFERRED.
- Harm: the G2 screen says nothing is degraded, but agent 5 gets a screen that failed its check (for example SCR-011 with no staff answer).
- Filled by: Spec, by code.
- Simplest fix: merge `applied.degraded_nodes` into the evidence list.
- Cost: none.
- My decision:

### P-1301 · Canary criteria by number, not by copied text
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 4 | every app with acceptance lines | SUGGESTION | S | GUESS |
- Missing: the prompt asks for the criterion's number, not its wording.
- Old text: the canary user prompt lists the criteria and asks for "acceptance_coverage" with the criterion text (`calls/canary/user.jinja`, 97 words; exact wording not re-quoted here).
- New text: "For each criterion, return its number from the list (C1, C2, ...) and your judgement. Do not copy the criterion text."
- Why: `digest.match_criterion` (digest.py:45-66) maps text back; a paraphrase falls to "not judged", which is never satisfiable (port.py:86).
- Cost: none in money; the mapping code stays as a fallback.
- My decision:

### P-1302 · Rename the vocabulary for the build book
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 4 | apps built from the book (only if G-1301 is done) | SUGGESTION | M | SEEN |
- Missing: a version of the three prompts that speaks of the build book (records, screens, sheets), not "pack", "Freeze", "task card".
- Old text: structure critic: "the approved Brief ... the frozen structure (apps, roles, modules, entities ...)" (`calls/structure_critic/system.jinja`, SEEN).
- New text: "the Brief ... the build book (records of apps, screens, facts and rules)".
- Why: a reader that sees "Freeze" and "pack" will reason about a different object.
- Cost: prompt review and one mock test; no money.
- My decision:

### P-1303 · Final critic: ask for ten findings, not twenty-five
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 4 | apps of 60 screens and up | SUGGESTION | S | GUESS |
- Missing: a stated shorter target for the final critic, so the output fits.
- Old text: "At most 25 findings; the most serious first" (`calls/final_critic/system.jinja`, validate.py:8).
- New text: "Report the ten most serious findings. Keep the rest out."
- Why: a small model will overflow the cap and the portable schema, then fall back (INFERRED).
- Cost: fewer findings reach the user; no money.
- My decision:

### C-1301 · Model summary is written and never read
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 4 | every app | FIXED | S | SEEN |
- Missing: nothing; this is a cut.
- Proof: `port.py:163` and `port.py:272` set `summary`; `evidence.py:30-48` does not save it; no read in `agents/spec/src` (grep, SEEN).
- Harm: none; it wastes output tokens (up to 6000 and 7000 per call, SEEN) for nothing.
- Filled by: n/a.
- Simplest fix: remove "summary" from the structure and final output schemas, or save it in evidence if a G2 view needs it.
- Cost: saves output tokens; no question.
- My decision:

### C-1302 · Canary share below 1.0 for very large apps
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 4 | apps of 120 screens, if cost is a problem | AGENT 5 DECIDES | S | INFERRED |
- Missing: nothing. This is a cost choice.
- Proof: `spec-config.yaml:101` (`deep: 1.0`); `port.py:417-433` supports a sample by hash below 1.0 (SEEN). Sample run: 80 canaries.
- Harm: a canary sample misses a card's gap; a screen is not read by any reader.
- Filled by: the owner decides.
- Simplest fix: set the share in config.
- Cost: fewer calls, less coverage.
- My decision:

### I-1301 · Use the canary as agent 5's planning step
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 4 | every app | AGENT 5 DECIDES | M | SEEN |
- Missing: nothing; an idea.
- Proof: AGENT-HANDOFFS.md section 5b, "Good to know" (SEEN): the reader's answer shape could be agent 5's own planning step.
- Why it might matter: agent 5 would plan a screen in the same five parts the reader uses.
- How to find out: run the canary on one screen of a real book and compare its outline with what a builder does.
- My decision:

### I-1302 · Use a cheaper route for the canary
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 4 | apps of 60 screens and up | AGENT 5 DECIDES | S | GUESS |
- Missing: nothing; the canary already uses `fast` (canary/spec.py:25, SEEN).
- Why it might matter: the canary is the main cost (N calls). A cheaper route may be enough.
- How to find out: a measured run on one pack with two routes; compare blocking questions.
- My decision:

---

## Summary of counts (this note)

MUST: G-1301, G-1302, G-1303, B-1302 (4). WORTH IT: G-1304, G-1305, B-1301, P-1301, P-1302, P-1303, C-1301 (7). IDEA: C-1302, I-1301, I-1302 (3). Cuts: C-1301 (WORTH IT), C-1302 (IDEA).

Good parts to keep: the code-first checks, the single-writer rule (Verify proposes, Spec applies), the honest `checked_by` and `critic_vendor` labels, the round ledger, the mock and fallback for each call, and the canary per card, which is the closest thing to a dry run of agent 5.

NOT CHECKED: the `reverify` path in Spec; whether `ctx.flags` reach the evidence; the profile for each app size; the number of read files per card; the gateway repair retry count; the harness reading any Verify output.
