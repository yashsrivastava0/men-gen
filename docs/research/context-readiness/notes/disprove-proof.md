# Disprove pass: every MUST in the lens and agent notes

Contents
1. Method and caveats
2. Table of 56 MUST findings
3. Counts
4. What could not be verified
5. Line corrections found along the way

## 1. Method and caveats

- Scope: every finding with level MUST in `notes/*.md`, including rows in summary tables. The same finding often appears in two notes. I counted each ID once. Result: 56 unique IDs.
- For each one I opened the cited proof (path:line or record) and checked it against the code or sample. The verdict is CONFIRMED, WEAKER (claim too strong), DISPROVED (proof wrong) or NOT VERIFIED (I did not open the proof or the sample).
- Caveat on samples (SEEN). Every book in `docs/spec-agent/outputs/` is marked STAND-IN with cost 0.0000 (`docs/spec-agent/outputs/README.md:9-13`). `stand-in-2026-12-31/gym-classes/make_book.py` is a hand-written writer. So a sample shows what the stand-in path writes, not what a real model writes. Any claim that a writer "did not comply" with a prompt is not shown by these samples. I marked those WEAKER.
- No model was called. No `.env` was opened. No code was changed.
- DISPROVED is zero. No proof was plainly wrong. Several harms were overstated, and several prompt fixes already exist in the schema or prompt text.

## 2. Table of 56 MUST findings

Level column = my suggested new level. "MUST*" means MUST only for the apps named in the original "Needed by".

| ID | Original claim (short) | Verdict | My proof (path:line I opened) | Suggested level |
|---|---|---|---|---|
| G-1002 | Pretend world dropped by next agents | WEAKER | `agents/compass/src/mde_compass/domain/package.py:457` (field exists); `packages/compass-intake/src/mde_compass_intake/book_package.py` has no `pretend` (grep); `agents/spec/src/mde_spec_agent/lanes/book/pretend_data/system.jinja:11` already ties sample records together (same number for linked records, one date) | WORTH IT |
| G-1004 | Look has no motion, icons, type, status colours | WEAKER | Spec look lane has fonts, icons, motion, spacing, states: `agents/spec/src/mde_spec_agent/lanes/book/look/schema.py:120-146`. No status colours anywhere (grep `warning|error|success` in that schema: 0). Compass `LookPart` lacks them: `package.py:321-338` | WORTH IT (status colours only) |
| P-1003 | Compass look prompt must pick presets | WEAKER | `agents/compass/src/mde_compass/calls/propose_look/system.jinja` has no motion, icon, font or status words (grep: 0). But the Spec look lane decides these (see G-1004). Gap is only status colours | WORTH IT |
| B-1102 | Cast call not marked untrusted | WEAKER | `agents/research/src/mde_research_agent/calls/book/cast.py` SPEC has no `untrusted_inputs` (seen 188-205). Gateway rule: `packages/llm-gateway/src/mde_llm_gateway/render.py:71-73`. The cast SPEC has no tools, so the harm is a wrong choice, not an action. Rule 5 breach is still real | WORTH IT (one line; a hard-rule fix for the owner) |
| G-1201 | Main screen sheets too big for one worker | CONFIRMED | `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/build/plan.json`: W22 (SCR-001, left_out other layouts), W23 (paths), W26-W29; `works/screens/SCR-003.md` 69,376 bytes, SCR-001 68,340 | MUST |
| G-1202 | Above 60 screens refused; 120 impossible | CONFIRMED | `packages/spec-core/src/mde_spec_core/data/book-limits.yaml:17`; refusal at `agents/spec/src/mde_spec_agent/lanes/book/sorting.py:40-45` (proof said 16-21: wrong lines). `area_screens_max` (yaml:18) is defined in `packages/spec-core/src/mde_spec_core/book/limits.py:80` and not read elsewhere (grep) | MUST if 120 is in scope; else WORTH IT |
| G-1203 | No reading path between Spec and agent 5 | CONFIRMED | `harness/src/intake/read-book.ts:18,26` reads `records.json`; `harness/src/context/group-block.ts:70-75`; grep for `portions`, `plan.json`, `chosen.json` in `harness/src`: no hit (only a LICENSE line) | AGENT 5 DECIDES (keep MUST) |
| G-1301 | Verify not on the book path | CONFIRMED | `agents/spec/src/mde_spec_agent/service.py:967-972`: `if rec.get("book"): return ctx` with the comment "the pack's verification does not know the book; agent 4 is designed next" | MUST |
| G-1302 | Cut into shared part and screen sheets not in Verify | CONFIRMED | `agents/verify/src/mde_verify_agent/` has no split or divide step (grep for shared, divide, cut: hits only in unrelated text such as `calls/canary/analyse.py:72`) | MUST |
| G-1303 | Repairs for class B and C never reach the lanes | CONFIRMED | `agents/spec/src/mde_spec_agent/run/verify_apply.py:66-76`: every class B or C patch is skipped with "a lane re-write or a decision" | MUST |
| B-1302 | Degraded nodes missing from evidence | WEAKER | Evidence is written from the verify report: `agents/verify/src/mde_verify_agent/evidence.py:36`, set in `port.py:314-341` by `plan_patches` (`repair.py:19-55`). That list holds only refused B or C blockers. The sample's 162 patches (`stand-in-2026-12-23/run_01MAGYZRT0MW2MSN0MFMDSYR3C/evidence/verify.json`, measured 162, not 155) were charged, not refused, so an empty list is expected. The apply-step list (`verify_apply.py:75-76`) goes to Spec flags only (`service.py:1182-1183`). So the two lists differ by design. The harm is real but smaller than the claim | WORTH IT |
| B-1401 | Chosen look loses its second font group | CONFIRMED | `harness/src/intake/convert/look.ts:23` uses `l.fonts[0]?.uses` only; `harness/src/intake/checks/fonts.ts:12` checks group 0 only | MUST |
| B-1402 | Book hash check cannot match what Spec writes | WEAKER | Mechanics confirmed: `harness/src/intake/read-book.ts:53-61` reads only `package_hash` from run.json; `hashOf` at :63-70. "No approved book ever passes" is not shown: one sample only, and I did not recompute the hash. Cause unknown | MUST (test it; reword the harm) |
| B-1403 | Book over 60 screens blocked at phase 0 | CONFIRMED | `harness/config/settings.yaml:56` (`screens_max: 60`); `harness/src/intake/checks/source.ts:41` | MUST if 120 in scope |
| G-1403 | No test book bigger than 8 screens | NOT VERIFIED | Sample counts (7 and 8) not reopened by me. I did not list the other folders | WORTH IT (as a test task, not a product gap) |
| B-4001 | 264 package lines flagged "in no record" | CONFIRMED | `packages/spec-core/src/mde_spec_core/book/checks_base.py:85-106` (`every_line`); chain output `/tmp/claude-0/s/215596029020/scratchpad/chain/book-show.out` has 264 FLG lines (counted) | MUST |
| G-4001 | Chain never run with a real Research book | CONFIRMED | `scratchpad/chain/bench-run.out` line 2: `research: none`; `.cache/flow/research.log` line 1: `TEST FAKE` | MUST (before the morning test) |
| G-4003 | Harness estimate 3x to 6x the live ceiling | WEAKER | Text confirmed: `scratchpad/chain/harness-check.out` last line, USD 43.33, "Estimate (a guess)". But the harness's own build cap is USD 60 (`harness/config/settings.yaml:budget`), so the agent's number is not a cap. The conflict with CLAUDE.md rule 3 (USD 8 total) is real and is an owner decision | WORTH IT (cost guard) + owner note on rule 3 |
| B-3001 | Role lines lose their topic | CONFIRMED | `packages/spec-core/src/mde_spec_core/book/base.py:44-47` (`Line.topic`); `harness/src/intake/convert/app-facts.ts:32` drops topic (proof said 33: line 32 is right); `harness/src/context/app-block.ts:32` prints `who` | MUST |
| B-3002 | Main places cut to five with no note | CONFIRMED | `agents/spec/src/mde_spec_agent/lanes/book/backbone_ways.py:288` slices with no note; `packages/spec-core/src/mde_spec_core/data/book-limits.yaml:19`; `harness/src/generators/app/places.ts:6,31-34` throws for more than five | MUST |
| G-3101 | Icons have no style and no count rule | CONFIRMED | `agents/spec/src/mde_spec_agent/lanes/book/look/system.jinja`: 0 mentions of "icon" (grep); harness has no icon library (grep lucide, phosphor, vector-icons, material-symbols: 0) | MUST |
| P-3103 | Look prompt gives layouts and ban lists | CONFIRMED | `lanes/book/look/system.jinja:44-46` (places the first screen, phone sizes), `:52` (points and line widths) | MUST (ties agent 5's hands, which the owner forbids) |
| G-2201 | Money rules missing when brief names a price | NOT VERIFIED | Sample record `GYM works[SCR-003].first_question` not reopened | WORTH IT until checked |
| G-2204 | Currency still open at build time | NOT VERIFIED | Sample `MB open_points` and `decisions[DEC-020]` not reopened. The START.md sign rule not opened | MUST for money apps, once checked |
| G-2101 | No first-load state for a list | NOT VERIFIED | Sample `works/screens/SCR-001.md:249-` not reopened | MUST if checked |
| G-2104 | No period control for dated list | NOT VERIFIED | Sample `works[1].parts` not reopened | MUST for booking apps, once checked |
| B-2101 | Full class does not reload the list | NOT VERIFIED | Harness passes `reloads` through (`harness/src/generators/data/calls.ts:107`, seen). The empty `reloads` is in a stand-in sample, not reopened | WORTH IT |
| B-2102 | Filter memory: two texts disagree | NOT VERIFIED | Sample `screen_looks[1].layouts[0].remembered_for` not reopened | WORTH IT |
| B-2103 | "Open class" as row tap and button | NOT VERIFIED | Sample `works[1].actions` not reopened | WORTH IT |
| B-2001 | Box by Box first screen contradicts | CONFIRMED | `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/records.json`: `people[0]` ROL-001 `first_screen` = SCR-006; `routes` SCR-001 `from_outside` = ["first opening"] | MUST |
| G-3201 | No time zone for times compared with now | WEAKER | Spec prompt already says it: `lanes/book/things/system.jinja:8` ("moment is a point in time and has a time zone"). The GC sample is hand-written (make_book.py). Gap is only checking | WORTH IT |
| G-3202 | Money display has no single source | CONFIRMED | No reader of `currency_decimals` in `harness/src` (grep: 0); `harness/src/intake/convert/app-facts.ts:21` takes currency from the answers | MUST for money apps |
| G-3203 | Two people writing one record: no rule | NOT VERIFIED | Sample `errors` and `last_changed_at` not reopened. Operations prompt not opened | MUST for shared-record apps, once checked |
| G-3204 | Row-level access never read by agent 5 | CONFIRMED | `harness/src/context/records.ts:89-98` (`thingLine`) prints fields and states, not `whose`; `agents/spec/src/mde_spec_agent/lanes/book/things/schema.py:33` asks for `whose` | MUST for multi-role apps |
| G-3209 | Sample data: empty, full, broken sets missing | WEAKER | Spec's own pretend lane asks for typical, full and broken sets: `lanes/book/pretend_data/schema.py` (Literal set), `system.jinja:7`. The missing sets are in the hand-written GC sample only | WORTH IT |
| B-3201 | Intake asks for currency the book holds | WEAKER | Intake asks when `money && !answers.currency`: `harness/src/intake/report.ts:9-10`. A currency row appears only in a pretend record (sample). The book has no currency field I could find | WORTH IT |
| B-3202 | Choice inputs lose values | CONFIRMED | `harness/src/intake/convert/calls.ts:46-51` (`choicesOf` returns [] on an empty ref); GC sample refs empty (sample, stand-in) | MUST |
| B-3203 | States with no way in pass checks | WEAKER | The rule exists: `lanes/book/things/system.jinja:19` ("Every state needs a way in"). The harness has no state check (grep in `harness/src/checks` and `harness/src/intake/checks`). The "writer did not comply" part rests on the hand-written GC sample | WORTH IT (add a check) |
| P-3201 | Writes must name old lists and double-tap rule | WEAKER | Field already exists with description: `lanes/book/operations/schema.py:46` (`second_call`), `:50` (`reloads`: "names of server calls whose answer is old afterwards"). `operations/requests.jinja:9` already says "what is old afterwards" | WORTH IT (one sentence: name the list even when the screen is closed) |
| P-3203 | Choice inputs must point to their values | WEAKER | `InRow.ref` exists with a description (`operations/schema.py`, `ref:` line). The missing rule is only "a choice without a ref is not allowed" | WORTH IT (one sentence) |
| G-3301 | Contacts, calendar, biometrics have no path | CONFIRMED | `harness/template/runtime/api-sheet.txt:66-73` ("calendar, biometrics, awake: not in the template"); `packages/spec-core/src/mde_spec_core/data/platform/capability_sheet.yaml:78` lists biometrics | MUST for apps that ask for them |
| G-3303 | Payment model not asked (renewal, cancel, restore) | WEAKER | `agents/compass/src/mde_compass/catalog/slots.yaml:123` asks how the app earns money; `catalog/families.yaml:70` lists subscription. The store-split and renewal questions are missing, as claimed, but a payment question exists | WORTH IT |
| B-3301 | In-app messages fail intake (name mismatch) | CONFIRMED | `agents/spec/src/mde_spec_agent/lanes/book/side_messages.py:30` maps `inside_app` to "inside the app"; `harness/template/runtime/capabilities.json:20` lists "in the app", "in_app", "inbox" only; `harness/src/intake/checks/machine.ts:99` compares exact names. Not traced to the final string written to `messages.channel` | MUST for apps with in-app messages |
| B-3302 | Store-policy facts mostly unset | CONFIRMED | `agents/spec/src/mde_spec_agent/views/g2.py:286-289` (a fact with no mapping counts as false); `packages/spec-core/src/mde_spec_core/data/policy/store_policy_sheet.yaml:80` and `:236` hold the POL ids | MUST for apps with the named features |
| B-3303 | Reminder timing never reaches the worker | CONFIRMED | `harness/src/context/group-block.ts:42-47` (`forArea` passes calls and rules that name them); the timing lives in `messages[]` MSG-002 (sample) | MUST for apps with timed messages |
| B-3304 | Refused camera or notification has no fallback | NOT VERIFIED | `harness/src/generators/data/facts.ts:18,49-52` not opened | WORTH IT until checked |
| G-3401 | Right-to-left not carried into the build | CONFIRMED | `agents/compass/src/mde_compass/catalog/slots.yaml:1341` asks for right-to-left; `agents/spec/src/mde_spec_agent/lanes/book/side_words.py:20-21` uses direction in one line; no reader in `harness/src` | MUST* (RTL apps only) |
| G-3403 | Plural forms missing for every count | CONFIRMED | `harness/src/generators/app/words.ts:48` (FORM regex with zero, one, two, few, many, other) and `:54-68` (plural keys). Nothing feeds it: sample has 0 plural keys (sample) | MUST |
| P-3401 | Words prompt: plural forms | CONFIRMED | `agents/spec/src/mde_spec_agent/lanes/book/words/system.jinja`: no plural rule (grep for plural: 0 hits) | MUST (with G-3403) |
| G-3501 | Personal, health, money data not marked | CONFIRMED | `harness/src/intake/book-schema.ts`: no sensitivity key (grep: 0). Compass asks it: `catalog/slots.yaml:1626` | MUST for apps with accounts |
| G-3502 | Children's data: no answer option | CONFIRMED | `catalog/slots.yaml:1598-1625`: `value_schema.options` = personal_ids, health, financial, none (no children). The question text mentions children | MUST* (apps for children) |
| G-3504 | Export and account deletion missing | CONFIRMED | `packages/spec-core/src/mde_spec_core/data/book-limits.yaml` has no delete or export (grep: 0). Sample OPR list has none | MUST for apps with accounts |
| G-3505 | Report and block of user content missing | CONFIRMED | `agents/compass/src/mde_compass/catalog/frames/`: no report or block (grep: 0) | MUST* (apps with user posts or messages) |
| G-3507 | Admin and approval places not named | NOT VERIFIED | `harness/src/context/calls.ts:21` and `app-wide.ts:70` not opened. Frame 06 and 11 questions exist (not re-read) | WORTH IT until checked |
| P-3502 | Spec: flag personal fields | NOT VERIFIED | Spec prompts not opened; the proof is a list of other IDs | WORTH IT (fold into G-3501) |
| P-3504 | Compass sensitive-data question: add children | CONFIRMED | Same enum as G-3502 (`slots.yaml:1598-1625`) | MERGE into G-3502 |

## 3. Counts

| Verdict | Count | IDs |
|---|---|---|
| Checked (unique MUST IDs) | 56 | all in table |
| CONFIRMED | 30 | G-1201, G-1202, G-1203, G-1301, G-1302, G-1303, B-1401, B-1403, B-4001, G-4001, B-3001, B-3002, G-3101, P-3103, B-2001, G-3202, B-3202, G-3204, G-3301, B-3301, B-3302, B-3303, G-3401, G-3403, P-3401, G-3501, G-3502, G-3504, G-3505, P-3504 |
| WEAKER | 14 | G-1002, G-1004, P-1003, B-1102, B-1402, B-1302, G-3201, G-3209, B-3201, B-3203, P-3201, P-3203, G-3303, G-4003 |
| DISPROVED | 0 | none. No proof was plainly wrong |
| NOT VERIFIED | 12 | G-1403, G-2201, G-2204, G-2101, G-2104, B-2101, B-2102, B-2103, G-3203, G-3507, P-3502, B-3304 |

Level changes I suggest (the "would a real team need it" test):
- MUST that should drop to WORTH IT: G-1002, G-1004 (partly), P-1003, B-1102, B-1302, G-3201, G-3209, B-3201, B-3203, P-3201, P-3203, G-3303, G-4003, G-1403, B-3304 (after check).
- MUST that depend on scope: G-1202, B-1403 (120 screens only), G-3502 (children's apps), G-3505 (community apps), G-3401 (RTL apps), G-3203 (shared-record apps).
- Merge: P-3504 into G-3502; P-3502 into G-3501.

## 4. What could not be verified

- G-1403: I did not count the other folders in `docs/spec-agent/outputs/`. The claim "no book bigger than 8 screens" is unchecked for those folders.
- G-2201, G-2204, G-2101, G-2104, B-2101, B-2102, B-2103: the proofs are sample records (GYM, MB, Book C). I did not open those records. The note does not say which folder "Book C" is.
- G-3203: the proof relies on sample `errors` and `last_changed_at`. I did not open them. Operations prompt not read.
- G-3507: `harness/src/context/calls.ts:21` and `app-wide.ts:70` not opened.
- P-3502: the Spec prompts were not opened.
- B-3304: `harness/src/generators/data/facts.ts` not opened.
- Nothing is DISPROVED. But most SEEN sample findings come from STAND-IN writers. The true output of a real model is unknown until the morning test (see `09-morning-test.md`).

## 5. Line corrections found along the way

| Note | Cited | Actual |
|---|---|---|
| agent-3 G-1202 | `sorting.py:16-21` | `sorting.py:40-45` |
| agent-1 G-1002 | `domain/package.py:457` | correct |
| lens-a B-3001 | `app-facts.ts:33` | `app-facts.ts:32` |
| agent-4 B-1302 | "155 class B and C patches" | the sample's verify.json has 162 patches in total; I did not split them into B, C and A |
| agent-4 B-1302 | `port.py:341` and `evidence.py:36` | correct (`port.py:314-341`, `evidence.py:36`) |
| agent-5 B-1402 | `read-book.ts:55-63` | `read-book.ts:53-61` (expected) and `:63-70` (hashOf) |
| G-1201 | `build/plan.json` path | the sample is under `run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/build/` |
