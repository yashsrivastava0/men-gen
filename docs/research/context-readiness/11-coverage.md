# 11 · Coverage: every line of the six lenses

## Contents

1. How to read this file
2. Summary by lens
3. Lens A: people and screens
4. Lens B: look and motion
5. Lens C: data, API and logic
6. Lens D: accounts, money and messages
7. Lens E: words, reach and speed
8. Lens F: trust, business and scale (with the scale rows)
9. Owner brief lines

## 1. How to read this file

Each row is one line of a lens coverage table (the `notes/lens-*.md` files, section 1 or 2). Every row has one mark:

| Mark | Meaning |
|---|---|
| GOOD | The line is met. The "why" column gives the reader and the path that proves it |
| a finding ID | The line has a gap or a problem. The ID is written once, in the notes; this file refers to it |
| NOT CHECKED | Not verified in this pass. The reason is in the "why" column |

Rule for mixed rows: a row with both a good part and a gap takes the finding ID (the good part is in the "why" column). A row with a NOT CHECKED part and no ID takes NOT CHECKED.

## 2. Summary by lens

| Lens | Title | Rows | GOOD | Finding ID | NOT CHECKED |
|---|---|---|---|---|---|
| A | people and screens (user and UX designer) | 39 | 12 | 23 | 4 |
| B | look and motion (visual and motion designer) | 30 | 7 | 22 | 1 |
| C | data, API and logic (backend developer and tester) | 56 | 26 | 29 | 1 |
| D | accounts, money and messages (privacy and store rules) | 27 | 5 | 21 | 1 |
| E | words, reach and speed | 28 | 7 | 16 | 5 |
| F | trust, business and scale | 33 | 1 | 27 | 5 |
| all | six lenses | 213 | 58 | 138 | 17 |

Each row is counted once. Lens F includes the scale rows (F-S1 to F-V3).

## 3. Lens A: people and screens (user and UX designer)

Source: `docs/research/context-readiness/notes/lens-a-people.md`. 39 rows.

| Row | Line | Mark | Why (proof) or reason not checked |
|---|---|---|---|
| A1 | Each role (who they are) | B-3001 | B-3001 / Agent 5 reads: YES, as person X: <lines> (harness/src/intake/convert/app-facts.ts:33, harness/src/context/app-block.ts:32) but topics are lost |
| A2 | Goal (what they want) | G-3001 | G-3001 |
| A3 | What they did just before | NOT CHECKED | NOT CHECKED (no harness hit found for opened_from in this pass) |
| A4 | What they do next | GOOD | YES, harness/src/context/sheet/behaviour.ts:58 (go), index.ts:24 (after leaving) |
| A5 | What they worry about | B-1404 | B-1404 (agent-5-needs) / Agent 5 reads: NO, not printed (group-block.ts:14-19) |
| A6 | Frequency, skill, pain points, success measure | G-3001 | G-3001 |
| A7 | First-time use | GOOD | YES, behaviour.ts:66-72 / GOOD (trace-start row 13) |
| A8 | Daily use (came back) | GOOD | YES, same path / GOOD (trace-start row 13) |
| A9 | Daily use: how dense the screen should be | G-3001 | G-3001 |
| A10 | Onboarding: where the app starts | G-2001 | GOOD for the start screen; G-2001 for the signed-in case / Agent 5 reads: YES, harness/src/generators/app/routes.ts:29-37 |
| A11 | Onboarding: when a permission is asked | NOT CHECKED | Not checked: GOOD in the book; NOT CHECKED in the harness / Agent 5 reads: Partly (phone read by harness, NOT CHECKED which fields) |
| A12 | Onboarding: tour or first-run hints | I-3002 | I-3002 (IDEA) |
| A13 | Tabs: which screens are in the bottom bar | B-3002 | B-3002 (silent cut at 5) / Agent 5 reads: YES, harness/src/generators/app/places.ts:24-35 |
| A14 | Tabs: the words on each tab | G-3002 | G-3002 |
| A15 | Pop-ups, sheets, dialogs | G-3005 | G-3005 (partly) / Agent 5 reads: Patterns YES (context); per-action "is a sheet" NO field |
| A16 | Back: where the way back leads | G-2003 | G-2003 (cited, not repeated) / Agent 5 reads: YES, context/sheet/index.ts:24 |
| A17 | Deep links: path and values | GOOD | YES, generators/app/routes.ts |
| A18 | Deep link to a missing item | NOT CHECKED | Not checked: GOOD (schema); sample NOT CHECKED / Agent 5 reads: YES (sheet/index.ts:24); sample values NOT CHECKED |
| A19 | Each screen's parts and their order | GOOD | YES, harness/src/intake/convert/screens.ts:49 |
| A20 | Layout choices (zones, bar, action place) | NOT CHECKED | NOT CHECKED in harness (screen_looks not in the harness read list of agent-5-needs) |
| A21 | Every button and its result | GOOD | YES, context/sheet/behaviour.ts:45-61 |
| A22 | Undo and confirm | G-3005 | G-3005 |
| A23 | Loading | G-2101 | GOOD for the start screen (trace-start row 11); first load of lists G-2101 / Agent 5 reads: YES |
| A24 | Empty | G-2101, G-2108 | G-2108, G-2101 (cited) / Agent 5 reads: YES |
| A25 | Error | GOOD | YES / GOOD (trace-list row 25) |
| A26 | Offline | GOOD | YES, behaviour.ts:60 / GOOD (trace-start row 12) |
| A27 | Success | GOOD | YES, behaviour.ts:52 / GOOD (SCR-004 booking_confirmed in sample) |
| A28 | Disabled (button stays grey and says why) | GOOD | YES, behaviour.ts:51 |
| A29 | Not allowed | G-2001 | G-2001 (cited) / Agent 5 reads: YES, sheet/index.ts:23 |
| A30 | Very full (longest text, fullest list) | G-2107 | GOOD for text; long lists G-2107 / Agent 5 reads: YES, if the sheet prints it (NOT CHECKED which sheet line) |
| A31 | Photo or file missing or too big | G-3003 | G-3003 |
| A32 | Fields: type, required, limits, starts as | GOOD | YES, the sheet prints type, required, limits, starts as (behaviour.ts:36-37) |
| A33 | Field checks: when, by whom, what is said | GOOD | YES, behaviour.ts:38 |
| A34 | Keyboards (email, number, phone) | G-3004 | G-3004 (return key, next field) |
| A35 | Return key, next field, submit | G-3004 | G-3004 |
| A36 | Drafts (what is kept, and for how long) | G-2002 | G-2002 (contradiction in the sample) / Agent 5 reads: YES, both |
| A37 | Photo and file upload: size, formats, source, refused | G-3003 | G-3003 |
| A38 | Pictures per screen | G-1005 | G-1005 (agent-1, cited) / Agent 5 reads: Look: YES; per-screen picture: NOT CHECKED |
| A39 | Icons | G-1004 | G-1004 (cited) / Agent 5 reads: YES |

## 4. Lens B: look and motion (visual and motion designer)

Source: `docs/research/context-readiness/notes/lens-b-look.md`. 30 rows.

| Row | Line | Mark | Why (proof) or reason not checked |
|---|---|---|---|
| B1 | Brand character | G-3102 | GOOD for the sentence and the rules. The 18-item world list is unused: G-3102 uses it / Agent 5 reads: in_short, must_hold, must_not: READ (intake/convert/look.ts:35, context/app-block.ts). world, answers: NOT READ |
| B2 | Reference apps | G-3103 | G-3103 / Agent 5 reads: NOT READ (no liked_app or answers hit in harness/src) |
| B3 | A "never" list | B-1405 | GOOD for must_not. Spoilers: B-1405 (agent 5) / Agent 5 reads: must_not: READ. spoilers: NOT READ |
| B4 | Colours by job, light | GOOD | READ (look.ts:15, app-block.ts) |
| B5 | Colours by job, dark | I-3102 | GOOD. The dark side is computed by code: I-3102 |
| B6 | Fonts: the choice | B-1401 | B-1401 (agent 5 notes) |
| B7 | Fonts: licence and source | G-3104 | G-3104 / Agent 5 reads: NOT in records |
| B8 | Font sizes | GOOD | READ (look.ts:24, app-block.ts) |
| B9 | Font weights | GOOD | READ |
| B10 | Large-text growth per role | G-3105 | G-3105 / Agent 5 reads: NOT READ |
| B11 | Spacing | G-3109 | G-3109 |
| B12 | Grid | G-3109 | G-3109 (a grid is the spacing scale plus margins; no separate grid) / Agent 5 reads: NOT in records |
| B13 | Corners | GOOD | READ (look.ts:26) / GOOD (one radius, stated as a rule) |
| B14 | Depth | GOOD | READ (app-block.ts) |
| B15 | Effects (blur, glass, gradient, grain) | G-3108 | G-3108 / Agent 5 reads: NOT in records |
| B16 | Icons | G-3101 | G-3101 |
| B17 | Pictures: style | P-3103 | GOOD for the style. The stencil rule is over-specified: P-3103 |
| B18 | Pictures per screen and their source | G-1005 | G-1005 (agent 1, cited, not repeated) / Agent 5 reads: NOT in records |
| B19 | App icon | G-3102 | G-3102 |
| B20 | Splash | G-3102 | G-3102 |
| B21 | Components with variants | I-3103 | GOOD as prose. A fixed variant list: I-3103 / Agent 5 reads: READ per group (look.ts:28; group block per agent 5 notes) |
| B22 | Component states | GOOD | READ per group |
| B23 | Transitions | G-3106 | GOOD for the presets. Page-to-page moves: G-3106 |
| B24 | Shared elements | G-3106 | G-3106 / Agent 5 reads: NOT in records |
| B25 | Small reactions (press) | GOOD | READ |
| B26 | Gestures | G-3107 | G-3107 |
| B27 | Haptics | I-3101 | GOOD for intent. Haptic kinds: I-3101 |
| B28 | Sound | B-1405 | B-1405 (agent 5) / Agent 5 reads: NOT READ (look.ts:27 copies it; no reader) |
| B29 | Reduced motion | NOT CHECKED | Not checked: GOOD for the rule. Whether the generated runtime reads the phone setting: NOT CHECKED / Agent 5 reads: READ (look.ts:56, app-block.ts). A device flag reduced_motion exists (harness/src/checks/state-shape.ts… |
| B30 | Speed | B-3101 | B-3101 |

## 5. Lens C: data, API and logic (backend developer and tester)

Source: `docs/research/context-readiness/notes/lens-c-data.md`. 56 rows.

| Row | Line | Mark | Why (proof) or reason not checked |
|---|---|---|---|
| C1 | Things: names and meaning | G-1402 | GOOD for names; meanings see G-1402 / Agent 5 reads: Name yes (harness/src/context/records.ts:89-98). means no; see C-1402 |
| C2 | Things: how many (e.g. "14 in the week") | C-3201 | C-3201 / Agent 5 reads: NOT READ: no reader in harness/src (grep, SEEN) |
| C3 | Fields: name, type, required, many | GOOD | Yes, records.ts:89-98 / GOOD (GC 3/3 things, MB 129 fields) |
| C4 | Field limits (length, range, "before 12 noon") | C-1402 | C-1402 (cited) / Agent 5 reads: Only in shared/generated (harness/src/generators/data/things.ts:40). Not in the prompts. |
| C5 | Links between things (refers_to) | GOOD | Yes, shown in thingLine (records.ts:95) / GOOD. GC: 0 dangling refs (SEEN, own check). MB: 448 links point to screens outside the 7-screen partial book, explained by meta.only |
| C6 | Field written by (server or role) | C-3202 | GOOD on the book side (MB 129/129). Reader gap: C-3202 / Agent 5 reads: Kept in app model (harness/src/intake/convert/things.ts), not printed in worker text |
| C7 | Field seen by | C-3202 | C-3202 / Agent 5 reads: Kept in app model only; not printed in harness/src/context |
| C8 | Ownership of a thing: who reads and changes which rows | G-3204 | G-3204 / Agent 5 reads: NOT READ: thingLine (records.ts:89-98) prints no whose; no other reader in harness/src |
| C9 | Ownership per call | G-3204 | GOOD for the call. Row-level rule: G-3204 / Agent 5 reads: Yes (records.ts:58-61) |
| C10 | Deletion of a thing (states removed, deleted, taken off) | GOOD | Yes, state names in thingLine / GOOD (MB: Person deleted, Bread removed, MorningBread taken_off) |
| C11 | Deletion of personal data: what is erased, what is kept, how long | G-3206 | G-3206 / Agent 5 reads: lines not read (C-1403). No erasure rule |
| C12 | Call name, method, path | GOOD | Yes (records.ts, calls.ts) / GOOD (MB 52/52, GC 10/10) |
| C13 | Inputs: name, type, required, reference | GOOD | Yes (intake/convert/calls.ts:42) |
| C14 | Input choice values | B-3202 | B-3202 |
| C15 | Input limits (length, range) | G-3208 | G-3208 |
| C16 | Outputs: name, type, with_error | GOOD | Yes |
| C17 | Errors: code, when, status | GOOD | Yes (records.ts:57, :60). Status default 409 (operations/schema.py:78) / GOOD (MB: 30 distinct codes in 52 calls; codes shared across calls via commonErrors, records.ts:19-30) |
| C18 | Sign-in and who may call | GOOD | Yes (records.ts:58-61) |
| C19 | Paging | GOOD | Yes (records.ts:64) / GOOD (MB 11/52 with a rule; GC "none" on all 10) |
| C20 | Search | GOOD | Yes, as prose. No search field / GOOD in MB ("search for a name ... without internet"). No search rule in GC |
| C21 | Filter | B-3202 | B-3202 |
| C22 | Sort | GOOD | Yes (in paging) |
| C23 | Double tap, repeated call | P-3201 | GOOD (MB). GC: P-3201 / Agent 5 reads: Yes (records.ts:63). Tests generated: TC-06 "two fast taps send one call" (harness/src/checks/typed/index.ts:54) |
| C24 | Lost answer | GOOD | Tests generated: TC-08 (checks/typed/index.ts:55) |
| C25 | Two people at once | G-3203 | G-3203 / Agent 5 reads: Error codes yes. No generic rule |
| C26 | Live updates (others change it while a screen is open) | B-2101 | GOOD (MB). GC: see B-2101 (trace list) / Agent 5 reads: Yes (records.ts:64) |
| C27 | Reloads after a write | P-3201 | P-3201 / Agent 5 reads: Yes (records.ts:65) |
| C28 | All or nothing | GOOD | Yes (records.ts:63) |
| C29 | Limits on the server (rate, counts, quota) | GOOD | Yes as error text / GOOD for the error. The counting rule is prose only |
| C30 | Business rules (text, exceptions, figures) | GOOD | Yes (records.ts:69-78; used.ts:29-33) / GOOD (MB 105, GC 7). All 210 rule links in MB tests resolve (SEEN, own check) |
| C31 | Formulas and sums | GOOD | Compiled, no eval (generators/data/formulas.ts); checked by intake/checks/calculator.ts / GOOD (MB: Order.total = sum(breads.count * breads.price)) |
| C32 | Status changes: states and moves | B-3203 | GOOD for MB (all 6 state machines pass, SEEN). GC Booking: B-3203 / Agent 5 reads: States yes. Moves reach the worker only through the screen's actions (context/sheet/behaviour.ts:43-64). No reachability check in harness |
| C33 | Time zones | G-3201 | G-3201 (GC gap) |
| C34 | Money: whole number in the smallest unit | GOOD | Type yes. Backend bigint (harness/src/backend/schema-file.ts:42) / GOOD (rule present) |
| C35 | Money: currency and decimals | G-3202 | G-3202 / Agent 5 reads: Decimals: NOT READ (no reader). Currency comes from the command line answers (intake/convert/app-facts.ts:21) |
| C36 | Money: where the currency is decided | B-3201 | B-3201 |
| C37 | Prices copied at the time of the order | GOOD | Yes as prose / GOOD. Price change error price_changed (MB) |
| C38 | Tax, rounding, VAT | G-3207 | G-3207 |
| C39 | Cut-off times and days | GOOD | Yes (app-block.ts:33) |
| C40 | Cancel | GOOD | Yes / GOOD (GC RUL-004: cancel 2 hours before start, gives the place back) |
| C41 | Refund | G-3207 | G-3207 / Agent 5 reads: Not in book |
| C42 | Waiting list and promotion (GC) | B-3203 | B-3203 / Agent 5 reads: Rule yes. The move that promotes is missing |
| C43 | Realistic sample data, typical set | GOOD | Yes: demo rows, story day (intake/convert/app-facts.ts:6-13) / GOOD (both samples realistic: "Berger", "Morning Flow", names and prices) |
| C44 | Sample data: full, broken, empty sets | G-3209 | G-3209 / Agent 5 reads: Starting-state names read by the harness (see agent 5 notes, section 3) |
| C45 | Recipes for each thing (more, empty) | NOT CHECKED | Reader NOT CHECKED |
| C46 | Worked examples for formula rules | GOOD | Yes (records.ts:70-78) / GOOD for formula rules (MB 9/105 have one; each formula has one) |
| C47 | Worked examples for numeric rules without a formula | G-3210 | G-3210 / Agent 5 reads: Yes if present |
| C48 | Test lines (given, when, then, rules) | GOOD | Yes (context/sheet/test-lines.ts:9-16) |
| C49 | Outside services: name, what for, features | G-3205 | G-3205 / Agent 5 reads: Spec reads it (agent 1 notes, book_package.py:244-273), but the book does not keep it |
| C50 | Messages to the phone (SMS code, notices) | GOOD | Yes via screens |
| C51 | Outside service down: what the bakery sees | GOOD | Yes (state names) / GOOD for the bakery side |
| C52 | Outside service down: what the code and the user see; timeout, retry | G-3205 | G-3205 |
| C53 | No internet | GOOD | Yes; test TC-11 generated (checks/typed/index.ts:56) |
| C54 | The change reader and SMS or real payment | B-3205 | B-3205 / Agent 5 reads: harness/src/changes/wishes/read-wish.ts:35,80 refuses SMS codes and real payments as not possible. The book builds SMS sign-in (MB MSG-001) |
| C55 | Generated server: row-level checks | G-3204 | G-3204 |
| C56 | Time type | B-3204 | B-3204 |

## 6. Lens D: accounts, money and messages (privacy and store rules)

Source: `docs/research/context-readiness/notes/lens-d-money.md`. 27 rows.

| Row | Line | Mark | Why (proof) or reason not checked |
|---|---|---|---|
| D1 | Sign-up | GOOD | Yes: harness/src/generators/app/routes.ts:28,117; area calls harness/src/context/group-block.ts:72 |
| D2 | Sign-in | G-3302 | GOOD (see G-3302 for social) / Agent 5 reads: Yes: routes.ts:28, group-block.ts:72 |
| D3 | Guest | G-3302 | G-3302 / Agent 5 reads: Yes for sign_in (routes.ts:28,35) |
| D4 | Forgot password | G-3304 | GOOD for email. Phone-code recovery: G-3304 / Agent 5 reads: Yes (screens via routes.ts; calls via group-block.ts:72) |
| D5 | Roles | GOOD | Yes: routes.ts:117 (roles), routes.ts:29-35 (first screen per role) |
| D6 | Delete account | B-3302, G-3206 | GOOD for the flow. Subscription warning: B-3302. Erasure and retention: G-3206 (lens C) / Agent 5 reads: Yes (calls via group-block.ts:72; screen via routes) |
| D7 | Payments (does the app take money) | G-3303, G-3305 | G-3303, G-3305 |
| D8 | Prices | G-3202 | G-3202 (lens C) |
| D9 | Currency | B-3201, G-1401 | G-1401 (agent-5-needs), B-3201 (lens C) / Agent 5 reads: Yes, but as the CLI answer: harness/src/context/app-block.ts:30 prints "Currency: not decided" when no answer |
| D10 | Tax | G-3207 | G-3207 (lens C) / Agent 5 reads: Yes if a rule (group-block.ts ruleText) |
| D11 | Receipts | G-3207 | GOOD for the screen. Tax format and numbering: G-3207 / Agent 5 reads: Yes (screens via routes) |
| D12 | Refunds | G-3207, G-3303 | G-3303, G-3207 / Agent 5 reads: NOT CHECKED in samples; any refund call would come from the book's own calls |
| D13 | Subscriptions | G-3303 | G-3303 |
| D14 | App store payment rules | B-3302 | B-3302 / Agent 5 reads: NOT READ |
| D15 | Notifications: when | B-3303 | B-3303 / Agent 5 reads: NOT READ by the calls worker (group-block.ts:42-47: calls plus rules only); screen links omit it (harness/src/generators/data/facts.ts:49-52) |
| D16 | Notifications: to whom | B-3303 | B-3303 / Agent 5 reads: NOT READ (links.ts has no to) |
| D17 | Notifications: text | GOOD | Yes: words file via facts.ts:49-52 (textKey) and the scan at facts.ts:100 |
| D18 | Notifications: target screen | GOOD | Yes: facts.ts:49-52 (opens: route(...)) |
| D19 | Notifications: settings | NOT CHECKED | Not checked: GOOD (NOT CHECKED: the link to the field) / Agent 5 reads: Yes: facts.ts:49-52 (switch). That the Settings screen has a field of that name: NOT CHECKED |
| D20 | Camera | B-3304, B-3305 | B-3304, B-3305 / Agent 5 reads: Partly: phone.json has iphone, android, text, part (facts.ts:18); skill harness/skills/phone-abilities/skill.md.txt (roles screen, example, fixer, editor). asked_when and if_refused NOT R… |
| D21 | Location | B-3302, B-3304 | B-3302 (POL-APPLE-LOCATION not mapped), B-3304 |
| D22 | Contacts | G-3301 | G-3301 / Agent 5 reads: NOT READ (no ability) |
| D23 | Calendar (device) | G-3301 | G-3301 / Agent 5 reads: NOT READ |
| D24 | Biometrics | B-3305, G-3301 | G-3301, B-3305 / Agent 5 reads: NOT READ; intake check B23 blocks it at the end (harness/src/intake/checks/machine.ts:90-100) |
| D25 | What happens if refused | B-3304 | B-3304 / Agent 5 reads: NOT READ: phone.json and links.ts omit it; the skill says "The sheet says which" (harness/skills/phone-abilities/skill.md.txt:20) but the sheet has no phone line (harness/src/context/sheet/index.… |
| D26 | Privacy and consent | G-3306 | Screens GOOD. Data inventory: G-3306 / Agent 5 reads: Yes (screens) |
| D27 | Push token (device registration) | GOOD | Yes (area calls) |

## 7. Lens E: words, reach and speed

Source: `docs/research/context-readiness/notes/lens-e-words.md`. 28 rows.

| Row | Line | Mark | Why (proof) or reason not checked |
|---|---|---|---|
| E1 | Tone (voice of the app) | NOT CHECKED | Not checked: GOOD for the words; character NOT CHECKED / Agent 5 reads: words: yes (harness/src/generators/app/words.ts:9). character: NOT CHECKED |
| E2 | Every word, including errors | B-2002 | GOOD for coverage. Conflicts between sentences: B-2002 (trace-start). / Agent 5 reads: yes: harness/src/checks/house/words.ts:1 (HR-07, HR-08: text must come from words) |
| E3 | One name for one thing | G-3411 | G-3411 / Agent 5 reads: NOT CHECKED in harness (grep found no reader of names) |
| E4 | Languages | G-3402 | GOOD for the mechanism. Closed list of two: G-3402 / Agent 5 reads: yes: harness/src/generators/app/words.ts:9, screens.ts:30 |
| E5 | Right-to-left | G-3401 | MISSING for agent 5. G-3401 / Agent 5 reads: NOT READ: no harness reader of direction (grep rtl, direction in harness/src: only intake code) |
| E6 | Long text (grows, wraps, fits a small phone) | GOOD | limits: NOT CHECKED. Large-text rules: harness/skills/large-text-and-dark/skill.md.txt:4-8 / GOOD (rule text). Agent 5 reads the rule through the skill. |
| E7 | Plurals | G-3403 | MISSING. G-3403 (MUST) / Agent 5 reads: yes, the harness knows plural keys: harness/src/generators/app/words.ts:48 (FORM regex), :54-68 (pluralKeys). Nothing feeds it. |
| E8 | Dates | GOOD | yes: runtime harness/template/runtime/app/words/format-core.ts:6-12 (locale from language and country), HR-27 harness/src/checks/house/globals.ts:69 (must use format.day) / GOOD. Time zones: a plain day stays the same d… |
| E9 | Numbers | GOOD | yes: format-core.ts:27 |
| E10 | Units (kg, km, cm, temperature) | G-3404 | MISSING for measured apps. G-3404 / Agent 5 reads: NOT READ (no field) |
| E11 | Contrast | NOT CHECKED | Not checked: GOOD for text on colour. Text on pictures: NOT CHECKED / Agent 5 reads: yes: harness/src/generators/app/contrast.ts:16 (TEXT = 4.5), wired by harness/src/compose/parts.ts:89 (lookProblemsOf) |
| E12 | Touch size | B-3401 | MISSING in practice. B-3401 / Agent 5 reads: the check exists but is NOT CALLED in production: harness/src/checks/look-measures.ts:23 (targetProblems); exported at checks/index.ts:26; only a unit test calls it (harness/… |
| E13 | Screen reader | GOOD | yes: reader into the kit notes (harness/src/generators/app/kit.ts:60); accessibilityLabel is a spoken prop (harness/src/checks/house/words.ts:8) |
| E14 | Text scaling (the phone's text setting) | G-3407 | THIN. G-3407 / Agent 5 reads: yes, the sizes come through; no rule ties them to the phone setting |
| E15 | iPhone versus Android | G-3405 | THIN. G-3405 / Agent 5 reads: prose only; NOT CHECKED whether the harness reads prose rules |
| E16 | Small phones | GOOD | yes: skill loaded for art-director and editor roles (harness/src/roles/art-director.ts:12) |
| E17 | Large phones and tablets | G-3406 | MISSING for tablets. G-3406 / Agent 5 reads: yes, one size |
| E18 | Keyboard (type of keyboard, where the first field sits, keyboard does not hide the button) | NOT CHECKED | Not checked: GOOD for the common types. The rule that the button stays above the keyboard: NOT CHECKED. / Agent 5 reads: yes for the type (by name, GUESS: a field named code gets a number pad; a name not on the list get… |
| E19 | Safe areas (notch, home bar, status bar) | C-3403 | THIN. C-3403 (cut the fixed numbers) / Agent 5 reads: the harness uses SafeAreaView (harness/src/checks/house/imports.ts:28); the numbers themselves are not read by any check |
| E20 | Dark mode | GOOD | yes: harness/src/generators/app/look.ts:16 and dark variant :77; contrast in both modes contrast.ts:25-35 |
| E21 | Offline | NOT CHECKED | Not checked: GOOD for the rules. Reach in harness: NOT CHECKED / Agent 5 reads: NOT CHECKED (prose rules, rule text reaches the screens through works) |
| E22 | Slow network | G-3409 | THIN. G-3409 / Agent 5 reads: NOT READ as a field |
| E23 | Caching | NOT CHECKED | Not checked: GOOD (rule). Reach: NOT CHECKED / Agent 5 reads: NOT CHECKED in harness |
| E24 | Long lists | GOOD | yes, through the skill |
| E25 | Image sizes | G-3410 | MISSING for drawn and photo assets. G-3410 |
| E26 | Start time | G-3413 | THIN. G-3413 (IDEA) |
| E27 | Formal or informal address ("you") | G-3412 | MISSING. G-3412 |
| E28 | Accessibility needs (the user's own list) | C-3402, G-3408 | THIN. G-3408, C-3402 / Agent 5 reads: NOT READ |

## 8. Lens F: trust, business and scale

Source: `docs/research/context-readiness/notes/lens-f-trust-scale.md`. 23 rows.

| Row | Line | Mark | Why (proof) or reason not checked |
|---|---|---|---|
| F1 | Personal data | G-3501 | G-3501 / Agent 5 reads: NOT READ |
| F2 | Health data | G-3501 | G-3501 / Agent 5 reads: NOT READ |
| F3 | Money data | G-3501 | G-3501 (payment flow NOT CHECKED) / Agent 5 reads: NOT READ |
| F4 | Children's data | G-3502 | G-3502 / Agent 5 reads: NOT READ |
| F5 | Consent | G-3503, P-3503 | G-3503, P-3503 / Agent 5 reads: NOT READ |
| F6 | Export of own data | G-3504 | G-3504 / Agent 5 reads: NOT READ |
| F7 | Delete | G-3504 | G-3504 / Agent 5 reads: yes for operations (calls.ts:21); no account delete to read |
| F8 | Report and block user content | G-3505 | G-3505 / Agent 5 reads: NOT READ |
| F9 | Terms | G-3506 | G-3506 / Agent 5 reads: NOT READ |
| F10 | Support contact | G-3506 | G-3506 / Agent 5 reads: NOT READ |
| F11 | Admin screens | G-3507 | G-3507 / Agent 5 reads: yes (people 7 reads; calls.ts:21) |
| F12 | Approvals | G-3507 | G-3507 / Agent 5 reads: yes, but no approval flow is named |
| F13 | Analytics | G-3508 | G-3508 / Agent 5 reads: NOT READ |
| F14 | Error logs | G-3508 | GOOD for user errors; operator log G-3508 / Agent 5 reads: yes (links.ts:33, calls.ts:23) |
| F15 | Consistency: shared names and components | G-1202 | GOOD; scale risk G-1202 / Agent 5 reads: yes (components 8 reads, shared 6, screen_looks 4) |
| F16 | Same job done the same way | NOT CHECKED | Not checked: GOOD (NOT CHECKED at 60 screens) / Agent 5 reads: yes (look.ts:31 for patterns) |
| F17 | Journeys across screens | GOOD | yes (3 reads, source.ts:16-19) |
| F18 | What gets cut by limits | G-1202 | G-1202; scale table below / Agent 5 reads: yes for meta; refusal is not in records |
| F19 | Size of each screen's context | B-3503 | B-3503 / Agent 5 reads: yes |
| F20 | Cost | G-1205 | G-1205 (extra arithmetic below) |
| F21 | Time | G-1205 | G-1205 |
| F22 | Parallel workers drifting apart | B-3502 | GOOD for shared; B-3502 / Agent 5 reads: yes (shared 6 reads); jobs.*.parallel read by no code |
| F23 | Over-specified design making apps alike | G-1004 | GOOD on the book side; palette and state gaps are G-1004 (agent 1) / Agent 5 reads: yes |


Scale rows (the "What happens" table and the verdict lines of the same lens, section 2). These are lens lines too.

| Row | Line | Mark | Why (proof) or reason not checked |
|---|---|---|---|
| F-S1 | Compass package at 20, 60 and 120 screens (parts) | NOT CHECKED | 20 about 3 parts, 60 about 7, 120 about 14. No total cap seen for 120 (NOT CHECKED in the lens: `engine/package_plan.py:55-57`) |
| F-S2 | Spec book at 20, 60 and 120 screens | G-1202 | 20 passes; 60 passes at the limit; 120 refused (`agents/spec/src/mde_spec_agent/lanes/book/sorting.py:40-46`) |
| F-S3 | Harness intake at 20, 60 and 120 screens | B-1403 | 60 passes; 120 blocked at check B5 (`harness/config/settings.yaml:56`) |
| F-S4 | Worst-case cost, every task at its cap (USD 40, 120, 240) | G-1205 | Estimate from settings; above the USD 8 owner ceiling in CLAUDE.md rule 3 is an owner decision (see G-1205 and G-4003) |
| F-S5 | Worst-case wall time (about 2 h, 5 h, 10 h) | G-1205 | Estimate from settings (6 seats, 30 minutes a task). Not measured |
| F-S6 | Per-screen read at 20, 60 and 120 screens | NOT CHECKED | Same per-screen size at 20 and 60. At 120 the global sheet grows with components and paths; not measured |
| F-S7 | Cross-screen drift at 20, 60 and 120 screens | NOT CHECKED | Shared components and paths checked at 20 and 60 only; no drift test at 120 (NOT CHECKED in the lens) |
| F-V1 | Verdict: 20 screens | NOT CHECKED | Fits the code path end to end (Compass, Spec, harness). Real quality not tested (no model run) |
| F-V2 | Verdict: 60 screens | G-1205 | Fits, at the exact limit, with no room for one added screen; worst-case spend is above the build cap in settings |
| F-V3 | Verdict: 120 screens | G-1202 | Not possible today: Spec refuses; the harness check would also refuse. Needs area books and two limits raised together (B-3501) |
## 9. Owner brief lines

The owner's brief names six lenses: A people and screens (user and UX designer); B look and motion (visual and motion designer); C data, API and logic (backend developer and tester); D accounts, money and messages (privacy and store-rules review); E words, reach and speed; F trust, business and scale.

The lines of each lens are the rows in sections 3 to 8 above, as the lens files wrote them. The full text of the owner's brief was not in the notes I was given, so I cannot check each line against the brief word by word. Two checks the owner listed by name are row E11 (contrast) and row E12 (touch size). Rows D26 and D27 (the "extra A" and "extra B" rows in `notes/lens-d-money.md`) were added by the collector. Rows F-S1 to F-V3 come from the scale table and verdict lines in lens F.

NOT CHECKED rows are the place to start in the morning. Each one says what to open.

