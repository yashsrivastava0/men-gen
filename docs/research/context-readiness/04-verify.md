# 04 · Verify

## Contents

1. What it does today
2. What is good
3. Gaps and why
4. What to cut
5. Better prompts
6. Optimisations
7. Finding IDs used

Short verdict: Verify is a checker that Spec calls on the pack path. It is not on the build book path. Agent 5 therefore gets a book that nothing has checked as a whole, except the book's own 20 checks. The checks that exist are sound and honest about who checked what. The gaps are wiring (Verify does not see the book), the cut into shared part and screen sheets, and repairs that never reach the writers. Nothing has run with a real model.

Note: **Verify is not on the build book path.** Spec returns the book context before it loads Verify, and no book lane calls it (see section 1).

Labels: SEEN means the line was opened. INFERRED means worked out from SEEN facts. GUESS means a guess. Proofs come from the Verify collector note (`notes/agent-4.md`). Finding blocks live in the notes; this file uses their IDs. Paths are relative to `/home/user/men-gen`.

## 1. What it does today

Verify is called only by Spec, through a port. It proposes; Spec applies.

| Item | What happens | Proof |
|---|---|---|
| Caller | Spec loads the port by entry point `mde.spec.verify`. Verify never imports Spec and never reads files | `agents/verify/pyproject.toml:15-16`; `packages/spec-core/src/mde_spec_core/verify_port.py:437-470`; `agents/spec/src/mde_spec_agent/service.py:974-978` (SEEN) |
| Book path | When the record has `book`, Spec returns before loading Verify. The code comment says "agent 4 is designed next" | `service.py:967-973` (SEEN) |
| Calls | Three kinds: structure critic (once), canary (one per task card, not W0), final critic (once). Routes: `standard`, `fast`, `standard` | `calls/structure_critic/spec.py:16-38`, `calls/canary/spec.py:16-36`, `calls/final_critic/spec.py:16-45` (SEEN) |
| Calls per deep run | N + 2 (N = cards). The sample has 80 cards, so about 82 calls (INFERRED) | `port.py` (SEEN) |
| Rounds | Structure and final critics open a round, at most 2 (`verify.max_llm_rounds: 2`) | `spec-config.yaml:102`; `verify_port.py:228` (SEEN) |
| Profiles | Only `deep` runs Verify. Canary share is 1.0 (every card) | `spec-config.yaml:100-101`; `verify_port.py:412-433` (SEEN) |
| Inputs | Pack graph, Brief, Spec's check report, research lines (up to 40), ledger, digest (up to 400 lines per kind) | `port.py:138-324`; `digest.py:17-18` (SEEN) |
| Output | One report: findings (classes A, B, C), patches, degraded nodes, canary results, differences from the Brief, `checked_by`, `critic_vendor` | `port.py:133-134`, `:328-346` (SEEN) |
| What is written | Spec writes `evidence/verify.json` (schema `spec.verify.v1`) and the manifest fields `checked_by` and `critic_vendor` | `evidence.py:12-18, 21-62` (SEEN) |
| Sample | 164 findings (151 B, 7 A, 6 C); 162 patches; 0 applied; 80 canary cards; 23 blocking questions; cost 0 (stand-in) | `docs/spec-agent/outputs/stand-in-2026-12-23/.../evidence/verify.json` (SEEN) |
| Apply | Class A: one pass (see B-1301). Class B and C: skipped, listed for the G2 page | `agents/spec/src/mde_spec_agent/run/verify_apply.py:68-90` (SEEN) |
| Offline tests | 58 passed in 9.36 seconds | Collector run (DID RUN) |

Not on the book path, in code (SEEN by grep): `service_book.py`, `lanes/book/`, `scripts/flow.py` have no `verify` call. Verify does not read `records.json` or `build/`.

## 2. What is good

- **Code first, model second.** Checks that code can judge are done by code. The model is asked only for what code cannot judge (`structure_critic/system.jinja`, SEEN).
- **One writer.** Verify proposes patches and Spec applies them. Nothing else edits the book (SEEN).
- **Honest labels.** `checked_by` is `["self_check", "verify"]` only when Verify ran, and `critic_vendor` says `same` or the vendor. Nothing claims an independence that did not happen (`evidence.py:12-18`, `port.py:108`, SEEN).
- **A round ledger.** The rounds used and the cost are kept (`port.py:102-123`).
- **Mock and fallback for each call.** The offline suite runs the real code path with no model call (SEEN).
- **The canary is a dry run.** A cold reader per task card says what it would build, what stops it and what it assumed. Those answers are kept in `evidence/verify.json` under `canaries` (`evidence.py:37`, SEEN). This is the closest thing in the repo to a test of agent 5's reading.

## 3. Gaps and why

Final levels are from the disprove pass (`notes/disprove-team.md`). Verify has no MUST after that pass. The collector had four.

### 3.1 WORTH IT

| ID | Gap | Why it is worth it | Filled by |
|---|---|---|---|
| G-1301 | Verify is not on the build book path. Spec returns the book context before Verify loads (`service.py:967-973`). The harm: agent 5 builds a book that nothing has checked as a whole. Example: SCR-011 (a customer submits a request) and the staff screen that answers it are not checked as a pair. | The quality gain is real. But the book's 20 checks and agent 5 cover most of it, and wiring costs about N + 2 calls | Agent 4: call `load_verify_port` in the book path, behind the same profile rule. Give it the book as input (a small adapter) |
| G-1302 | The step that cuts the checked whole into one shared part and one sheet per screen is not in Verify (grep for shared, divide and cut: no code hit). The doc `AGENT-DUTIES.md` section 6 describes it. | Agent 5 can group records by screen id itself, deterministically. The shared part is the part that keeps screens one product | Agent 4: a pure function that groups facts by app and screen, and checks "every fact appears once". No model call |
| G-1303 | Repairs for class B and C never reach the writers. `verify_apply.py:68-76` skips every such patch, with the note "a lane re-write or a decision". Sample: 149 B and 6 C patches, none applied. | Harm is one guessed empty state (for example "My bookings" with no words for an empty list). One call per degraded node fixes it | Agent 3 re-writes the node with the exact gap text, one call per degraded node, bounded by the existing one-repair rule (`repair.py:40-43`) |
| B-1302 | Degraded nodes from the apply step do not reach `evidence/verify.json`. The evidence list holds only refused blockers, and an empty list for charged patches is expected. The gap is the apply step's degraded nodes: they go to Spec flags (`service.py:1181-1183`), not to the evidence (`evidence.py:36`). Cause: INFERRED. | The G2 page can say nothing is degraded while a screen failed its check (for example SCR-011 with no staff answer). The harm is smaller than first written | Agent 3: merge `applied.degraded_nodes` into the evidence list |
| B-1301 | Class A repair runs one pass only. In `verify_apply.py:81-90` a failed patch goes to `skipped` and is never added to `still`, so the loop ends after pass 1. Sample: `class_a_passes: 1`, 7 patches, 0 applied. | A fix that needs a second pass is skipped and the wrong text stays. Fix is one line | Spec: append the failed patch to `still` (line 88) |
| G-1304 | No walk of the main paths from screen to screen. Code has reachability checks, not a path walk (INFERRED). | A path that ends in a dead end is reported as "a screen with no exit", not as a broken path | Agent 4: a graph walk per flow; list the flows that stop short. No call |
| G-1305 | Only the deep profile runs Verify. Which profile a 20, 60 or 120 screen app gets is not checked (`spec-config.yaml:100`, `verify_port.py:412-414`). | A 60-screen app on standard gets no critic and shows `checked_by: [self_check]`. That is honest but weak | Ask the owner once, or assume deep for 20 and above and show it for approval. Set in config |
| P-1301 | Canary acceptance coverage is matched by copied text (`digest.py:45-66`). A paraphrase becomes "not judged by the reader", which is never satisfiable (`port.py:86`). | Real coverage turns into noise. Fix is a prompt line | Agent 4: prompt change (section 5) |
| P-1302 | The three prompts speak of "pack", "frozen structure" and "task card". A reader of the build book would reason about a different object. | Only matters if G-1301 is done | Agent 4: prompt change (section 5) |
| P-1303 | The final critic is asked for up to 25 findings and 30 differences. A small model will overflow the cap and the portable schema, then fall back (INFERRED). | Fallback runs and the findings are lost | Agent 4: prompt change (section 5) |
| C-1301 | The model's `summary` is set on the report and never saved or read (`port.py:163, 272`; `evidence.py:30-48`). It costs up to 6,000 and 7,000 output tokens per call. | Wasted output | Remove from the schemas, or save it if a G2 view needs it |

### 3.2 IDEA

| ID | Idea |
|---|---|
| C-1302 | Canary share below 1.0 for apps of 120 screens, if cost is a problem (a sample by hash exists in `port.py:417-433`) |
| I-1301 | Use the canary's five-part answer as agent 5's own planning step |
| I-1302 | A cheaper route for the canary (it already uses `fast`; a measured run with two routes would settle it) |

## 4. What to cut

| ID | What the next agent never reads | Decision |
|---|---|---|
| C-1301 | The model `summary` for structure and final critics. Written, never saved, never read. | WORTH IT: remove it from the output schemas |
| C-1302 | Canary cards beyond the share (the share is 1.0 today) | IDEA: owner's cost call |
| — | Canary outline beyond 40 lines and blocking questions beyond 12 are cut silently (`port.py:201-202`) | Not a cut. Make it visible (see B-1302 and P-1301) |
| — | Research lines beyond 40 (`port.py:47`) | Keep the cap; it is a prompt size guard |

## 5. Better prompts

### P-1301 · Canary: criteria by number

File: `agents/verify/src/mde_verify_agent/calls/canary/user.jinja`, line 20.

- Old text: "Return the outline, the blocking questions, the assumptions and the coverage of every criterion."
- New text: "Return the outline, the blocking questions, the assumptions, and for every criterion its number (C1, C2 and so on) with your judgement. Do not copy the criterion text."

The mapping code (`digest.py:45-66`) stays as a fallback. Cost: none in money.

### P-1302 · Structure critic: the build book, not the pack

File: `agents/verify/src/mde_verify_agent/calls/structure_critic/system.jinja`, line 1.

- Old text: "You compare the approved Brief (what the person asked for) with the frozen structure (apps, roles, modules, entities and their statuses, screens with their exits, flows, rules)."
- New text: "You compare the approved Brief (what the person asked for) with the build book (the records of apps, screens, facts and rules)."

The collector note says the final critic and canary prompts use the same words ("pack", "Freeze", "task card"); change all three together, and only together with G-1301, or a reader sees a vocabulary it does not have.

### P-1303 · Final critic: ten findings

File: `agents/verify/src/mde_verify_agent/calls/final_critic/system.jinja`, line 13.

- Old text: "2. At most 25 findings; the most serious first. Report nothing you are not sure of. Empty lists are valid answers."
- New text: "2. Report the ten most serious findings and keep the rest out. Report nothing you are not sure of. Empty lists are valid answers."

The validator keeps its cap of 25 (`calls/final_critic/validate.py:8`). Ten is well inside it.

## 6. Optimisations

| Item | What to do | Why | Ref |
|---|---|---|---|
| Wiring cost | Start with one structure critic and the canary on one screen, then the final critic | Shows the cost per call before N + 2 calls are made | G-1301 |
| Summary | Remove the unused summary | Output tokens down on every critic call | C-1301 |
| Final critic output | Ten findings, not 25 | Fits the output cap and the portable schema | P-1303 |
| Profile | Set the profile in config, and test three sizes | No code change to choose | G-1305 |
| Canary share | Keep 1.0 until the cost is measured | Share below 1.0 misses a card's gap | C-1302 |

Cost of the Verify side of the fix: about N + 2 model calls per deep run (N = task cards; 82 for the 80-card sample). Money is not known: no price was checked (the cost of a run stays unmeasured). Time: up to 82 calls in one run. Questions to the owner: one (the profile for each size). Context: each canary call sees only its own card.

## 7. Finding IDs used

| ID | Level | Section |
|---|---|---|
| G-1301 | WORTH IT (lowered from MUST; Spec side is G-1204) | 3.1 |
| G-1302 | WORTH IT (lowered from MUST) | 3.1 |
| G-1303 | WORTH IT (lowered from MUST) | 3.1 |
| B-1302 | WORTH IT (lowered from MUST; harm reworded) | 3.1 |
| B-1301 | WORTH IT | 3.1 |
| G-1304 | WORTH IT | 3.1 |
| G-1305 | WORTH IT | 3.1 |
| P-1301 | WORTH IT | 3.1, 5 |
| P-1302 | WORTH IT | 3.1, 5 |
| P-1303 | WORTH IT | 3.1, 5 |
| C-1301 | WORTH IT (cut) | 3.1, 4 |
| C-1302 | IDEA (cut) | 3.2, 4 |
| I-1301 | IDEA | 3.2 |
| I-1302 | IDEA | 3.2 |

Count for this file: MUST 0 (four collector MUSTs were lowered: G-1301, G-1302, G-1303, B-1302). WORTH IT 10. IDEA 3. Cuts: C-1301 (WORTH IT) and C-1302 (IDEA).

Not checked for this file: the `reverify` path in Spec (whether it is saved); whether the Spec flags reach the evidence; the profile chosen for each app size; the number of read files per card; the gateway repair retry count; any use of Verify output by the harness (none found); the three prompts' full text beyond the lines quoted; a real model's answers (nothing run, by rule).
