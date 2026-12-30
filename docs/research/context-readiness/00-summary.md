# 00 · Summary

Short answer: agents 1 to 4 give agent 5 enough for 20 screens only with fixes, not yet for 60 with confidence, and not at all for 120. Nothing was run with a real model.

## Contents

1. Verdict
2. Scorecard
3. The ten biggest MUSTs
4. What to fix before testing
5. Table of all MUSTs

## 1. Verdict

| Screens | Answer | Reason |
|---|---|---|
| 20 | partly | The MUSTs that block it are small fixes (B-1402, B-1401, G-1002, B-3001, B-3202). None is tested with a real model. |
| 60 | partly | 60 is exactly the cap (`book-limits.yaml:17`, harness B5 blocks only above 60). The MUSTs apply, and G-1201 says the main screen sheet does not fit one worker. |
| 120 | no | Spec refuses above 60 (G-1202, `sorting.py:16-21`). No area split exists. Intake blocks above 60 (B-1403). |

## 2. Scorecard

| Area | Grade | ID | Why |
|---|---|---|---|
| Agent 1 Compass | THIN | G-2201 | Asks well on the talk. Money rules and payment model are not asked. |
| Agent 2 Research | GOOD | B-1102 | Book shape is sound. Not tested live. Cast calls not marked untrusted (fix before any live run). |
| Agent 3 Spec | THIN | G-1202 | Refuses above 60. Choice values and role topics are lost (B-3202, B-3001). |
| Agent 4 Verify | MISSING | G-1301 | Not on the book path. Not started by `scripts/flow.py`. |
| Agent 5 reads | THIN | B-1401 | Drops a font group. Hash rule cannot match (B-1402). |
| Global sheet | THIN | G-1203 | No agreed reading path between Spec and agent 5. |
| Screen sheet | THIN | G-1201 | Main screen sheet does not fit one worker. |
| Words | THIN | G-3403 | No plural forms for counts. |
| Look | THIN | B-1401 | Font groups lost. Motion and icons not decided (G-1004). |
| Data and logic | THIN | B-3202 | Choice values lost. Row-level access is prose only (G-3204). |
| Accounts and money | MISSING | G-2201 | No pay rule when a price is named. Payment model not asked (G-3303, same question). |
| Trust and scale | MISSING | G-3501 | Personal data not marked. Above 60 screens cannot be built (G-1202). |

## 3. The ten biggest MUSTs

1. **B-1402 · Hash check cannot match the Spec run.** No real book passes intake, so no build starts.
2. **G-1202 and B-1403 · Above 60 screens.** Spec refuses above 60 and intake blocks above 60. A 120-screen app cannot be built today.
3. **B-1401 · Chosen look loses its second font group.** Every look of the sample has two groups. A card can get the wrong face and nothing reports it.
4. **G-1002 · Pretend world dropped.** Sample people and places exist in the package. Without them, two screens show different people for one account.
5. **B-3202 and P-3203 · Choice values lost.** A filter becomes a typed box. Typos are accepted and state screens cannot show state words.
6. **G-3204 · Row-level access unread.** Without a readable row rule, "My orders" can show every customer's orders.
7. **B-3001 · Role topic lost.** "Never sees member bank details" reads as "sees". The admin list shows the bank field.
8. **B-3301 · In-app message channel fails intake.** One name mismatch stops the whole build for any app with an in-app message.
9. **G-3501 and P-3502 · Personal data unmarked.** One member's email can show to every other member.
10. **G-3504 · No account deletion or export.** Any app with accounts lacks the operations a store expects. Store rules are not checked here.

Next in line: B-3302 (store-policy mapping), B-3303 (reminder timing), and G-2201 with G-3303 (payment model, one question).

## 4. What to fix before testing

Facts the lead confirmed (SEEN):

- Verify is not on the build book path. `agents/spec/src/mde_spec_agent/service.py:967-973` returns the book before `load_verify_port` at line 974 (G-1301).
- `scripts/flow.py` does not start Verify. It starts compass, research, spec and web (`scripts/flow.py:41`, `:86-111`).
- Research needs one search key. Collector 2 reports Keenable works without a key (reported, not re-checked).

Fix list, smallest first:

1. Add the role topic to the Spec role line (B-3001, S).
2. Fix the in-app message channel name so intake passes (B-3301, S).
3. Keep every font group in the look model and check each group (B-1401, S, harness).
4. Carry the sample people and places into the reader (G-1002, S).
5. Keep choice values and point choice inputs to them (B-3202 and P-3203, S).
6. Name the approved hash and test it on one real run folder (B-1402, S to M).
7. Build one test book above 8 screens (G-1403, test artefact).
8. Put Verify on the book path (G-1301, M, WORTH IT).
9. For 120 screens, Spec needs area books that share one backbone (G-1202, L). Raise the harness limit (B-1403) only after that.

## 5. Table of all MUSTs

The final level of each is in `notes/disprove-team.md`.

| ID | Short title | Agent | Final level | My call |
|---|---|---|---|---|
| G-1002 | Pretend world dropped | 3 (reader), 1 (emits) | MUST | |
| G-1202 | Above 60 screens Spec refuses; 120 impossible | 3 | MUST | |
| B-3001 | Role lines lose their topic | 3 and 5 | MUST | |
| G-3204 | Row-level access is prose agent 5 never reads | 3 and 5 | MUST | |
| B-3202 | Choice inputs lose their values | 3 and 5 | MUST | |
| P-3203 | Choice inputs must point to their values | 3 | MUST | |
| B-3301 | In-app message channel fails intake | 3 and 5 | MUST | |
| B-3302 | Store-policy facts unmapped; premium as card form | 3 | MUST | |
| B-3303 | Reminder timing never reaches the worker | 3 and 5 | MUST | |
| G-3303 | Payment model not asked | 1 | MUST | |
| G-3501 | Personal, health and money data not marked | 1 to 3 | MUST | |
| G-3504 | Export and account deletion missing | 1 to 3 | MUST | |
| P-3502 | Spec: flag personal fields; add account operations | 3 | MUST | |
| G-2201 | Money rules missing when a price is named | 1 | MUST | |
| B-1401 | Chosen look loses its second font group | 5 | MUST | |
| B-1402 | Book hash check cannot match the Spec run | 3 and 5 | MUST | |
| B-1403 | Book over 60 screens blocked at intake | 5 (owner sets the number) | MUST | |

Counts after the second disprover pass (56 candidates): MUST 17, WORTH IT 38, IDEA 1.
