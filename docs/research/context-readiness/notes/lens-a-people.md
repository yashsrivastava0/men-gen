# Lens A: people and screens (user and UX designer)

Contents

1. Method and labels
2. Coverage table (every line of the lens)
3. What a UX designer would complain about
4. Findings (block 30)
5. Cuts and ideas summary
6. NOT CHECKED

---

## 1. Method and labels

- Sample read: `docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book/records.json` (8 screens, 1 role, 2 everywhere lines). SEEN.
- Code read: Compass slots (`agents/compass/src/mde_compass/catalog/slots.yaml`), Spec book schemas (`agents/spec/src/mde_spec_agent/lanes/book/...`), spec-core records types (`packages/spec-core/src/mde_spec_core/book/*.py`), harness intake and context (`harness/src/intake/convert/*.ts`, `harness/src/context/**`, `harness/src/generators/app/*.ts`).
- Notes read to avoid repeats: `agent-1.md`, `agent-3.md`, `agent-4.md`, `agent-5-needs.md`, `trace-start.md`, `trace-list.md`. Existing IDs are cited, not repeated.
- Labels: SEEN (I opened it), INFERRED (worked out from SEEN facts), GUESS (a guess), DID NOT RUN.
- Ran: two grep sweeps and one read of the sample file. No model call, no key, no test run. `.env` never opened.

---

## 2. Coverage table

Columns: the line of the lens; the agent that writes it; the records.json key (or "none"); whether agent 5 reads it (with proof path); the grade (GOOD, a finding ID, or NOT CHECKED).

### 2.1 Roles and their use

| Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|
| Each role (who they are) | 1 (`roles.list`, slots.yaml:671), 3 (`Person`) | `people[]` (id, name, first_screen, main_places, lines) | YES, as `person X: <lines>` (`harness/src/intake/convert/app-facts.ts:33`, `harness/src/context/app-block.ts:32`) but topics are lost | B-3001 |
| Goal (what they want) | 1 (`roles.list` field `goal`), 3 (`RoleRec.goal`, `plan/schema.py:42-47`) | `people[].lines` topic `wants` only | Only as flat text, no topic label (app-facts.ts:33) | G-3001 |
| What they did just before | 3 (`routes[].opened_from`) | `routes[].opened_from` | NOT CHECKED (no harness hit found for `opened_from` in this pass) | NOT CHECKED |
| What they do next | 3 (`actions[].leads_to`, `routes[].after_leaving`) | `works[].actions[].leads_to`, `routes[].after_leaving` | YES, `harness/src/context/sheet/behaviour.ts:58` (`go`), `index.ts:24` (`after leaving`) | GOOD |
| What they worry about | 3 (`paths[].steps[].worries`) | `paths` | NO, not printed (`group-block.ts:14-19`) | B-1404 (agent-5-needs) |
| Frequency, skill, pain points, success measure | 3 (`PersonaRec`, `plan/schema.py:65-73`) | none in records.json | NO | G-3001 |

### 2.2 First use, daily use, onboarding

| Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|
| First-time use | 3 (`works[].moments`, `very_first`/new-phone moment) | `works[].moments[]` (`SCR-001.moment.new_phone` in sample) | YES, `behaviour.ts:66-72` | GOOD (trace-start row 13) |
| Daily use (came back) | 3 (`moments`, `opened_again`) | `works[].moments[]` | YES, same path | GOOD (trace-start row 13) |
| Daily use: how dense the screen should be | 1 (none), 3 (none) | none | NO | G-3001 |
| Onboarding: where the app starts | 3 (`routes[].sign_in`, start screen kind) | `works[].kind = start`, `routes[]` | YES, `harness/src/generators/app/routes.ts:29-37` | GOOD for the start screen; G-2001 for the signed-in case |
| Onboarding: when a permission is asked | 3 (`phone[]`, PHN-01 `asked_when`, `if_refused`) | `phone[]` | Partly (`phone` read by harness, NOT CHECKED which fields) | GOOD in the book; NOT CHECKED in the harness |
| Onboarding: tour or first-run hints | none | none | NO | I-3002 (IDEA) |

### 2.3 Tabs, pop-ups, back, deep links

| Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|
| Tabs: which screens are in the bottom bar | 3 (`people[].main_places`, `look.navigation`) | `people[].main_places` (max 5, `data/book-limits.yaml:19`) | YES, `harness/src/generators/app/places.ts:24-35` | B-3002 (silent cut at 5) |
| Tabs: the words on each tab | none in the book | none (`works[].job`, `routes[].name` only) | Scaffold uses the full screen title (`harness/src/generators/app/screens.ts:45`, `:54`) | G-3002 |
| Pop-ups, sheets, dialogs | 3 (pattern topic `sheet`, `patterns/schema.py:11`; per action `danger`, `leads_to`) | `patterns[]`, `works[].actions[]` | Patterns YES (context); per-action "is a sheet" NO field | G-3005 (partly) |
| Back: where the way back leads | 3 (`routes[].back`) | `routes[].back` (empty for SCR-001 in sample) | YES, `context/sheet/index.ts:24` | G-2003 (cited, not repeated) |
| Deep links: path and values | 3 (`routes[].path`, `needs`, `from_outside`) | `routes[]` | YES, `generators/app/routes.ts` | GOOD |
| Deep link to a missing item | 3 (`routes[].when_missing`) | `routes[].when_missing` | YES (`sheet/index.ts:24`); sample values NOT CHECKED | GOOD (schema); sample NOT CHECKED |

### 2.4 Each screen: parts, layout, buttons, undo

| Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|
| Each screen's parts and their order | 3 (`works[].parts`, `order.parts`) | `works[].parts[]` | YES, `harness/src/intake/convert/screens.ts:49` | GOOD |
| Layout choices (zones, bar, action place) | 3 (`screen_looks[].layouts`) | `screen_looks[]` | NOT CHECKED in harness (`screen_looks` not in the harness read list of agent-5-needs) | NOT CHECKED |
| Every button and its result | 3 (`works[].actions[]`: `does`, `sends`, `leads_to`, `says`) | `works[].actions[]` | YES, `context/sheet/behaviour.ts:45-61` | GOOD |
| Undo and confirm | 3 (`actions[].danger`, free text, `schema.py:115`) | `works[].actions[].danger` | Printed (`behaviour.ts:51`); harness reads quotes in it as "asks first" (`screen_given.py:252`, Spec side) | G-3005 |

### 2.5 States

| Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|
| Loading | 3 (`works[].modes` loading, `parts.modes`) | `works[].modes[]`, `parts[].modes` | YES | GOOD for the start screen (trace-start row 11); first load of lists G-2101 |
| Empty | 3 (`parts` empty state, `patterns` empty_state) | `works[].parts[]`, `patterns[]` | YES | G-2108, G-2101 (cited) |
| Error | 3 (`modes` error, `actions[].failures`, `everywhere` failed) | `works[].actions[].failures`, `everywhere[]` | YES | GOOD (trace-list row 25) |
| Offline | 3 (`actions[].no_internet`, `everywhere` no_internet) | `works[].actions[].no_internet`, `everywhere[]` | YES, `behaviour.ts:60` | GOOD (trace-start row 12) |
| Success | 3 (`actions[].says`, confirmation screen) | `works[].actions[].says` | YES, `behaviour.ts:52` | GOOD (SCR-004 `booking_confirmed` in sample) |
| Disabled (button stays grey and says why) | 3 (`actions[].works_when[].says_otherwise`, `locked`) | `works[].actions[]` | YES, `behaviour.ts:51` | GOOD |
| Not allowed | 3 (`routes[].not_allowed`) | `routes[].not_allowed` (empty for SCR-001 in sample) | YES, `sheet/index.ts:23` | G-2001 (cited) |
| Very full (longest text, fullest list) | 3 (`parts[].longest`, `schema.py:75`) | `works[].parts[].longest` | YES, if the sheet prints it (NOT CHECKED which sheet line) | GOOD for text; long lists G-2107 |
| Photo or file missing or too big | 3 (none) | none | NO | G-3003 |

### 2.6 Forms and input

| Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|
| Fields: type, required, limits, starts as | 3 (`works[].inputs[]`, `screen_works/schema.py:85-96`) | `works[].inputs[]` | YES, the sheet prints type, required, limits, starts as (`behaviour.ts:36-37`) | GOOD |
| Field checks: when, by whom, what is said | 3 (`inputs[].when_wrong`) | `works[].inputs[].when_wrong` | YES, `behaviour.ts:38` | GOOD |
| Keyboards (email, number, phone) | 3 (`inputs[].type`, `FieldType`, `works.py:112-127`) | `inputs[].type` | The sheet prints the type (`behaviour.ts:36`); the scaffold field has no keyboard prop (`generators/app/screens.ts:87`) | G-3004 (return key, next field) |
| Return key, next field, submit | none | none | NO | G-3004 |
| Drafts (what is kept, and for how long) | 3 (`inputs[].kept`, `routes[].after_leaving`) | both | YES, both | G-2002 (contradiction in the sample) |
| Photo and file upload: size, formats, source, refused | 3 (`FieldType` `picture`, `file`; no fields for these rules) | `inputs[].type`, `inputs[].limits` (text length, `screen_works/schema.py:92`) | NO | G-3003 |

### 2.7 Pictures and look (the parts people see)

| Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|
| Pictures per screen | 3 (`screen_layouts` picture placement); 1 (`look.pictures`) | `looks[].pictures` ("None" in sample), `screen_looks[].layouts[].zones` | Look: YES; per-screen picture: NOT CHECKED | G-1005 (agent-1, cited) |
| Icons | 1 and 3 (`look.icons`: one line in sample) | `looks[].icons` | YES | G-1004 (cited) |

---

## 3. What a UX designer would complain about

1. **"Who is this person, really?"** The app knows a member's name and screens, but not how often they come, on what device, or what they fear. Screen density and defaults depend on this. (G-3001)
2. **"The admin sees the member's private notes."** Role lines are flattened, so "never sees" reads like a fact about the role. (B-3001)
3. **"Which tabs are in the bar, and why is my screen missing from it?"** Spec cuts silently at five. (B-3002)
4. **"The tab says 'Your booked classes and waiting places'."** No short word is written for a tab. (G-3002)
5. **"Photos fail at random."** Uploads have a type but no size, format, source or refused rule. (G-3003)
6. **"I press return and nothing happens. The next field is not focused."** Form submit and next-field order are not written. (G-3004)
7. **"Did I just delete it, or can I undo?"** Each action has a free-text `danger` line. No rule says confirm or undo. The text is also used by a quote-mark check. (G-3005)
8. **"The text is too small for my grandmother, and the screen reader says 'button'."** Accessibility is optional and the book does not fill it. (G-3006)
9. **"The same button is 'Book' on one screen and 'Reserve' on another."** Covered by the words rule (`words` read as keys), not a finding here. Cross-screen word consistency is NOT CHECKED in this lens.
10. **"Why is the first question in the file and nowhere in the app?"** `first_question` is written for every screen and never read by the harness. (C-3001)

---

## 4. Findings

### B-3001 · Role lines lose their topic, so "never sees" reads as a fact

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (and 5 for the read) | every app with more than one role | FIXED | S | SEEN |

- Missing: the topic of each role line (`wants`, `may_see`, `may_change`, `never_sees`) in the text agent 5 reads.
- Proof: `packages/spec-core/src/mde_spec_core/book/base.py:44-47` (`Line` has `topic`); `packages/spec-core/src/mde_spec_core/book/works.py:17-18` (topic list in the comment); `harness/src/intake/convert/app-facts.ts:33` (`who: p.lines.map((l) => l.text)`, topic dropped); `harness/src/context/app-block.ts:32` (prints `person X: <who>`).
- Harm: the admin role has `never_sees: member bank details`. The worker reads `person admin: member bank details` and shows the member's bank field on the admin's list screen.
- Filled by: work out by code. No question to the user.
- Simplest fix: in `app-facts.ts:33`, print `${l.topic}: ${l.text}` for each line. Zero model calls.
- Cost: none in money or questions. Context: a few words per line.
- My decision:

### G-3001 · Role goal and daily use do not reach records.json

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 and 3 | apps with two or more roles, or one role used every day by many | FIXED | S | SEEN |

- Missing: how often each role uses the app, on what device, with what skill, and the success measure. The goal reaches only as a flat line.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:671-700` (`roles.list` asks name, goal, permissions; no usage field); `agents/spec/src/mde_spec_agent/lanes/product/plan/baseline.py:91` ("frequency, skill and pain points stay empty: nothing states them"); `packages/spec-core/src/mde_spec_core/graph.py:343-352` (`Persona` has the fields); `packages/spec-core/src/mde_spec_core/book/works.py:13-20` (`Person` has none of them); `packages/spec-core/src/mde_spec_core/pack.py:374-377` (personas go to the old graph pack `global/personas.md`; no persona hit under `lanes/book`, INFERRED that the book path drops them).
- Harm: a 60-screen app with a member and a coach. The coach's screens are built with the same density and the same first-screen default as the member's, because nothing says the coach works at a desk for an hour a day. Screen example: SCR-005 "My classes" shows four rows of text for a member, and a table with twelve columns for the coach.
- Filled by: Compass asks in `roles.list` (one extra tap per role, card batch already exists). Spec copies it to a `Person` line with topic `usage`. Assume and show for approval when the user skips it.
- Simplest fix: P-3003 (add `usage` to `roles.list` aspects). Then one line per role in `people[].lines` with topic `usage`.
- Cost: one extra tap per role (about 0 to 3 cards in a typical talk). No extra model call. About 40 words per role in the book.
- My decision:

### B-3002 · Main places are cut to five with no note

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | apps where one person has more than five main screens | FIXED | S | SEEN |

- Missing: a record that says which screens were left out of the bar, and why.
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/backbone_ways.py:288` (`[: run.limits.main_places_max]` slices silently); `packages/spec-core/src/mde_spec_core/data/book-limits.yaml:19` (`main_places_max: 5`); `harness/src/generators/app/places.ts:6` (`BAR_LIMIT = 5`) and `:33` (refuses a bar of more than five when the look overrides it).
- Harm: a member has seven main screens. Two are cut. The bar shows five. The two cut screens have no tab, no route note, and no decision line. A worker builds them and they cannot be reached from the bar. Screen example: SCR-009 "Waiting places" is built, and nothing links to it.
- Filled by: Spec decides which five (the lane already orders by the Compass choice) and writes the other screens into `decisions` or `open_points`, so the user sees it at Gate 2. Ask the user only when two choices are equally good.
- Simplest fix: keep the slice, but append each dropped id to `open_points` with the text "not in the bar; reached from X". One line in `backbone_ways.py`.
- Cost: none in model calls. One line for the user at Gate 2 when it happens.
- My decision:

### G-3002 · No short word for each tab

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT (downgraded from MUST: agent 5 can make a short word from the screen title, the harm is visible but small) | 3 | apps with a bottom bar | FIXED | S | GUESS |

- Missing: a short tab word (one or two words) and an icon name for each main place.
- Proof: `harness/src/generators/app/screens.ts:45` (`titleOf` uses `screen.title || screen.name`), `:54` (way-on buttons use the same full title); sample `records.json` `routes[].name` is `my_bookings`, `booking_details` (code names, not words). GUESS: the bar's tab text comes from the same title; not checked in the bar code.
- Harm: the bar shows "Your booked classes and waiting places" on a tab 60 pixels wide. Screen example: SCR-005 tab cut to "Your book..." on a small phone.
- Filled by: Spec adds `label` and `icon` to each main place, from the words it already writes (`words` key `<screen>.tab`). Assume and show at Gate 2.
- Simplest fix: add `tab` (one or two words) to the `works` record and to the words list, with a prompt line in `screen_works/system.jinja`.
- Cost: about 2 words per main screen in the words list. No extra call.
- My decision:

### G-3003 · Photo and file fields have no size, format, source or refused rule

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with a photo or file upload | FIXED | S | SEEN |

- Missing: maximum size, accepted formats, camera or library or both, and what the screen says when the phone refuses access or the file is too big.
- Proof: `packages/spec-core/src/mde_spec_core/book/works.py:125-126` (`picture`, `file` in `FieldType`); `agents/spec/src/mde_spec_agent/lanes/book/screen_works/schema.py:92` (`limits` is described as "1 to 200 characters", a text rule); `:94` (`when_wrong` has no file rule). Compass has its own 15 MB upload limit (`agents/compass/src/mde_compass/catalog/strings/en.json:294`), which is for Compass's own intake, not the app.
- Harm: agent 5 picks a 10 MB limit and a camera-only path. The profile photo fails for a gallery image with no message. Screen example: SCR-007 "Change photo" shows nothing when the gallery is refused.
- Filled by: Spec writes the rules into `limits` and `when_wrong` for `picture` and `file` fields (no new field). Assume and show for approval.
- Simplest fix: P-3001.
- Cost: none in calls. Words in the text: about 30 per upload field.
- My decision:

### G-3004 · Form return key, next field and submit are not written

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with forms of two or more fields | SUGGESTION | S | SEEN |

- Missing: what the return key does on each field, which field has focus first, and whether submit is by the button only.
- Proof: `screen_works/schema.py:85-96` (`InputRow` has no such field); `harness/src/context/sheet/behaviour.ts:36` (type printed, keyboard not derived); `harness/src/generators/app/screens.ts:87` (scaffold field has no keyboard or return prop, the worker writes the real one).
- Harm: a sign-up form on a phone: the return key on the email field does nothing, and the code field opens with the wrong keyboard (text, not digits). Screen example: SCR-001 "Your email address", return key closes the keyboard and the button stays grey.
- Filled by: agent 3 writes it once per form in the `form` pattern, not per field. Leave the exact keyboard mapping to agent 5 (AGENT 5 DECIDES) from the `type` value.
- Simplest fix: P-3002.
- Cost: none.
- My decision:

### G-3005 · Undo or confirm is free text per action

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with deletes, cancels or sends | FIXED | S | SEEN |

- Missing: a flag that says whether the action can be undone. Without it, the choice between a confirm dialog and an undo message is made by each worker.
- Proof: `screen_works/schema.py:115` (`danger` is "how nothing is lost by accident", free text); `agents/spec/src/mde_spec_agent/lanes/book/screen_given.py:252` (the Spec side checks for quote marks in `danger` to decide "asks first", a fragile text test); `harness/src/context/sheet/behaviour.ts:51` (printed as text). Sample has `CMP-12 ConfirmDialog` (`components`) but no rule for when it is used.
- Harm: "Cancel booking" on SCR-006 asks for confirmation, and "Remove from my list" on SCR-005 deletes at once with no undo. Same kind of action, two behaviours.
- Filled by: agent 3 adds `reversible: yes or no` to each action, and `confirm` or `undo` follows from it. Assume and show for approval.
- Simplest fix: add the field to `ActionRow` (`schema.py:103-130`), and replace the quote-mark check with the field.
- Cost: one field per action. No calls.
- My decision:

### G-3006 · Accessibility is optional and thin

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 and 3 | every app that will be in a store | FIXED | S | SEEN |

- Missing: one rule for text size, touch size and screen reader labels in the book. The labels exist per field (`inputs[].label`) and the reading order exists (`reader_order`), so the gap is the rule.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1766-1779` (`constraints.accessibility`, level "may", one option `large_text`); `agents/spec/src/mde_spec_agent/lanes/book/ways/schema.py:14-22` (`EverywhereTopic` has `large_text` and `screen_reader`); sample `records.json` `everywhere` has two entries only (EVR-001, EVR-002). `screen_given.py:248` (reading order is printed, SEEN).
- Harm: on a large text setting the sign-in button text is cut off, and the screen reader reads "text field" with no name. Screen example: SCR-001 email field, no label read aloud.
- Filled by: Spec writes two `everywhere` lines (large text, screen reader) when the app is not marked as "no accessibility needs". Ask the user only when the Compass answer is "not asked".
- Simplest fix: make `constraints.accessibility` default to the two `everywhere` topics, and say so in the prompt. One prompt line.
- Cost: none in calls, two short lines.
- My decision:

### C-3001 · `first_question` is written and never read

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT (cut) | 3 | every app | FIXED (cut from the handoff copy) | S | SEEN |

- Missing: nothing. The field is a test of intent for the writer. The harness does not read it.
- Proof: sample `records.json` `works[].first_question` set on all 8 screens (SEEN); `grep first_question harness/src` returns no hit (SEEN).
- Harm: none while it is in the book. It costs words for each screen in the copy agent 5 reads, if it is sent.
- Filled by: no one new.
- Simplest fix: keep in the book (author's aid), remove from the per-screen sheet agent 5 reads.
- Cost: none. Saves about 15 words per screen in the context.
- My decision:

### I-3001 · One person with two roles

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps where one person can switch role | AGENT 5 DECIDES | M | GUESS |

- Missing: a rule for which role's screens show when one person has two.
- Proof: `routes[].who` lists roles per screen (SEEN); no rule for switching in the sample (SEEN, the sample has one role).
- Why it might matter: a shop owner who is also a customer.
- How to find out: write a two-role test book and read the sheet.
- My decision:

### I-3002 · First-run tour or coach marks

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps with complex first use | AGENT 5 DECIDES | M | GUESS |

- Missing: whether the first opening shows a short tour.
- Why it might matter: a 60-screen app may need one 3-step tour at first open. Costs a screen and a flag.
- How to find out: user test with a clickable prototype.
- My decision:

### I-3003 · Overflow for the bottom bar

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps with more than five main screens per person | AGENT 5 DECIDES | M | GUESS |

- Missing: a "More" tab for the cut screens, instead of a silent cut (see B-3002).
- Why it might matter: it solves B-3002 without a user question, but adds a design choice agent 5 must build well.
- How to find out: build one 7-tab app and look at it on a phone.
- My decision:

### P-3001 · Upload fields: write the rules

Prompt change in `agents/spec/src/mde_spec_agent/lanes/book/screen_works/system.jinja` (not read in this pass; the change is the sentence below).

- Old text: the field rule asks for `limits` as text length only (`schema.py:92`: "1 to 200 characters").
- New text: "For a picture or file field, write in limits: the largest size, the accepted kinds, and whether the camera, the library or both. In when_wrong: what is said when access is refused, the file is too big, or the kind is wrong."
- Needed by: apps with uploads (G-3003).
- Level: WORTH IT. Size: S. Cost: none.
- My decision:

### P-3002 · Form pattern: write next field, return key and submit

- Old text: the form pattern asks for field, label and error text (`lanes/book/patterns/system.jinja`, not re-read in this pass).
- New text: "For a form, write for each field: what the return key does, which field is next, and whether the submit button or the return key sends it."
- Needed by: apps with forms (G-3004). Level: WORTH IT. Size: S. Cost: none.
- My decision:

### P-3003 · Compass roles: ask how each role uses the app

- Old text: `roles.list` answer_spec aspects are `[role_name, top_goal, permissions]` (`agents/compass/src/mde_compass/catalog/slots.yaml:681-684`).
- New text: aspects `[role_name, top_goal, permissions, how_often, on_what_device]`, with the sufficient text "... and how often and on what device they use the app."
- Needed by: apps with two or more roles (G-3001). Level: WORTH IT. Size: S. Cost: one short extra answer per role.
- My decision:

---

## 5. Cuts and ideas summary

| ID | Kind | Level | One line |
|---|---|---|---|
| C-3001 | cut | WORTH IT | `first_question` is never read by the harness |
| I-3001 | idea | IDEA | Role switch for one person |
| I-3002 | idea | IDEA | First-run tour |
| I-3003 | idea | IDEA | Bottom-bar overflow |

Counts for this lens: MUST 2 (B-3001 for apps with more than one role; B-3002 for apps where one person has more than five main screens). WORTH IT 10: G-3001, G-3002, G-3003, G-3004, G-3005, G-3006, C-3001, P-3001, P-3002, P-3003. IDEA 3: I-3001, I-3002, I-3003.

Downgraded or deleted by my test ("would a real team need this, or is it overdoing it?"): G-3002 from MUST to WORTH IT. Nothing deleted.

---

## 6. NOT CHECKED

- Whether the harness reads `routes[].opened_from`, `phone[]` fields, `screen_looks[].layouts` and `routes[].when_missing` at runtime. I read the sheet code, not every reader.
- The per-screen picture and layout data for a sample with pictures. The gym sample has no pictures (`looks[].pictures` = "None").
- The `patterns/system.jinja` prompt for forms (P-3002 quotes its purpose only).
- Whether the bar tab text comes from the screen title (G-3002 is a GUESS).
- Sheet or dialog choice per action: no field found, not checked further.
- Multi-role routing beyond the sample's one role (I-3001 is a GUESS).
- Tablet and landscape layouts, dark mode, right-to-left text, and text in other languages (lens for the look and the words).
- Motion, transitions and haptics per screen (covered by agent 1 G-1004 and the look lens).
- Offline sync and conflict rules (another lens).
- I did not run the harness, the scaffold generator, or any build. No model call, no key, no test.
- I did not open `.env`.
