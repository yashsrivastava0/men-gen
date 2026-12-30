# Lens F: trust, business and scale

Contents
1. Coverage table (every line of the lens)
2. Scale table: 20, 60 and 120 screens
3. What an expert would complain about
4. Findings (block 35)
5. NOT CHECKED

Labels: SEEN (opened it), INFERRED (worked out from SEEN facts), GUESS (a guess).
Agent 5 reads = the harness reads the key or the field. "NOT READ" means no hit in `harness/src`.
Related notes (cited, not repeated): agent-1 G-1003, G-1004; agent-3 G-1202, G-1205, B-1201; agent-5-needs B-1403.

---

## 1. Coverage table

| # | Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|---|
| 1 | Personal data | 1 (slot `data.sensitive`), 3 | none for a field (`things[].fields` has no sensitivity mark) | NOT READ | G-3501 |
| 2 | Health data | 1 (enum option `health`) | none | NOT READ | G-3501 |
| 3 | Money data | 1 (enum option `financial`); 3 has no payment record | none | NOT READ | G-3501 (payment flow NOT CHECKED) |
| 4 | Children's data | 1 (no children option); frame 03 only as a business example | none | NOT READ | G-3502 |
| 5 | Consent | 3 uses "consent" for scope deferral only | none for data or messages | NOT READ | G-3503, P-3503 |
| 6 | Export of own data | none | none | NOT READ | G-3504 |
| 7 | Delete | 3 has DELETE for a booking only (sample OPR-007); no account delete | `operations` (method DELETE) | yes for `operations` (`calls.ts:21`); no account delete to read | G-3504 |
| 8 | Report and block user content | none (only `who_sees_what` in needs checklist N14) | none | NOT READ | G-3505 |
| 9 | Terms | none | none | NOT READ | G-3506 |
| 10 | Support contact | none (`support` appears only in content packs) | none | NOT READ | G-3506 |
| 11 | Admin screens | 1 roles (frame 06), 3 `people` and `operations.who` | `people`, `operations[].who` | yes (`people` 7 reads; `calls.ts:21`) | G-3507 |
| 12 | Approvals | 1 slot `onboarding.approvals` (frame 11); `org.approvers` (frame 17, enterprise only) | `people`, `operations[].who` | yes, but no approval flow is named | G-3507 |
| 13 | Analytics | content packs only (17 hits); no frame | none | NOT READ | G-3508 |
| 14 | Error logs | user errors GOOD (`everywhere` EVR-001, EVR-002; `operations[].errors`); operator log missing | `everywhere`, `operations[].errors` | yes (`links.ts:33`, `calls.ts:23`) | GOOD for user errors; operator log G-3508 |
| 15 | Consistency: shared names and components | 3 | `components` (14 in sample), `shared`, `screen_looks` | yes (`components` 8 reads, `shared` 6, `screen_looks` 4) | GOOD; scale risk G-1202 |
| 16 | Same job done the same way | 3 | `patterns` (1 in sample), `screen_looks.same_in_all` | yes (`look.ts:31` for `patterns`) | GOOD (NOT CHECKED at 60 screens) |
| 17 | Journeys across screens | 3 | `paths` (2 in sample) | yes (3 reads, `source.ts:16-19`) | GOOD |
| 18 | What gets cut by limits | 1 (parts of 6 features and 9 screens), 3 (60 refused), 3 (capacity deferral needs consent) | `meta.size`, refusal text | yes for `meta`; refusal is not in records | G-1202; scale table below |
| 19 | Size of each screen's context | 3 (sheet caps), Spec card budgets | `screen_looks`, `components` | yes | B-3503 |
| 20 | Cost | 3 and harness settings | none | harness only (settings) | G-1205 (extra arithmetic below) |
| 21 | Time | 3 and harness settings | none | harness only (settings) | G-1205 |
| 22 | Parallel workers drifting apart | harness settings | `shared` | yes (`shared` 6 reads); `jobs.*.parallel` read by no code | GOOD for shared; B-3502 |
| 23 | Over-specified design making apps alike | 3 (3 looks, 2 to 3 layouts, pattern options 2 to 3) | `looks`, `patterns` | yes | GOOD on the book side; palette and state gaps are G-1004 (agent 1) |

Good in this lens: the sign-in flag and roles reach agent 5 (`calls.ts:21`, `groups.ts:29`); error texts reach agent 5 (`links.ts:33`); flags reach the content check (`content.ts:96`); the shared components and paths reach agent 5 (intake reads). Agent 3 writes a plain refusal above 60 screens (`sorting.py:40-46`).

---

## 2. Scale table: 20, 60 and 120 screens

Limits found (all SEEN):

| Limit | Value | Where |
|---|---|---|
| Compass parts | 6 features and 9 screens per part | `agents/compass/src/mde_compass/engine/package_plan.py:55-57` |
| Spec book | 60 screens, refused above | `packages/spec-core/src/mde_spec_core/data/book-limits.yaml` (`screens_max: 60`); `agents/spec/src/mde_spec_agent/lanes/book/sorting.py:40-46`; `step_connect.py:34` |
| Spec phase scope | 60 per app phase | `packages/spec-core/src/mde_spec_core/data/spec-config.yaml` (`scope_cap_per_app_phase: 60`) |
| Spec area split | 12 screens per area inside a book | `book-limits.yaml` (`area_screens_max: 12`); `backbone_links.py:121-125` |
| Harness intake | 60 screens, block B5 | `harness/config/settings.yaml:56`; `harness/src/intake/checks/source.ts` (B5, about line 40) |
| Harness seats | 6 workers at once | `harness/config/settings.yaml` (`workers.max: 6`); `harness/src/conductor/decide/start.ts:67` |
| Screen task | USD 2 cost, 30 min, 40 turns | `settings.yaml` (`cost_max.screen 2000000` micro-dollars; `minutes_max: 30`; `turns_max.screen 40`) |
| Build budget | USD 60 | `settings.yaml` (`budget.build 60000000`; the file says these are guesses the owner sets) |
| Screen text | 26,000 characters main, 12,000 ordinary | `book-limits.yaml` (`texts.sheet_main`, `sheet_ordinary`) |

| What happens | 20 screens | 60 screens | 120 screens |
|---|---|---|---|
| Compass package | about 3 parts (INFERRED from 9 per part) | about 7 parts | about 14 parts; no total cap seen in `package_plan.py` (NOT CHECKED) |
| Spec book | passes | passes, exactly at the limit, no headroom | refused: "This app has 120 screens; one build book holds at most 60." (`sorting.py:44-46`). Area books are not built (comment at `sorting.py:43`) |
| Harness intake | passes | passes (60 is allowed) | blocked at B5 unless `intake.screens_max` is raised, and only if Spec has written a book (two numbers, see B-3501) |
| Worst-case cost, every task at its cap | USD 40 (20 x USD 2), under USD 60 | USD 120; stops after about 30 screens | USD 240; stops after about 30 screens |
| Worst-case wall time, every task at 30 min, 6 seats (INFERRED from settings) | about 2 h (4 rounds) | about 5 h (10 rounds) | about 10 h (20 rounds) |
| Per-screen read | same, 26k or 12k characters per screen | same | same, but the global sheet grows with components and paths (not measured) |
| Cross-screen drift | shared components only | shared components and paths; 6 workers | shared components and paths; no test of drift (NOT CHECKED) |

Verdict by scale:
- 20: fits the code path end to end (Compass, Spec, harness). Real quality not tested.
- 60: fits, but at the exact limit with no room for a screen added by a person, and worst-case spend is above the build cap.
- 120: not possible today. Spec refuses. The harness check would also refuse. Needs area books (G-1202) and two limits raised together (B-3501), and a budget the owner sets (G-1205).

---

## 3. What an expert would complain about

1. [MUST] Privacy officer: "Where is the personal data, who can see it, and how long is it kept?" Nothing in the book marks a personal field, and no retention exists anywhere (G-3501).
2. [MUST] Store reviewer: "Where is account deletion and data export?" The sample has DELETE only for bookings (G-3504).
3. [MUST] Kids' app reviewer: "Who is under 16, and who agrees for them?" The only children mention is a business example in frame 03 (G-3502).
4. [MUST] Community app reviewer: "Can a user report or block another user?" Nothing asks (G-3505).
5. [MUST] Owner of a multi-role app: "Who approves a new member, and where is that screen?" Roles reach agent 5, approval flows do not (G-3507).
6. [WORTH IT] Store reviewer: "Where are the privacy policy and support link?" No field exists (G-3506).
7. [WORTH IT] Privacy officer: "The screen says consent. Consent to what?" In Spec, consent means a scope deferral, not data consent (P-3503).
8. [WORTH IT] Operator: "Where are the events and the error log?" None are named (G-3508).
9. [MUST for 61 to 120] Architect: "Why are there two limits of 60, and why is there no area mode?" (B-3501, G-1202).
10. [MUST] Finance: "What does a 60-screen build cost at worst?" Up to USD 120 on the caps, against a USD 60 build cap, and nobody sees the number before the run (G-1205 with the arithmetic above).
11. [WORTH IT] Harness owner: "I set screen parallel to 15. Why do I still get 6?" Because `jobs.*.parallel` is read by no code (B-3502).
12. [WORTH IT] Architect: "Which per-screen budget is the real one?" Two budget sets disagree (B-3503).
13. [IDEA] Designer: "Will 60 screens look alike?" The book gives 3 looks and 2 or 3 layouts per screen, which is good. The palette and state gaps are agent 1's G-1004. A proper test needs a real run.
14. [GUESS] Support lead: "Where is the list of what the app does not do?" The book has `refused` and `not_needed`, but the harness does not read them (C-3502). Not a complaint about trust, only about the human page.

---

## 4. Findings (block 35)

Counts: 8 gaps (5 MUST, 3 WORTH IT), 3 bugs, 4 prompt or slot changes, 2 cuts, 3 ideas. MUST test: 2 downgraded from MUST to WORTH IT (G-3503 and G-3506: the app runs without them in a test build, and only some apps need them). 0 deleted.

### G-3501 · Personal, health and money data are not marked in the book
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 to 3 | apps that store personal, health or money data (almost all with accounts) | FIXED | M | SEEN |
- Missing: a sensitivity mark on each field of `things` and a list of sensitive kinds for the whole app, carried from the Compass answer.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1598-1625` (answer enum: personal_ids, health, financial, none); `harness/src/intake/book-schema.ts` (the `value` and `shared` field shapes have no sensitivity key); `docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book/records.json` (`things` Member has `email`, nothing marks it). Related: G-1003 (agent 1, what a screen shows).
- Harm: a "Members" list in the gym sample shows every member's email to every other member; no masking rule exists. A health-notes field in a coaching app appears in a list row.
- Filled by: Spec, by work out by code. The field names and the Compass answer are enough to mark likely personal fields; the owner confirms the list at Gate 2. No new question.
- Simplest fix: P-3502.
- Cost: 0 questions, 0 calls (folded into the Spec derive step), a few lines of schema.
- My decision: recommended, owner to confirm.

### G-3502 · Children's data has no answer and no age rule
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 | apps used by children or teens under 16 | FIXED | S | SEEN |
- Missing: an option for children in the sensitive-data question, and one rule: under-age users need a parent or guardian step.
- Proof: `slots.yaml:1598-1620` (enum has no children option); `agents/compass/src/mde_compass/catalog/frames/03_business_model.yaml:17` (children appear only as a pricing example).
- Harm: a reading app for 8 to 12 year olds signs a child up with an email and a free "about me" field. No parent step appears in any screen.
- Filled by: Compass, by ask the user (one tap, already asked) plus assume and show for approval: the rule text is a draft for the owner's lawyer, not a legal answer.
- Simplest fix: P-3504.
- Cost: 0 extra questions (the existing tap gets one option); 1 line of draft rule text for approval.
- My decision: recommended, owner to confirm; the legal text is for a lawyer.

### G-3503 · Consent for messages and data use is missing
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 to 3 | apps that send reminders, offers or marketing | SUGGESTION | S | SEEN |
- Missing: a record of what a user agreed to (reminders, offers, data sharing) and a screen to change it.
- Proof: `records.json` (gym sample) `things` Member has `reminder_evening` and `waiting_alert` with no agreement record; `agents/spec/src/mde_spec_agent/views/data/views.yaml:50-54` (the word "consent" means a scope deferral).
- Harm: a notification switch is built on by default, with no record of agreement and no way to turn it off per kind.
- Filled by: Spec, by assume and show for approval, once the Compass answer says the app sends messages.
- Simplest fix: one rule family in the Spec prompt: each message kind gets an opt-in field and a settings row. Plus P-3503 so the word is not misread.
- Cost: 0 questions, 0 calls.
- My decision: downgraded from MUST to WORTH IT: many apps work without it in a test build.

### G-3504 · Export and account deletion are missing from every agent
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 to 3 | apps where a person can create an account | FIXED | S | SEEN |
- Missing: a "delete my account" operation and a "download my data" operation, both reachable from a settings screen.
- Proof: `packages/spec-core/src/mde_spec_core/data/book-limits.yaml` (no such field); sample `operations` OPR-001 to OPR-010 have no account delete and no export (`records.json`); Compass frame 11 asks `auth.account_model` only.
- Harm: the Settings screen has "log out" and nothing else. A store reviewer rejects the build (store rule, not checked here).
- Filled by: Spec, by rule: any app with `sign_in` gets these two operations and a settings row. No question.
- Simplest fix: P-3502.
- Cost: 0 questions, 0 calls, 2 operations per app.
- My decision: recommended, owner to confirm the store rule.

### G-3505 · Report and block of user content is missing
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 | apps where people see other people's posts, messages or profiles | FIXED | S | SEEN |
- Missing: a report and a block action on user-made content, with a moderation place for the owner.
- Proof: no slot or operation (`agents/compass/src/mde_compass/catalog/frames/`, grep for report: none); `needs_checklist.yaml` N14 `who_sees_what` is the only related item.
- Harm: a community board has no report button on a post; a blocked user still sees the feed.
- Filled by: Compass, by one question in frame 06, only when the audience interacts with others. Spec then writes the operations.
- Simplest fix: P-3501.
- Cost: 1 question, only for apps with user content.
- My decision: recommended, owner to confirm.

### G-3506 · Terms, privacy policy and support contact are missing
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 to 3 | apps that go to a store or take personal data | FIXED | S | SEEN |
- Missing: a place in the book for the legal page links and a support contact, and a footer or settings row that uses them.
- Proof: `records.json` has no key for these (top-level list in `book-schema.ts`); `agents/compass/src/mde_compass/catalog/package_text.yaml:158-165` uses "legal" for a licence or approval, not for terms.
- Harm: the settings screen has no "Privacy" or "Help" row. The owner has no field to fill with the URL.
- Filled by: Compass, by ask the user (one short question: where are the links, or leave a placeholder).
- Simplest fix: `meta.contacts` with a support address and two link placeholders; a settings row per placeholder.
- Cost: 1 question, or a placeholder with no question.
- My decision: downgraded from MUST to WORTH IT: a test build needs no links.

### G-3507 · Admin, moderation and approval places are not named
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 to 3 | apps with two or more roles where one role approves or removes others | SUGGESTION | M | SEEN |
- Missing: for each approving role, the list of things it approves or removes, and a screen for it.
- Proof: Compass frame 06 asks `roles.list` (`06_roles.yaml`); frame 11 asks `onboarding.approvals`; `people` and `operations[].who` reach agent 5 (`calls.ts:21`, `app-wide.ts:70`). No approval flow or admin place is named in the book.
- Harm: a booking app with a "staff" role approves new members through an operation with `who: staff`, but no screen lists pending members.
- Filled by: Compass, by one question in frame 06 (already the place for roles). Spec, by rule: an approving role gets one list screen per thing it approves.
- Simplest fix: P-3501 (same question covers reports).
- Cost: 0 extra questions if combined with P-3501; screens added to the book (count against the 60 limit).
- My decision: recommended, owner to confirm.

### G-3508 · Analytics events and the operator error log are missing
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 to 3 | every app that will be measured | FIXED | S | SEEN |
- Missing: a short list of events (what the user did, on which screen) and a rule that events carry no personal fields; an error log for the operator.
- Proof: no analytics key in `book-schema.ts`; `analytics` appears only in content packs (`packages/content/src/mde_content/data/questions/*.yaml`, 17 hits). User-facing errors are fine (`everywhere` EVR-001, EVR-002).
- Harm: a worker adds an analytics call with the email as a property on every screen.
- Filled by: Spec, by assume and show: 5 to 10 events drawn from the operations; the owner confirms.
- Simplest fix: `meta.events` list, one line each, with the screen and the operation it follows.
- Cost: 0 questions if assumed; 1 question if the owner wants a tool.
- My decision: recommended, owner to confirm.

### B-3501 · One limit of 60 sits in two files and must change together
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3, 5 | apps above 60 screens | FIXED | S | SEEN |
- Missing: one source for the screen limit.
- Proof: `packages/spec-core/src/mde_spec_core/data/book-limits.yaml` (`screens_max: 60`); `harness/config/settings.yaml:56` (`intake.screens_max: 60`); the harness check B5 in `harness/src/intake/checks/source.ts`.
- Harm: someone raises the harness value to 120. Spec still refuses at 61, so the build stops at the book step, with a message that names the wrong number.
- Filled by: work out by code: the harness reads the count from the book, the Spec limit is the only setting.
- Simplest fix: keep one number in `book-limits.yaml` and have the harness read it from the book's own meta.
- Cost: 0 questions, 0 calls; small code change (not to be made in this research).
- My decision: recommended after G-1202 is decided.

### B-3502 · Per-job `parallel` values are checked but read by no code
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 | anyone tuning the harness | FIXED | S | INFERRED |
- Missing: a reader for `jobs.*.parallel`, or removal of the field.
- Proof: `harness/config/settings.yaml` (screen `parallel: 15`, fixer `parallel: 4`, and others); `harness/src/config/schema.ts:15` (accepted, 1 to 100); `harness/src/conductor/decide/start.ts:67` (seats come from `workers.max` only). `grep` for `.parallel` in `harness/src` found no reader (INFERRED: a destructured read could be missed; NOT CHECKED beyond grep).
- Harm: someone sets screen `parallel` to 15 expecting 15 screen workers at once. Six run, and nothing says why.
- Filled by: work out by code.
- Simplest fix: remove the field or add a per-job cap in `start.ts` and a note in settings.
- Cost: 0.
- My decision: owner to choose remove or wire.

### B-3503 · Two budgets for the text a screen worker reads disagree
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3, 5 | every app; worst at 60 and 120 | AGENT 5 DECIDES | S | SEEN |
- Missing: one number per screen worker in one unit.
- Proof: `packages/spec-core/src/mde_spec_core/data/spec-config.yaml` (`card_target: 2500`, `card_hard: 3000`, `task_read_budget: 28000` tokens, `token_factor_chars_per_token: 3.0`); `book-limits.yaml` (`texts.sheet_main: 26000` characters, `sheet_ordinary: 12000`, `portion_tokens_max: 28000`). A 26,000-character sheet is about 8,700 tokens at 3 characters a token, which is 3 times `card_hard`.
- Harm: the book writes a main-screen sheet that the card budget calls too big, or the reverse. Which one agent 5 obeys is not clear (NOT CHECKED whether `spec-config` is read by the harness).
- Filled by: leave to agent 5 once it is clear which budget governs; the lead decides.
- Simplest fix: state in one file which budget the worker gets, and check it against one sample.
- Cost: 0 questions; one sample run offline.
- My decision: owner to confirm which file is current.

### P-3501 · Compass roles question: add who approves, removes and reports
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps with roles | FIXED | S | SEEN |
- Missing: the roles question asks what each role may change, but not who approves or who reports.
- Proof: `agents/compass/src/mde_compass/catalog/frames/06_roles.yaml` (`style_guide` and examples); answers the gap of G-3505 and G-3507.
- Harm: no approval or report place is asked for, so none is built.
- Filled by: Compass, by ask the user (one question, only when roles or user content exist).
- Simplest fix: add to the style guide: "Ask who approves or removes what, and whether people can report or block each other, only when there are two roles or user content." Old text: "Propose the roles you can already see in the idea as a checklist and ask what each may approve or change." New text: add the two sentences above.
- Cost: 1 question, and only for multi-role or social apps.
- My decision: recommended.

### P-3502 · Spec: flag personal fields; add account operations when sign-in exists
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | apps with sign-in or personal data | FIXED | M | SEEN |
- Missing: the Spec prompt does not ask for a sensitivity mark, nor for account deletion and export.
- Proof: `agents/spec` prompts (the book writer); records.json `things` fields have no mark (SEEN in sample); G-3501, G-3504.
- Harm: as G-3501 and G-3504.
- Filled by: Spec, by prompt change. No question.
- Simplest fix: add to the book prompt: "Mark each field with `sensitive`: personal, health, financial, children or none. If the app has sign-in, add a delete-account and an export operation, and a settings row for each."
- Cost: 0 questions; slightly more output tokens per call (GUESS: a few hundred).
- My decision: recommended, owner to confirm.

### P-3503 · Rename "consent" in the G1.5 wording
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app that reaches G1.5 | FIXED | S | SEEN |
- Missing: a clear name for the scope decision, so it is not read as data consent.
- Proof: `agents/spec/src/mde_spec_agent/views/data/views.yaml:50-54` (`consent_kinds`); `service.py:551-559` (`consent_required`).
- Harm: a privacy officer reads the G1.5 screen and thinks users agreed to data use. Also the check for data consent (G-3503) would collide with the name.
- Filled by: Spec, by prompt or wording change.
- Simplest fix: rename the scope decision to "scope decision" or "release choice" in the words file, keep the code key.
- Cost: 0.
- My decision: recommended.

### P-3504 · Compass sensitive-data question: add children
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 | apps used by children or teens | FIXED | S | SEEN |
- Missing: the `data.sensitive` enum has no children option.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1598-1620`.
- Harm: as G-3502.
- Filled by: Compass, by ask the user (the existing tap gets one more option).
- Simplest fix: add `children` to the enum, with a label "children or teens" in en and hi, and let Spec read it into G-3502's rule.
- Cost: 0 extra questions.
- My decision: recommended, owner to confirm the wording (legal text left to a lawyer).

### C-3501 · Add trust items only when a flag asks for them
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app (prevents bloat) | FIXED | S | SEEN |
- Missing: a gate, so that G-3502 to G-3508 items appear only when the answer calls for them.
- Proof: the gating is the same rule as G-3503 to G-3507, in the same prompts.
- Harm if not done: every app gets a report button, a children step and a consent screen, which adds screens and looks alike.
- Filled by: Spec, by rule (no question).
- Simplest fix: one line in the book prompt per item: "only when the flag says so".
- Cost: 0.
- My decision: recommended. This is the cut that keeps trust items from over-building.

### C-3502 · Book keys that agent 5 does not read
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | nobody in the build (human pages only) | SUGGESTION | S | INFERRED |
- Missing: nothing; this is a cut.
- Proof: no hit in `harness/src` for `ideas`, `decisions`, `not_needed`, `refused`, `names`, `name_requests`, `research`, `page` (INFERRED, grep only). `offers` has 1 read and `open_points` 2.
- Harm if not done: none for the build. The file is larger and harder to read.
- Filled by: n/a.
- Simplest fix: keep them in the human page, not in the build records; decide after the other lenses.
- Cost: none in context (not read). Saves file size.
- My decision: owner's call; no build impact.

### I-3501 · Offline dry run at 120 screens with a synthetic package
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | a team that wants the 120 answer before any model call | SUGGESTION | M | GUESS |
- Missing: evidence for 120 screens. The sample book has 8 screens in its screen looks and 26 in the Compass sample; no 61-plus book exists (G-1403 in agent 5 notes).
- Proof: `docs/compass/outputs/` (26-screen sample, per agent 1 notes).
- Harm if not done: the 120 answer stays a guess.
- Filled by: work out by code, offline, with mock calls only (no keys, no `LLM_MODE`).
- Simplest fix: generate a 120-screen package by copying screens with new IDs, run the offline sort step, read the refusal and the part counts.
- Cost: 0 money, no questions, about an hour of time.
- My decision: owner to decide; it is a test, not a design change.

### I-3502 · A per-app data and store sheet, built from the book
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps going to a store | SUGGESTION | M | GUESS |
- Missing: one page listing what personal data exists, where it is kept, who sees it, how it is deleted, what is reported, contacts and age rating.
- Proof: built from G-3501 to G-3506 fields.
- Harm if not done: the owner assembles it by hand before submission.
- Filled by: Spec, by work out by code, from the book.
- Simplest fix: a generated markdown page in the build folder (the human page, not the build input).
- Cost: 0 questions; 0 calls.
- My decision: idea only.

### I-3503 · Admin place per approving role, from the book
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps with approvers (G-3507) | SUGGESTION | S | GUESS |
- Missing: a generated admin list screen per approving role, so the owner can see who is pending.
- Proof: G-3507 (the approval operations already carry `who`).
- Harm if not done: approval works but the people who approve have no list.
- Filled by: Spec, by rule.
- Simplest fix: one screen template per approving role in the Spec prompt.
- Cost: screens added; counts against the 60 limit.
- My decision: idea only.

---

## 5. NOT CHECKED

- Harness screen worker prompts: I did not read the prompt that a screen worker gets, so I cannot say what it sees of the global sheet.
- Whether `spec-config.yaml` budgets are read by the harness (B-3503).
- The release cap number used by the product plan (`lanes/product/plan`): grep found no clear number.
- Store rules (account deletion, reporting, privacy URL, age rating): stated from general knowledge, not checked against the current store documents. No legal review was done.
- Payment flows: the book has no payment record, and I did not look at how a payment screen would be built.
- Real cost, real time and real drift at 20, 60 and 120 screens: no model call was made (no keys, no `LLM_MODE`). All numbers above are worst cases from settings.
- The Compass 6 and 9 part split at 60 and 120 screens: the arithmetic is INFERRED; the total number of parts was not run.
- Whether the `size` band "large" changes any limit.
- `patterns` and `screen_looks` at 60 screens: only the one-screen sample was read.
- Meaning of `jobs.*.parallel` (B-3502): grep only; no runtime check.
