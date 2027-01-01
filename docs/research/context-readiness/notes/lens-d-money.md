# Lens D: accounts, money and messages (privacy and store-rules review)

Block 33. Author: lens D subagent (Haiku). Scope: agents 1 to 4 and what reaches `records.json` and agent 5.

## Contents

1. How I worked
2. Coverage table (25 lines from the brief, plus 2 extra)
3. What an expert would complain about
4. Findings (block 33)
5. Counts and downgrades
6. NOT CHECKED

## 1. How I worked

- I read the brief, the collector notes (agent-1, agent-3, agent-4, agent-5-needs, trace-start, trace-list) and lens-c-data.md. I cite their IDs and did not repeat them.
- I read code and samples. Labels: SEEN (I opened it), INFERRED (worked out from SEEN facts), GUESS.
- I ran only read-only search and small read-only Python or YAML parses of the sample `records.json` and of the policy sheet. No tests, no harness run, no intake check, no model call, no `.env`.
- Sample book: `docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book/records.json` (GC) and `stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/records.json` (MB). Both are hand-written or stand-in. No record in them has a payment or currency.

Short names used below: Compass = agent 1, Spec = agent 3, Research = agent 2, Verify = agent 4, harness = agent 5.

## 2. Coverage table

Columns: the line; who produces it (SEEN path); the records.json key; does agent 5 read it (path:line or NOT READ); grade (GOOD, a finding ID, or NOT CHECKED).

| # | Line | Produced by (SEEN path) | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|---|
| 1 | Sign-up | Compass `catalog/slots.yaml:973` (account_model); Spec `packages/spec-core/src/mde_spec_core/data/libraries/system_screens.yaml:12-21` (sign_in, create_account); `contract/standard-operations.yaml:55` (sign_up_password) | `routes[].sign_in`, `operations`, screens | Yes: `harness/src/generators/app/routes.ts:28,117`; area calls `harness/src/context/group-block.ts:72` | GOOD |
| 2 | Sign-in | Compass `slots.yaml:920` (auth.methods: phone_otp, email_password, no_sign_in); Spec `standard-operations.yaml:13-53`; GC `operations` OPR-001, OPR-002 | `operations`, `routes[].sign_in` | Yes: `routes.ts:28`, `group-block.ts:72` | GOOD (see G-3302 for social) |
| 3 | Guest | Compass only in the "sufficient" text, `slots.yaml:998`; no enum value (`slots.yaml:973-996`: individual, team, admin_created); Spec sign_in "either" or "not_needed" (`lanes/book/ways/system.jinja:10`) | `routes[].sign_in` | Yes for sign_in (`routes.ts:28,35`) | G-3302 |
| 4 | Forgot password | Compass family only, `catalog/families.yaml:43`; Spec `system_screens.yaml:49-75` (forgot_password, reset_password, only when email_password_login); `standard-operations.yaml:70-90` | screens, `operations` | Yes (screens via `routes.ts`; calls via `group-block.ts:72`) | GOOD for email. Phone-code recovery: G-3304 |
| 5 | Roles | Compass `slots.yaml:671` (roles.list: name, goal, permissions as free text); Spec `book-schema.ts:102` (`people`), `operations[].who` (GC OPR-001 `who` = ROL-001) | `people`, `operations[].who`, `routes[].roles` | Yes: `routes.ts:117` (`roles`), `routes.ts:29-35` (first screen per role) | GOOD |
| 6 | Delete account | Compass `families.yaml:56`; Spec `standard-operations.yaml:145-154` (DELETE /me), `system_screens.yaml:178-191` (account_deletion, policy POL-APPLE-DELETION); MB SCR-018 "Delete my account" | `operations`, screens (MB SCR-018) | Yes (calls via `group-block.ts:72`; screen via routes) | GOOD for the flow. Subscription warning: B-3302. Erasure and retention: G-3206 (lens C) |
| 7 | Payments (does the app take money) | Compass `slots.yaml:1427` (integrations.wanted, option payments), `slots.yaml:123` (idea.business_model, must); Compass `catalog/structure_rules.yaml:68-77` (a checkout screen); Spec `derive/inventory.py:540-551` (adds a checkout screen) | screens (type checkout), `facts` | Partly: screens via routes. The payment call: runtime `payment()` is a demo (`harness/template/runtime/server/services/payments.ts:1`) | G-3303, G-3305 |
| 8 | Prices | Compass `catalog/structure_patterns.yaml:42` (money field); Spec `lanes/book/things/system.jinja:9` (money is a whole number, smallest unit) | `things[].fields[]` (type money), `pretend` | Partly: things reach the sheet and group block (`harness/src/context/records.ts:1`) | G-3202 (lens C) |
| 9 | Currency | Compass: none as a slot; the sample decisions say "The currency field changes" (`docs/compass/research-inputs/synthetic-small-bike-repair-porto.json`, decisions). Spec: none (`book-schema.ts` meta has no currency). CLI answer only: `harness/src/intake/convert/app-facts.ts:15` | not in records.json | Yes, but as the CLI answer: `harness/src/context/app-block.ts:30` prints "Currency: not decided" when no answer | G-1401 (agent-5-needs), B-3201 (lens C) |
| 10 | Tax | Compass sample rule: "Every price shown to a customer already includes GST" (`docs/compass/outputs/stand-in-medium-home-services-pune.json`); no slot; Spec `rules` only if the Brief says it | `rules` (when present) | Yes if a rule (`group-block.ts` ruleText) | G-3207 (lens C) |
| 11 | Receipts | Compass `structure_rules.yaml:79-85` (receipt, invoice, refund path); Compass `families.yaml:334` (payment_receipts); Compass sample SCR-009 "Payment receipt" (`synthetic-small-bike-repair-porto.json`) | screens | Yes (screens via routes) | GOOD for the screen. Tax format and numbering: G-3207 |
| 12 | Refunds | Compass `families.yaml:329` (refunds), `structure_rules.yaml:81`; Spec: no refund operation in `standard-operations.yaml`; no sample has one | none in the samples | NOT CHECKED in samples; any refund call would come from the book's own calls | G-3303, G-3207 |
| 13 | Subscriptions | Compass `families.yaml:70` (subscription); Compass `capabilities.yaml:55-68` (payment_sdks, tier B); Spec `capability_sheet.yaml:240` (in_app_purchases, tier B); no trial, renewal, cancel or restore | none | No | G-3303 |
| 14 | App store payment rules | `packages/spec-core/src/mde_spec_core/data/policy/store_policy_sheet.yaml:80` (POL-APPLE-IAP), `:236` (POL-GOOGLE-PAYMENTS); used only in Plan view `agents/spec/src/mde_spec_agent/views/g2.py:292-310`; `views/data/views.yaml:133-141` has no mapping for `sells_digital_goods` | NOT in records.json (0 POL hits in MB and GC) | NOT READ | B-3302 |
| 15 | Notifications: when | Compass `agents/compass/src/mde_compass/domain/package.py:208-216` (MessageRecord.when); Spec `lanes/book/side_messages.py:53,134` | `messages[].when` (GC MSG-002: "the evening before a booked class") | NOT READ by the calls worker (`group-block.ts:42-47`: calls plus rules only); screen links omit it (`harness/src/generators/data/facts.ts:49-52`) | B-3303 |
| 16 | Notifications: to whom | Compass MessageRecord.to (W01); Spec `messages[].to` (ROL-001) and `to_whom` prose | `messages[].to`, `to_whom` | NOT READ (links.ts has no `to`) | B-3303 |
| 17 | Notifications: text | Compass MessageRecord.text; Spec `messages[].text` and `text_key` | `messages[].text`, `text_key` | Yes: words file via `facts.ts:49-52` (textKey) and the scan at `facts.ts:100` | GOOD |
| 18 | Notifications: target screen | Compass MessageRecord.opens (S13); Spec `messages[].opens` | `messages[].opens` | Yes: `facts.ts:49-52` (`opens: route(...)`) | GOOD |
| 19 | Notifications: settings | Compass MessageRecord.switch; Spec `messages[].switch`; GC RUL-006 (two switches in Settings) | `messages[].switch`, `rules` | Yes: `facts.ts:49-52` (`switch`). That the Settings screen has a field of that name: NOT CHECKED | GOOD (NOT CHECKED: the link to the field) |
| 20 | Camera | Compass `catalog/capabilities.yaml:69` (tier B); Spec `capability_sheet.yaml:204` (tier A); Spec phone row `lanes/book/side_messages.py:98-110` | `phone[]` (ability camera) | Partly: `phone.json` has iphone, android, text, part (`facts.ts:18`); skill `harness/skills/phone-abilities/skill.md.txt` (roles screen, example, fixer, editor). asked_when and if_refused NOT READ | B-3304, B-3305 |
| 21 | Location | Compass `capabilities.yaml:18` (live_location, tier B); Spec `capability_sheet.yaml:159-166, 213-220`; runtime `harness/template/runtime/api-sheet.txt:66` (location status ask where) | `phone[]` | Partly, as row 20 | B-3302 (POL-APPLE-LOCATION not mapped), B-3304 |
| 22 | Contacts | Compass: none; Spec sheet: none; runtime: no contacts API (`api-sheet.txt:66-73`). Only in `derive/data/facts.yaml:17` as a sensitive permission word | none | NOT READ (no ability) | G-3301 |
| 23 | Calendar (device) | Compass: only the calendar feature family (`families.yaml:191`), not a device ability; Spec sheet: none; runtime "missing" (`harness/template/runtime/capabilities.json`, `app/phone/missing.ts:8`) | none | NOT READ | G-3301 |
| 24 | Biometrics | Compass `capabilities.yaml:34` (tier B); Spec `capability_sheet.yaml:78` (tier A); runtime "missing" (`missing.ts`, `capabilities.json`) | `phone[]` if written | NOT READ; intake check B23 blocks it at the end (`harness/src/intake/checks/machine.ts:90-100`) | G-3301, B-3305 |
| 25 | What happens if refused | Spec phone row `side_messages.py:106` (`if_refused`); Spec messages `book-schema.ts:39-41` (`if_refused`); Compass: none in MessageRecord | `phone[].if_refused`, `messages[].if_refused` | NOT READ: phone.json and links.ts omit it; the skill says "The sheet says which" (`harness/skills/phone-abilities/skill.md.txt:20`) but the sheet has no phone line (`harness/src/context/sheet/index.ts`) | B-3304 |
| extra A | Privacy and consent | Compass `structure_rules.yaml:22-66` (consent screens for health, money, IDs); Compass `slots.yaml:1598` (data.sensitive: 4 values); Spec `system_screens.yaml:192-206` (consent_age_gate) | screens | Yes (screens) | Screens GOOD. Data inventory: G-3306 |
| extra B | Push token (device registration) | Spec `standard-operations.yaml:155-167` (register_device); runtime `push_remote token()` | `operations` | Yes (area calls) | GOOD |

Sign-in is demo in the runtime: `harness/template/runtime/capabilities.json:19` (`"sign_in": ["demo"]`). That affects rows 1 to 4 and is in G-3305.

## 3. What an expert would complain about

1. **[MONEY-1] Money is a stub, and its rules are thin.** The build charges nothing (`payments.ts:1`). Compass asks whether the app sells, not what, how it renews or how it ends. Refunds and tax are open (G-3207, lens C). See G-3303, G-3305, P-3302.
2. **[STORE-1] Store rules miss most of the money and privacy rules.** 11 of the 19 policy facts (not counting `always`) have no mapping, so in-app purchase, marketing push, tracking, user posts and location rules never fire. See B-3302.
3. **[REMIND-1] Reminders have no owner in the build.** The timing ("the evening before a booked class") is only in a message row. The backend worker never reads message rows. See B-3303.
4. **[REFUSE-1] A refused camera or notification has no words for the screen.** The skill promises a fallback. The fallback is not in the worker's sheet. See B-3304.
5. **[BUILD-1] One name blocks intake.** Spec writes the channel "inside the app"; the runtime list has "in the app". Any in-app message fails the intake check. See B-3301.
6. **[ABIL-1] Three lists give three answers.** Compass says camera and biometrics are tier B; Spec's sheet says A; the runtime says biometrics is missing. Contacts and device calendar are in no list. See B-3305, G-3301.
7. **[AUTH-1] Guest and social sign-in cannot be picked, and phone-code recovery is missing.** See G-3302, G-3304.
8. **[DELETE-1] Account deletion is good.** It has a screen, a call and a policy link. Two gaps: no subscription warning (B-3302) and no erasure list (G-3206, lens C).
9. **[PRIV-1] Consent screens exist, but there is no data inventory.** Store privacy labels need one. See G-3306.
10. **[DEMO-1] Nobody tells the owner the build is a demo for money and sign-in.** The Plan does not say so. See G-3305.
11. **[ROLES-1] Roles are good.** Roles reach routes, and each operation names who may call it (`operations[].who`, GC OPR-001). Compass keeps permissions as free text, which is fine for a brief.

## 4. Findings (block 33)

Bugs and gaps come first (B, G), then cuts and prompt changes (C, P), then ideas (I). Each has one level: MUST, WORTH IT or IDEA. Section 6 counts them.

### B-3301 · In-app messages fail the intake check (channel name mismatch)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (Spec) and 5 (intake check) | every app with an in-app message or inbox (Compass family `in_app_inbox`, `families.yaml`) | FIXED | S | SEEN |

- Missing: one shared name for the channel "inside the app".
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/side_messages.py:30` maps `inside_app` to "inside the app". `harness/template/runtime/capabilities.json:20` lists "in the app" and "in_app", not "inside the app". The check at `harness/src/intake/checks/machine.ts:99` compares exact names. The schema allows `inside_app` (`agents/spec/src/mde_spec_agent/lanes/book/messages/schema.py:31`). The check runs from `harness/src/intake/index.ts:38`.
- Harm: a book with an in-app message is stopped at intake with "message channel: inside the app". Nothing in the screens is wrong; the build just does not start. For an inbox screen, agent 5 would never get to build it.
- Filled by: Spec, by code. No question.
- Simplest fix: change `CHANNELS["inside_app"]` to "in the app" (or add "inside the app" to `capabilities.json`). One line.
- Cost: none. Reproduce (DID NOT RUN): build a book with one message whose channel is `inside_app`, then run `checkCapabilities`.
- My decision: fix before any test.

### B-3302 · Store-policy facts are mostly not set, so most money and privacy rules never fire

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (Spec) | apps that sell digital features (subscriptions, premium, credits), show user posts, send marketing push, use location, track users, or offer Sign in with Apple | FIXED | S (map) to M (new fact) | SEEN |

- Missing: 11 policy facts have no mapping (`views/data/views.yaml:133-141` maps 7 facts, incl. `always` not counted). Unmapped and used by rules: `sells_digital_goods`, `shares_personal_data_with_third_parties`, `tracks_users_across_apps`, `has_user_generated_content`, `sends_marketing_push`, `uses_location`, `uses_background_location`, `supports_sign_in_with_apple`, `has_significant_account_features`, `login_exempt_from_equivalent_option`, `uses_required_reason_apis`.
- Proof: `agents/spec/src/mde_spec_agent/views/g2.py:286-289` (a fact with no mapping counts as false). `packages/spec-core/src/mde_spec_core/data/policy/store_policy_sheet.yaml:80` (POL-APPLE-IAP), `:236` (POL-GOOGLE-PAYMENTS), `:44` (POL-APPLE-DELETION-SUBSCRIPTIONS), `:134` (tracking), `:179` (location). The sample has no POL id (0 hits in MB).
- Harm: a premium screen built as a web card form with no in-app purchase path: the store rejects the app. The Plan shows no store rule for it. Agent 5 never reads store rules (NOT READ), so nothing else stops it.
- Filled by: Spec, by code (map the facts). `sells_digital_goods` must not map to `payments`: physical goods and services are exempt (POL-GOOGLE-PAYMENTS statement). It needs a fact from the Brief: "does the app unlock something for payment in the app". Ask only if the Brief is silent (assume and show, then ask at Gate 2).
- Simplest fix: add the 11 mappings to `policy_fact_map` where a graph fact exists (location, UGC, marketing push, Sign in with Apple, sharing with a third party). Add one new fact for digital goods, set by the payment model answer.
- Cost: no questions for the mappings. One fact in Spec for digital goods, maybe one card (G-3303).
- My decision: MUST. Fix before testing. Note: the rule for deletion-with-subscription also depends on this.

### B-3303 · Reminder timing and recipients never reach the backend worker

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (Spec) writes, 5 (harness) reads | apps with a scheduled or timed message (reminder, waiting-list alert, "due soon") | FIXED | M | SEEN (records); INFERRED (outcome) |

- Missing: a link from a message row to the call or job that sends it, and the `to` and `when` in the calls block.
- Proof: GC `records.json` `messages[]` MSG-002 has `when` "the evening before a booked class" and `to` ROL-001. The calls block for an area holds only the calls and the rules that name them (`harness/src/context/group-block.ts:42-47`), and rule RUL-006 names the switches, not the timing. Screen links drop `when` and `to` (`harness/src/generators/data/facts.ts:49-52`). Message timing is not in `harness/src/context/sheet/index.ts`.
- Harm: the backend worker writes the booking call and never schedules the evening reminder (MSG-002). Or it sends at the moment of booking. Agent 5 cannot know, because nothing it reads says "evening before".
- Filled by: Spec, by code: give each message a `sends_from` call id (or a job id) and put the message's `when` and `to` into that call's block in `forArea`. Agent 5 decides how to run the job.
- Simplest fix: add `sends` (list of call ids) to each message in Spec, and print `when` and `to` in `forArea` for those calls.
- Cost: none in questions or calls. Context: a few lines per timed message.
- My decision: MUST. Fix before testing. I did not run the backend worker, so the outcome is INFERRED.

### B-3304 · A refused camera or notification has no fallback words for the screen or the backend

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (Spec), 5 (harness) | every app that uses camera, photos, location, push, file pick or sharing | FIXED | S | SEEN |

- Missing: `asked_when` and `if_refused` in the phone file the worker reads, and `if_refused` for messages in the links file.
- Proof: `harness/src/generators/data/facts.ts:18` writes `phone.json` with iphone, android, text (asks_with) and part (expo_part) only. The message entry at `facts.ts:49-52` has no `if_refused`. The skill says "After a no the task still works another way ... The sheet says which" (`harness/skills/phone-abilities/skill.md.txt:20`), but the screen sheet has no phone line (`harness/src/context/sheet/index.ts`). The row has the text: `side_messages.py:106`, and the schema has it in `book-schema.ts:39-44`.
- Harm: GC-style example: a camera button on "Add a photo" with no words for "no". The worker writes its own refusal text, or leaves the screen stuck on "denied". Also a message with no fallback: the backend sends nothing and says nothing.
- Filled by: Spec and harness, by code. No question.
- Simplest fix: add `asked_when` and `if_refused` to `phone.json`, add `if_refused` to the message entry, and add one sheet line per phone ability that the screen uses.
- Cost: none. Context: one short line per ability per screen.
- My decision: MUST for apps that use these abilities. Fix before testing.

### B-3305 · Compass and Spec disagree on camera and biometrics tiers

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 (Compass) and 3 (Spec) | apps that use camera or biometrics | FIXED | S | SEEN |

- Missing: one tier for each ability, used by both agents.
- Proof: Compass `catalog/capabilities.yaml:34` (biometrics tier_b), `:69` (camera tier_b). The user sees a "needs extra setup" notice (`engine/service.py:935-949`). Spec `capability_sheet.yaml:78` (biometrics tier A), `:204` (camera tier A). Runtime: biometrics missing (`missing.ts`).
- Harm: the user was told the camera needs extra setup, then the book treats it as standard, and the runtime then stubs biometrics.
- Filled by: Spec and Compass, by code (use the sheet as the source; the Compass tier is then a view of it).
- Simplest fix: make Compass read `capability_sheet.yaml` for the tier, or copy the three values once.
- Cost: none.
- My decision: WORTH IT.

### G-3301 · Contacts, device calendar and biometrics have no path through the build

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 (Compass) and 3 (Spec) | apps that read contacts, add events to the device calendar, or unlock with a fingerprint or face | FIXED | S | SEEN |

- Missing: contacts is in no list at all; calendar and biometrics are in the Expo sheet or Compass list but the runtime answers "not available". Spec's ability list is the Expo sheet (`side_messages.py:39-44`), so the book can plan an ability the runtime cannot run. Intake then blocks it (`checks/machine.ts:90-100`).
- Proof: `harness/template/runtime/api-sheet.txt:66-73` (no contacts; calendar, biometrics, awake "not in the template"). `harness/template/runtime/app/phone/missing.ts`. `harness/template/runtime/capabilities.json` ("missing" for calendar and biometrics). `packages/spec-core/src/mde_spec_core/data/platform/capability_sheet.yaml` (no contacts or calendar entry).
- Harm: an app that imports teachers from contacts: Spec either drops the feature with no note (GUESS: the messages lane only writes "cannot" for tier C entries, `side_messages.py:157-165`) or plans a contacts ability that intake blocks. Agent 5 would build a typed list where the team expected a picker. A calendar "add to calendar" button might be built and then stubbed.
- Filled by: Spec, by code, and assume and show. Put these abilities in the sheet with tier C for this runtime, so the existing `cannot` path writes a decision ("Can this be built? It is left out; ...") and the screen uses the share or mail stand-in.
- Simplest fix: add `contacts`, `calendar`, `biometrics` (for this runtime) to the sheet as tier C with a note, or feed `capabilities.json` "missing" into `_abilities()`.
- Cost: none in questions. The owner sees one more "Can this be built?" decision when the Brief asks for these.
- My decision: MUST for apps that ask for these. The silent drop is a GUESS; the intake block is SEEN.

### G-3302 · Guest and social sign-in are not choices in Compass

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 (Compass) | apps that let people browse without an account, or sign in with Google or Apple | FIXED | S | SEEN |

- Missing: the enum values `guest` and `social`. The sufficiency text asks for them (`slots.yaml:998`, "use the app as a guest"; `slots.yaml:945`, "a social account"), but the options do not (`slots.yaml:920-944` has phone_otp, email_password, no_sign_in; `slots.yaml:973-996` has individual, team, admin_created).
- Proof: as listed. Spec still derives social from the words (`derive/data/facts.yaml:9`).
- Harm: a shop that lets guests browse gets `sign_in: "needed"` on the catalogue because the structured answer had nowhere to go. Or the team writes "Continue with Apple" with no matching sign-in rule (Apple's login-equivalent rule, POL-APPLE-LOGIN-EQUIVALENT, is mapped through `uses_third_party_login`).
- Filled by: Compass, by a prompt and enum change. Assume and show if the Brief is silent; no extra question.
- Simplest fix: add `guest` to `account_model` options and `social` to `auth.methods`.
- Cost: none.
- My decision: WORTH IT (first rated MUST; downgraded, because Spec recovers social and guest from the Brief words and the Plan shows them).

### G-3303 · The payment model is not asked: digital or physical, who sells, renewal, cancellation, restore

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 (Compass) | every app that takes money | FIXED | S | SEEN |

- Missing: what is sold (a feature in the app, or a physical good or service), whether it renews, what the trial is, how the user cancels, and how a purchase is restored. Refunds and tax are in G-3207 (lens C) and not repeated here.
- Proof: `slots.yaml:123` (idea.business_model, must) asks "Who pays whom for what ... and which parts are free versus paid." It does not ask the store-relevant split. The families list subscriptions (`families.yaml:70`) but no slot asks about renewal. Store rules: `store_policy_sheet.yaml:80` and `:236` (digital goods must use in-app purchase or Google Play billing; physical goods are exempt).
- Harm: a premium upgrade built as a card form (the store rejects it), or a subscription with no cancel path, which the store also rejects (POL-APPLE-DELETION-SUBSCRIPTIONS, B-3302).
- Filled by: Compass, by one extra question inside the existing business-model card (P-3302). Assume and show when the answer is not given.
- Simplest fix: extend the business-model question (P-3302).
- Cost: 0 extra cards if merged; one question at most.
- My decision: MUST. The question is needed; keep it inside the existing card.

### G-3304 · No way to recover a phone-code account, and no change of phone or email

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | apps with phone-code sign-in | FIXED | S | SEEN |

- Missing: a "lost phone" or "change my number" path. `forgot_password` and `reset_password` only appear for email-password sign-in (`system_screens.yaml:49-52`, `:63-66`). Standard ops have no change-phone operation (`standard-operations.yaml`: request_code, verify_code, and no change).
- Harm: the member loses the phone and has no way back in; agent 5 builds nothing for it. The sample GC has no recovery screen.
- Filled by: Spec, by a standard-ops entry and a system screen when `phone_code_login` is set. Assume and show.
- Simplest fix: add `change_phone` to `standard-operations.yaml` and a "Get a code again on a new phone" line to the sign-in screen.
- Cost: none.
- My decision: WORTH IT.

### G-3305 · The build is a demo for money and sign-in, and the Plan does not say so

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec, Plan view) | apps with payments or sign-in | FIXED | S | SEEN |

- Missing: a line in the Plan and the preview that money does not move and codes are pretend.
- Proof: `harness/template/runtime/server/services/payments.ts:1` ("No money moves"). `harness/template/runtime/capabilities.json:19` (sign_in: demo). `packages/spec-core/src/mde_spec_core/data/policy/store_policy_sheet.yaml` does not cover this.
- Harm: the owner signs off the Plan thinking payments are real and store-ready. The team only finds out at test.
- Filled by: Spec, assume and show in the Plan view (`agents/spec/src/mde_spec_agent/views/g2.py`).
- Simplest fix: one plan line per payment or sign-in ability: "In this build: demo, no money moves."
- Cost: none.
- My decision: WORTH IT.

### G-3306 · No data inventory for store privacy labels

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 (Compass) or 3 (Spec, derived) | every app published to Apple or Google | SUGGESTION | M | SEEN |

- Missing: which data types the app collects, why, whether they leave the device and to whom. `data.sensitive` has four values: personal_ids, health, financial, none (`slots.yaml:1598-1610`).
- Proof: the store rules POL-APPLE-PRIVACY-LABELS and POL-GOOGLE-DATA-SAFETY need these (`store_policy_sheet.yaml`, mapped in B-3302). The sample books have no data list.
- Harm: at publish, the team fills in the labels by hand from a different list than the build. Not a screen problem, so not a MUST.
- Filled by: Spec, derived from the things and fields (see I-3301), or one Compass question. Assume and show.
- Simplest fix: derive a data list from `things` and their fields at Gate 2; ask only if a field is marked sensitive.
- Cost: one card at most.
- My decision: WORTH IT (first rated MUST; downgraded, because it is a publishing declaration, not a screen).

## 5. Cuts, prompt changes and ideas

### C-3301 · Cut the phone fields agent 5 never reads (from the agent-5 copy only)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app with a phone ability | FIXED | S | SEEN |

- Missing: nothing. Cut: `phone[].link` and `phone[].read_on` are not written to the agent-5 copy (`facts.ts:18` takes iphone, android, asks_with, expo_part). Keep them in the Plan and records as the source record.
- Proof: `harness/src/generators/data/facts.ts:18`; GC `phone` rows (`link`, `read_on`).
- Harm: none; the cut only trims the sheet.
- Filled by: Spec, by code.
- Simplest fix: leave out those two fields in the agent-5 copy.
- Cost: none.
- My decision: WORTH IT, after B-3304 adds the fields agent 5 needs.

### C-3302 · `to_whom` is prose that no reader uses

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 (Spec) | apps with messages | SUGGESTION | S | SEEN |

- Missing: nothing. The `to` ids are enough for code. `to_whom` is a sentence for the reader.
- Proof: GC MSG-001 and MSG-002 (`to_whom` "the member who was waiting").
- Harm: none.
- Simplest fix: keep `to_whom` for the Plan only.
- Cost: none.
- My decision: IDEA. Decide after B-3303.

### C-3303 · The messages prompt receives the whole ability sheet every run

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 (Spec) | every app | SUGGESTION | S | SEEN |

- Missing: nothing. `_abilities()` sends every sheet entry (about 27 lines) to the messages prompt (`side_messages.py:39-44`).
- Harm: a few hundred tokens per run; the list also invites the model to add abilities the Brief does not need.
- Simplest fix: send only the abilities the Brief names, plus the runtime's "missing" list.
- Cost: none; saves context.
- My decision: IDEA.

### P-3301 · Compass messages: add a refusal field and a channel (prompt and field)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 (Compass) | apps with messages | FIXED | S | SEEN |

- Missing: MessageRecord has `when`, `to`, `text`, `opens`, `switch`, but no `if_refused` and no `channel` (`package.py:208-216`). Spec then has to invent the refusal words.
- Old text: the Compass package prompt does not ask for a refusal for each message (checked in the sample package, `stand-in-package-medium-trek-partners.json`, where M01 has no refusal).
- New text (to add to the message part of the package prompt): "For each message, say what the app does when the person has turned messages off or refused them: one line, and what the person still gets."
- Filled by: Compass, a field and one prompt line.
- Cost: no question; a few words per message.
- My decision: WORTH IT.

### P-3302 · Compass business model: ask the store-relevant split

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 (Compass) | apps that take money | FIXED | S | SEEN |

- Old text (`catalog/slots.yaml:123`, idea.business_model, sufficient): "Who pays whom for what, where the revenue comes from, and which parts are free versus paid."
- New text: "Who pays whom for what, where the revenue comes from, which parts are free versus paid, whether what is sold is a feature in the app or a physical good or service, whether it renews, and how a purchase is cancelled or restored."
- Filled by: Compass, inside the existing card.
- Cost: no extra card if merged. Some words in the question.
- My decision: WORTH IT (the fix for G-3303).

### P-3303 · Spec messages prompt: say what to do with abilities the runtime cannot run, and every refusal

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | apps with phone abilities | FIXED | S | SEEN |

- Old text (`lanes/book/messages/system.jinja`, line 7): "Then list each ability of the phone the app needs (messages to the phone, camera, photos, location, and so on) with the moment the permission is asked."
- New text: add "An ability the runtime cannot run (contacts, calendar, biometrics) goes under `cannot` with the nearest thing; never as an ability. For every ability and every message, write what the screen or the sender does when the person says no."
- Filled by: Spec, prompt text.
- Cost: a few words.
- My decision: WORTH IT (the fix for G-3301 and B-3304 on the Spec side).

### P-3304 · Phone-abilities skill: the sheet line does not exist yet

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness) | apps with phone abilities | FIXED | S | SEEN |

- Old text (`harness/skills/phone-abilities/skill.md.txt:20`): "After a no the task still works another way: type the address instead of the place, go on without a picture. The sheet says which."
- New text: "After a no the task still works another way. The book's row for that ability says which way, and the screen's file has the words for it."
- Filled by: harness team, after B-3304 adds the words.
- Cost: none.
- My decision: WORTH IT. Do not change the skill before B-3304 is fixed; the text would be false.

### I-3301 · A data list for the app, derived from the book

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 (Spec) | apps published to stores | AGENT 5 DECIDES | M | GUESS |

- Idea: derive "data type, purpose, who sees it, kept until" from the things, fields and delete rules. Feeds G-3306, the erasure list of G-3206, and the privacy label.
- Why it might matter: one list for build, delete and labels; no drift.
- How to find out: count the fields with sensitive types in one sample book and see whether a list falls out without questions.
- Cost: one derive step, no model call.

### I-3302 · Verify checks timed messages and phone asks

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 4 (Verify) | apps with reminders or phone abilities | SUGGESTION | S | GUESS |

- Idea: Verify checks that each message `when` has a sending call (B-3303) and each phone ability is asked on a screen with a touch.
- Why it might matter: catches B-3303 and B-3304 before agent 5.
- How to find out: run Verify on a book with one timed message and one camera ask, once Spec is fixed.

### I-3303 · Store review checklist in the Plan, from the policy sheet

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 (Spec) | apps with any store rule | SUGGESTION | S | GUESS |

- Idea: after B-3302, the Plan lists which store rules the app triggers, one line each, with the screen that answers each.
- Why it might matter: the owner sees the store risk before the build.
- How to find out: compare the Plan with a hand-made checklist for one sample.

### I-3304 · "Money does not move" line on payment screens in the preview

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 (harness) | apps with payments | SUGGESTION | S | GUESS |

- Idea: a small text in the preview for a payment screen, "Demo: nothing is charged."
- Why it might matter: testers do not mistake a demo for a real charge.
- How to find out: ask two testers to pay in the preview and ask what happened.

### I-3305 · Use the share sheet as the stand-in for contacts and calendar

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 (Spec) and 5 | apps that want contacts or calendar | AGENT 5 DECIDES | S | GUESS |

- Idea: when the runtime has no contacts or calendar, the screen offers the share or mail flow the runtime already has (`phone.open.mail`, `phone.share`), and the book says so.
- Why it might matter: the app still works and the team sees a clear path.
- How to find out: build one contacts-invite screen with the stand-in and see whether the words make sense.

## 6. Counts and downgrades

| Kind | Count | IDs |
|---|---|---|
| MUST | 6 | B-3301, B-3302, B-3303, B-3304, G-3301, G-3303 |
| WORTH IT | 10 | B-3305, G-3302, G-3304, G-3305, G-3306, C-3301, P-3301, P-3302, P-3303, P-3304 |
| IDEA | 7 | C-3302, C-3303, I-3301, I-3302, I-3303, I-3304, I-3305 |

Downgraded or re-checked:
- G-3302 (guest and social): first MUST, now WORTH IT. Spec recovers the choice from the Brief words (`derive/data/facts.yaml:9`), and the Plan shows it.
- G-3306 (data inventory): first MUST, now WORTH IT. It is a publishing declaration, not a screen.
- G-3301 kept MUST only for apps that use contacts, device calendar or biometrics. Intake already blocks the abilities that the runtime lacks (`checks/machine.ts:90-100`), so the harm is partly loud.
- No finding was deleted. Refunds and tax were left to G-3207 (lens C) so they are not repeated.

## 7. NOT CHECKED

- No real Compass run, so I do not know what the model asks about payments, sign-in or notifications. I read the prompts and the slots only.
- The reminder fix (B-3303) and the refusal fix (B-3304) were read, not run. Outcomes are INFERRED.
- The intake check B23 was read, not run (B-3301 reproduction is DID NOT RUN).
- Whether the Settings screen of a real book has a field named like the message's `switch` (only the GC sample was read).
- Whether any other rule in the sample books links a message (only GC RUL-006 was read).
- Research: no Research run. Whether the platform and trust jobs (`agents/research/src/mde_research_agent/data/jobs/platform.yaml`, `trust.yaml`) return IAP or permission text that reaches the phone rows. I did not check the hints path in a real run.
- Store policy source text: the sheet says it was checked on 2026-11-14. I did not re-read Apple or Google pages, and I used no web access.
- Expo library facts in `capability_sheet.yaml`: not re-read.
- The Gate 2 Plan view (`g2.py`) was read, not generated.
- The payment and sign-in demo behaviour of the runtime beyond the two lines read.
- The 20, 60 and 120 screen cases: nothing in this lens changes with the count, except the number of timed messages (B-3303), which I did not measure.
- Legal content of consent and age rules: not reviewed, and not legal advice.
- The team's own privacy policy text and the store labels: not looked at.
