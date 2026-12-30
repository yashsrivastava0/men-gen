# Disprover two: does a real team need each MUST?

Contents
1. Method
2. Verdict table (all 56 MUST rows)
3. Counts
4. The ten MUSTs that matter most
5. What I did not check

## 1. Method

Each MUST got three tests from the brief:
- (1) Is the harm real for a typical app of 20, 60 or 120 screens, or only for a rare shape?
- (2) Is the fix cheaper than the harm?
- (3) Can agent 5 handle it itself, with no change upstream?

If (3) is yes, or the shape is rare, the MUST goes to WORTH IT. If the fix is only a visible-quality gain, it goes to WORTH IT. If it is a guess or a test artefact, it goes to IDEA.

I judged from the Missing, Harm, Simplest fix and Cost lines of each finding. I did not re-open the code for each one. Where a finding says SEEN, I took its proof as given.

## 2. Verdict table

Verdicts: KEEP MUST, to WORTH IT, to IDEA, DROP.

| ID | Claim | Verdict | Reason |
|---|---|---|---|
| G-1002 | Pretend world (sample people, places, prices) is dropped by the Spec reader | KEEP MUST | The fact already exists in the package and is dropped; one field fixes every screen's sample data |
| G-1004 | Look does not decide motion, icons, type, status colours, empty states | to WORTH IT | Agent 5 can pick one set per app in its global sheet; the upstream preset is better, not needed to build |
| P-1003 | Look prompt must pick presets for G-1004 | to WORTH IT | Follows G-1004 |
| B-1102 | Cast calls not marked untrusted | to WORTH IT | Rule 5 breach and must be fixed before any live run, but it changes which app is researched, not whether screens build |
| G-1201 | Main screen sheet does not fit one worker | to WORTH IT | Real only if agent 5 reads the portions; the fix follows the G-1203 decision |
| G-1202 | Above 60 screens Spec refuses; 120 impossible | KEEP MUST | The owner asks for 120; no workaround in agent 5 gets a 120-screen book past intake |
| G-1203 | No agreed reading path between Spec and agent 5 | to WORTH IT | A decision agent 5 makes itself; no upstream change needed to decide |
| G-1301 | Verify is not on the build book path | to WORTH IT | Costs about N+2 calls; the quality gain is real, but agent 5 and the Spec validators cover most of it |
| G-1302 | Cut into shared part and screen sheets is not in Verify | to WORTH IT | Agent 5 can group records by screen id itself, deterministically |
| G-1303 | Repairs for thin or wrong content never reach the lanes | to WORTH IT | Harm is one guessed empty state; repair costs one call per degraded node; quality, not blocking |
| B-1302 | Degraded nodes missing from the evidence file | to WORTH IT | Visibility for the reviewer only; the content gap is G-1303; one-line fix |
| B-4001 | 264 package lines flagged "in no record" and passed as open points | to WORTH IT | Agent 5 can list only the lines the book uses; the risk is spurious questions to the user |
| G-4001 | Chain never run with a real Research book | to WORTH IT | A test to run in the morning, not a product gap |
| G-4003 | Harness cost estimate 3x to 6x the owner ceiling | to IDEA | Agent 5's own estimate, labelled a guess; the cap is agent 5's design, not agents 1 to 4 |
| B-3001 | Role lines lose their topic, so "never sees" reads as a fact | KEEP MUST | Admin screen shows the member bank field; any app with two roles; one-line fix |
| B-3002 | Main places cut to five with no note | to WORTH IT | Agent 5 can see the dropped screens in the records and add the routes itself |
| G-3101 | Icons have no style and no count rule | to WORTH IT | Agent 5 sets one icon style in its global sheet; the upstream field is better, not needed |
| P-3103 | Look prompt asks for placed layouts and ban lists | to WORTH IT | Quality of the look; a prompt change, not a build blocker |
| G-3201 | No time zone for times compared with now | to WORTH IT | Real only when the phone and the place differ (travel, remote gym); assume the place zone and show it |
| G-3202 | Money display: currency and decimals have no single source | to WORTH IT | Agent 5 can read one money record and set one format itself; the risk is in money apps only |
| G-3203 | Two people at once: no rule for shared records | to WORTH IT | Real for booking apps; agent 5 can design the check; one sentence upstream helps |
| G-3204 | Row-level access is prose agent 5 never reads | KEEP MUST | Every customer would see all orders; agent 5 does not read this prose, so only a readable field fixes it |
| G-3209 | Sample data: empty, full and broken sets missing | to WORTH IT | Agent 5 can write test data itself; quality, not a wrong build |
| B-3201 | Intake asks for the currency the book already holds | to WORTH IT | Cheap fix; wrong currency only if the answer and the book differ |
| B-3202 | Choice inputs lose their values and fall back to free text | KEEP MUST | A "kind" filter becomes a typed box ("Yoga " accepted); the values are in the thing and the screen cannot show state words |
| B-3203 | States with no way in pass the book checks | to WORTH IT | Agent 5 can refuse such states itself; a Spec check is a nicety |
| P-3201 | Writes must say which lists go old, and the double-tap rule | to WORTH IT | Agent 5 can derive reloads from ins and outs; the prompt line makes it explicit |
| P-3203 | Choice inputs must point to their values | KEEP MUST | Companion of B-3202; the schema has no other route to the values |
| B-3301 | In-app message channel name fails intake | KEEP MUST | Intake stops the whole build for any app with an in-app message; one-line fix |
| B-3302 | Store-policy facts mostly unmapped; premium built as a card form | KEEP MUST | A store rejects a digital-goods screen without an in-app purchase path; agent 5 never reads store rules |
| B-3303 | Reminder timing and recipients never reach the backend worker | KEEP MUST | Apps with timed messages: the evening reminder is never scheduled, and nothing agent 5 reads says when |
| B-3304 | Refused camera or notification has no fallback words | to WORTH IT | Agent 5 writes refusal words itself; the fix adds consistency |
| G-3301 | Contacts, device calendar, biometrics have no path through the build | to WORTH IT | Rare shape (apps that use those three); intake already blocks the abilities the runtime lacks |
| G-3303 | Payment model not asked (digital or physical, renewal, cancel, restore) | KEEP MUST | Any app that takes money in the app: a team must choose the payment model before a checkout. Same question as G-2201; merge them |
| G-3401 | Right-to-left not carried into the build book | to WORTH IT | Rare shape: apps that ship a right-to-left language |
| G-3403 | Plural forms missing for every count | to WORTH IT | Visible ("1 tasks left") in most apps, but agent 5 can write plural keys itself; the prompt rule is cheap |
| P-3401 | Words prompt: plural forms for every count | to WORTH IT | Follows G-3403 |
| G-3501 | Personal, health and money data not marked | KEEP MUST | Member emails shown to every member in the gym sample; agent 5 cannot reliably infer sensitivity from field names |
| G-3502 | Children's data: no answer and no age rule | to WORTH IT | Rare shape: apps for under-16s; a real legal need there, but not a typical screen-count issue |
| G-3504 | Export and account deletion missing | KEEP MUST | Any app where people create an account needs a delete operation; the store rule itself is not checked here |
| G-3505 | Report and block of user content missing | to WORTH IT | Shape: apps with user-made posts or messages |
| G-3507 | Admin, moderation, approval places not named | to WORTH IT | Shape: multi-role apps where one role approves; one question covers it with G-3505 |
| P-3502 | Spec: flag personal fields; add account operations | KEEP MUST | Prompt half of G-3501 and G-3504 |
| P-3504 | Compass sensitive-data question has no children option | to WORTH IT | Follows G-3502 |
| G-2201 | Money rules missing when the brief names a price | KEEP MUST | Any app that takes money in the app: a checkout with no pay rule; same question as G-3303 |
| G-2204 | Currency still open when the book is built | to WORTH IT | Assume the currency from the place and show it for approval; a required question is over-asking |
| G-2101 | No first-load state for a list | to WORTH IT | Agent 5 designs loading states itself; a default line in the patterns file is enough |
| G-2104 | No period control or booking horizon for a dated list | to WORTH IT | Shape: dated booking apps; assume a horizon and show it |
| B-2101 | Booking fails when a class fills; list not refreshed | to WORTH IT | Agent 5 can add a refresh itself; the Spec line makes the intent explicit |
| B-2102 | Filter memory: two texts disagree | to WORTH IT | Agent 5 picks one; minor |
| B-2103 | "Open class" as a row tap and as a bottom button | to WORTH IT | Agent 5 picks the row tap; the bug appears only if it builds both |
| B-2001 | First screen is a sign-in screen on a fresh phone | to WORTH IT | The harness route rule covers most of it; a Verify check adds safety |
| B-1401 | Chosen look loses its second font group | KEEP MUST | Every look of the Morning Bread sample has two font groups; agent 5 cannot read a group the model dropped |
| B-1402 | Book hash check cannot match what the Spec run writes | KEEP MUST | No real book passes intake; blocks every build |
| B-1403 | Book over 60 screens blocked at phase 0 | KEEP MUST | Stops any 120-screen build at intake; a setting the owner sets, but needed for the 120 case |
| G-1403 | No test book above 8 screens to test the 20, 60, 120 claims | to WORTH IT | A test artefact to build, not a product gap; needed before the owner trusts the 60 and 120 claims |

## 3. Counts

| Item | Count | IDs |
|---|---|---|
| MUST read | 56 | all rows in the table above |
| KEPT as MUST | 17 | G-1002, G-1202, B-3001, G-3204, B-3202, P-3203, B-3301, B-3302, B-3303, G-3303, G-3501, G-3504, P-3502, G-2201, B-1401, B-1402, B-1403 |
| Downgraded to WORTH IT | 38 | the rest, except G-4003 |
| Downgraded to IDEA | 1 | G-4003 |
| DROPPED (no real need) | 0 | none; every MUST has a real harm, only its level changed |

Note: G-2201 and G-3303 ask the same question (how money is paid). Merge them in the summary.

## 4. The ten MUSTs that matter most

1. **B-1402 · Hash check cannot match the Spec run.** No real book passes intake, so no build starts at all. Fix before any build.
2. **G-1202 and B-1403 · Above 60 screens.** Spec refuses 60+ and intake blocks over 60. A 120-screen app cannot be built today. This is the owner's question itself.
3. **B-1401 · Second font group lost.** Every look of the sample has two font groups. A card can get the wrong face and nothing reports it.
4. **G-1002 · Pretend world dropped.** The package already holds the sample people and places. Without them, screen S03 and screen S14 show different people for one account.
5. **B-3202 and P-3203 · Choice values lost.** A filter becomes a typed box with free text. Typos are accepted, and state screens cannot show state words.
6. **G-3204 · Row-level access unread.** Without a readable row rule, a "My orders" screen can show every customer's orders.
7. **B-3001 · Role topic lost.** The admin role's "never sees member bank details" reads as "sees". The admin list shows the bank field.
8. **B-3301 · In-app message fails intake.** One channel name mismatch stops the whole build for any app with an in-app message.
9. **G-3501 and P-3502 · Personal data unmarked.** Any multi-member app can show one member's email to every other member.
10. **G-3504 · No account deletion or export.** Any app with accounts lacks the operations a store expects. The store rule itself is not checked here.

Next in line: B-3302 (store-policy mapping), B-3303 (reminder timing), and G-2201 with G-3303 (payment model).

## 5. What I did not check

- I read the Missing, Harm, Simplest fix and Cost lines of each finding, not every line. Some findings (G-1201, P-3201) have short Harm text, so their verdicts lean on the Cost and Simplest fix lines.
- I did not re-open the code to confirm each finding. I took the SEEN proofs as written.
- Store rules (account deletion, in-app purchase, children) are not checked in the repository. Verdicts that rest on store rules say so.
- I did not run anything. No tests, no model calls, no `.env`.
