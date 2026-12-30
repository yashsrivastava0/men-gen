# Trace: the start screen

Contents

1. Books and screens used
2. Trace table
3. Guessed questions
4. Findings (block 20)
5. NOT CHECKED

Scope: the first screen a person sees in each book. Path root for every file below is `/home/user/men-gen/`. Labels: SEEN (I opened it), INFERRED (worked out from SEEN facts), GUESS (a guess). Nothing was run except read-only Python and grep. DID NOT RUN: the harness, any model call, any test.

## 1. Books and screens used

| Short name | Book | Start screen | Files used |
|---|---|---|---|
| BB | Box by Box (`stand-in-2026-12-25`, run `run_01MAPJBN8DD3ME1P9J6J4DM8ZH`) | `SCR-001` Welcome, route `/welcome`, sign-in `not_needed`, first opening | `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/records.json`, `.../book/works/screens/SCR-001.md`, `.../book/works/global/app.md`, `.../book/works/global/navigation.md`, `.../book/looks/screens/SCR-001.md`, `.../book/words/en.json` |
| MB | Morning Bread (`stand-in-2026-12-25`, run `run_01MAPJ73DC7FVQ8MSTWVDV9C6Y`) | `SCR-001` Bread for tomorrow, route `/breads`, sign-in `either`, a list (no welcome page) | `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/records.json`, `.../book/works/screens/SCR-001.md`, `.../book/works/global/navigation.md`, `.../book/looks/screens/SCR-001.md`, `.../book/START.md` |
| GC | Gym Classes (`stand-in-2026-12-31/gym-classes`, hand-written stand-in) | `SCR-001` Welcome, route `/welcome`, sign-in `not_needed` | `docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book/records.json`, `docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book/START.md` (no `works/` folder, no `words/` file, no drawing) |

Other files read to check the trace: `agents/spec/src/mde_spec_agent/lanes/book/sorting.py:108`, `agents/spec/src/mde_spec_agent/lanes/book/screen_given.py:201`, `agents/spec/src/mde_spec_agent/lanes/book/screen_works/system.jinja`, `agents/verify/src/` (grep for `first_screen`: no hit), `harness/src/generators/app/routes.ts:24-37`, grep of `harness/src` for `answered` and `still_open`: no book reader.

The stand-in notice: GC is written by hand, so its gaps say something about the test input, not about the Spec step. BB and MB are the real Spec output (stand-in data, but produced by the pipeline). Grades for GC are marked with that in mind.

## 2. Trace table

Grades: GOOD (a builder can build it from the text), THIN (it is there but a builder must guess a detail), MISSING (not there or contradicted).

| # | Item a builder needs | Agent | records.json path | Quote | Grade |
|---|---|---|---|---|---|
| 1 | Purpose | Spec, from Compass lines | BB `works[SCR-001].job` | "One learns what the app is, writes the own email address and has a code sent to it." | GOOD |
| | | | MB `works[SCR-001].job` | "Find out which breads one can have the next morning and what they cost, and choose how many of each." | GOOD |
| | | | GC `works[SCR-001].job` | "A new member learns what the app does, gives an email address and comes in." | GOOD |
| 2 | Route, name, address | Spec | BB `routes[SCR-001]` (`welcome`, `/welcome`); MB `routes[SCR-001]` (`bread_for_tomorrow`, `/breads`); GC `routes[SCR-001]` (`welcome`, `/welcome`) | as named | GOOD |
| 3 | Which person sees it first | Compass checklist N15 (`agents/compass/src/mde_compass/catalog/needs_checklist.yaml:30`), copied by Spec (`sorting.py:108`) | MB `people[ROL-004].first_screen` = "SCR-001"; GC `people[ROL-001].first_screen` = "SCR-001"; BB `people[ROL-001].first_screen` = "SCR-006" | BB: "First screen: SCR-006" (`works/global/app.md:46`) while `routes[SCR-001].from_outside` = ["first opening"] | MB GOOD, GC GOOD, BB THIN (contradiction, see B-2001) |
| 4 | Regions in order (what is read first) | Spec | BB `works[SCR-001].reader_order`; MB `works[SCR-001].reader_order`; GC `works[SCR-001].reader` (in START.md order) | BB: "app_name, arrival_sentence, app_sentence, email, no_password, send_code, two_parents" | BB GOOD, MB GOOD, GC THIN (lists copy only; no button position) |
| 5 | Layout and drawing | Spec, looks step | BB `looks/screens/SCR-001.md` with `SCR-001.A.svg`; MB `screen_looks[SCR-001].layouts` (A, B, C) with svgs; GC `screen_looks[SCR-001].layouts` (one layout, no drawing) | BB: "Layout A: Name on the carton, paper below", with zones 0-6%, 6-20%, 20-37% | BB GOOD, MB GOOD, GC THIN |
| 6 | Heading and app name | Spec | BB `works[SCR-001].parts[SCR-001.app_name]` says "Box by Box"; GC `parts[SCR-001.title]` says "Welcome to Gym Classes" | BB: "It is the heading of this page; the word “Welcome” stands nowhere." | GOOD |
| 7 | Sign-in method | Compass (approved lines), Spec | BB `people[ROL-001].lines` id `L.ROL-001.signs_in.1` ("With an email address and the code sent to it..."); GC `operations[OPR-001]` and `OPR-002` | BB: "No password. We send you a code." | GOOD |
| 8 | Buttons and where each leads | Spec | BB `works[SCR-001].actions[SCR-001.send_code]` leads to SCR-002, op `requestCode`; GC `actions[SCR-001.send_code]` leads to SCR-001, `actions[SCR-001.come_in]` leads to SCR-002 | BB: "Send me the code" | BB GOOD, GC THIN (no rule for a resend; no button state after send) |
| 9 | Email field rules | Spec | BB `works[SCR-001].inputs[SCR-001.email]`; GC `inputs[SCR-001.email]` | BB: "At most 254 characters..."; GC: "Up to 120 letters, with one @" | BB GOOD, GC THIN (label and error text conflict, B-2002) |
| 10 | Code field (GC only) | Spec | GC `inputs[SCR-001.code]` label "6-digit code" | words file has no key for the label | THIN |
| 11 | Loading | Spec | BB `moments` + `words` key `welcome.send_code.waiting` = "The code is being sent."; GC `parts[SCR-001.loading]` = "Sending your code..." | as quoted | GOOD |
| 12 | Error and no internet | Spec, and EVR | BB words `welcome.moment.offline` = "No internet. Coming in works again when you are connected."; GC `everywhere[EVR-002]` = "No internet. Try again when you are online." (not on the start screen) | as quoted | BB GOOD, GC THIN |
| 13 | First opening, returning, signed-in | Spec | BB `works[SCR-001].moments`: `very_first`, `opened_again`, `begins_again`, `sign_in_ended`, `from_invitation`; MB `tests[SCR-001.t1]` "Fresh phone, nobody signed in, 12 breads." then "12 names and prices, no question, no permission asked"; GC `moments[SCR-001.moment.new_phone]` only | BB and MB: see quotes; GC: "the app opens on a phone that was never signed in" | BB GOOD, MB GOOD, GC THIN (signed-in opening MISSING, G-2001) |
| 14 | Back | Spec | BB `routes[SCR-001].back` = "leaves the app"; MB `works/global/navigation.md` row `bread_for_tomorrow`: "Leaves the app; chosen_breads stay on the phone."; GC `routes[SCR-001].back` = "" | as quoted | BB GOOD, MB GOOD, GC MISSING (G-2003) |
| 15 | Where the typed address is kept | Spec | BB `works[SCR-001].inputs[SCR-001.email].kept` plus `shared.sign_in_code` (records `shared`); GC `inputs[SCR-001.email].kept` = "The typed value stays until the screen is left." and `routes[SCR-001].after_leaving` = "The address stays on this phone until the member signs in." | no shared record in GC | BB GOOD, GC MISSING (contradiction, G-2002) |
| 16 | Error sentences for the start | Spec | BB words `welcome.send_code.not_valid` = "Please look at the address again."; GC `inputs[SCR-001.email].when_wrong` = "Please type a valid email address, like name@example.com." vs words `SCR-001.send_code.fail.invalid_email` = "That email address does not look right." | as quoted | BB GOOD, GC THIN (conflict, B-2001 family: see B-2002) |
| 17 | Server calls used on the screen | Spec | BB `operations`: `requestCode` (POST /auth/code), `refreshSession`, `getMe`; GC `operations[OPR-001]` POST /sign-in/codes, `OPR-002` POST /sign-in | as named | GOOD |
| 18 | Checks (given, when, then) | Spec | BB `works[SCR-001].tests` t1 to t16; MB `tests` t1 to t3 and more; GC `tests[SCR-001.test.1]` (one) | GC: "a phone that was never signed in" | BB GOOD, MB GOOD, GC THIN |
| 19 | Look: colour, fonts, motion | Spec | BB `looks[0].fonts` ("Felt pen, slab print, stencil number..."); GC `looks[0].fonts` (Georgia 28 pt display, system-ui body), `looks[0].motion` ("A new list appears", 150 ms) | as named | GOOD |
| 20 | Research input for the start | Research | BB `meta.research` = "none"; GC `meta.research` = "none"; MB `meta.research` = "none", `research_sheets` = {} | none | MISSING for these samples |
| 21 | Ledger of questions answered | Spec | BB `works[SCR-001].answered` (23 entries, 10 with blank answer; `where` names "everywhere" and "route", which are not records); MB `works[SCR-001].answered` (blank answers, "route") | internal bookkeeping | THIN (noise, C-2001) |

Reading of the table in one line: BB and MB give a builder almost every fact of a start screen; GC is thin in the states, the back rule, the signed-in case and the email storage.

## 3. Guessed questions

Tags: INFERRED means the text leaves the question open. GUESS means my guess.

Box by Box (BB)

1. INFERRED: Does a parent who is already signed in see Welcome? The sheet says no (`works/screens/SCR-001.md`, "Not allowed"), so this is covered. Kept as a check that the rule is there.
2. INFERRED: Does the heading show the word "Welcome" anywhere? The part `app_name` says the word stands nowhere, but `words/en.json` has `welcome.title` = "Welcome". A builder must guess that the key is only for the "way back" words.
3. GUESS: On a tablet, is the keyboard always up, so the layout "Shown: the address is typed, the keyboard is up" holds? The look gives only a phone size.
4. INFERRED: Is the "No internet" line removed by itself when the connection returns? The sheet says "Coming in works again when you are connected" but not whether the line disappears.
5. INFERRED: What does the button show after a code is sent to an address that is already waiting (30 seconds)? The text gives "SCR-002 opens with the seconds left", so a builder knows the target, not the exact control.

Gym Classes (GC)

6. INFERRED: Does a member who is already signed in see Welcome when the app opens? No rule in `routes[SCR-001]` (`not_allowed` is empty).
7. INFERRED: Where is the email kept when the app is closed? `after_leaving` says it stays on the phone; `inputs.kept` says it stays only until the screen is left.
8. INFERRED: Which label is right for the field, "Email address" (`inputs.label`) or "Your email address" (`words` key `SCR-001.email_label`)?
9. INFERRED: Which text says "no internet"? `EVR-002` says "Try again when you are online."; no key exists for the start screen.
10. INFERRED: Is there a back control on Welcome? `routes[SCR-001].back` is empty.
11. GUESS: Can the member ask for a new code? The records have no resend action; `SCR-001.send_code` leads to SCR-001 itself, and the screen gives no text for the wait.
12. GUESS: After a wrong code, can the member try again without limit? RUL-007 limits sending only.
13. GUESS: Does the code field accept a paste of six digits or a phone's one-time code suggestion? Not stated.

Morning Bread (MB)

14. GUESS: Is the "Sign in" button visible on the first list, and where? The sheet gives the action (`SCR-001.sign_in`, "Opens the field for the phone number") but the layout drawings were not opened (see section 5).
15. INFERRED: In what order do the breads show on a fresh phone? The sheet says the bakery's list order but does not name it.
16. GUESS: Is the bread picture shown while it loads, or the first letter? The sheet says the first letter ("R"), so the picture is an add-on.

## 4. Findings (block 20)

Totals for this file: 1 MUST, 9 WORTH IT, 2 IDEA (12 findings). One MUST was drafted and downgraded (G-2001, from MUST to WORTH IT) when tested: the Box and Morning Bread books already carry the rule in `routes.not_allowed`, so the gap is in the hand-written stand-in, not in the Spec step.

### B-2001 · Box by Box: the parent's first screen is SCR-006, but the first opening is SCR-001

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (Spec), 4 (Verify) | every app with sign-in whose people start on a screen that needs sign-in | FIXED | S | SEEN |

- Missing: one rule that a person's first screen must be the screen that opens for a fresh phone, or another screen that opens without sign-in.
- Proof: `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/records.json` `people[ROL-001].first_screen` = "SCR-006"; `.../works/global/app.md:46` "First screen: SCR-006"; `records.json` `routes[SCR-001].from_outside` = ["first opening"]; `.../works/global/navigation.md:7`; `works/screens/SCR-001.md` "Opened from outside: first opening". Spec copies the value from Compass: `agents/spec/src/mde_spec_agent/lanes/book/sorting.py:108`. Verify has no check on `first_screen`: grep of `agents/verify/src` returned nothing (SEEN).
- Harm: a builder that reads `first_screen` opens Tasks (SCR-006, sign-in "needed") on a fresh phone: a page with no account behind it, and Welcome is skipped. The harness does not do that today: `harness/src/generators/app/routes.ts:29-37` takes the first role screen only if it does not need sign-in, then falls back to a screen with `sign_in` "not_needed", which is SCR-001 (INFERRED from code; DID NOT RUN). So the harm is hidden by the harness fallback, not fixed in the book.
- Filled by: Verify, by check; Spec, by taking `first_screen` from the route whose `from_outside` says "first opening". No question to the user, no model call.
- Simplest fix: add one check to Verify: `people[*].first_screen` must be the route marked "first opening", or a screen with sign-in not "needed". Make Spec set it from that route.
- Cost: no question, no call, no money. A code check of a few lines; one test case with the BB book.
- My decision: keep as MUST. The book contradicts itself on which screen a person sees first, and the fallback in the harness is luck.

### G-2001 · Gym Classes: nothing says what a signed-in member gets on Welcome

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT (drafted as MUST) | 3 (Spec) | every app with sign-in | FIXED | S | SEEN |

- Missing: the outcome for a person who is already signed in when the app opens, and what `not_allowed` on the route says.
- Proof: GC `records.json` `routes[SCR-001].not_allowed` = ""; `works[SCR-001].moments` has one entry, `SCR-001.moment.new_phone`, "the app opens on a phone that was never signed in"; `shared[SHD-01]` says `me` is kept "until the member signs out". Compare BB `routes[SCR-001]` "Not allowed: Whoever is signed in does not see it" (`works/screens/SCR-001.md`) and MB `navigation.md` "Owner and helper: SCR-014 opens".
- Harm: agent 5 may show the sign-in page to a member every time the app opens, or send a signed-in member to the week screen with no rule for the sign-in state. Screen example: Welcome shows an empty email field to a member who is already in.
- Filled by: Spec, assume and show. The real pipeline already writes this in BB and MB, so the fix is to check it, not to ask the user.
- Simplest fix: Verify check: a route with sign-in "not_needed" or "either" must have `not_allowed` or a moment for the signed-in case.
- Cost: no question, no call. Time: a check.
- My decision: downgraded to WORTH IT. The stand-in is hand-written; the Spec output in BB and MB already has the rule.

### G-2002 · Gym Classes: the sign-in email has two storage rules, and no shared record

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app that keeps a typed value after a screen is left | FIXED | S | SEEN |

- Missing: one rule for where the typed address is kept, and for how long.
- Proof: GC `routes[SCR-001].after_leaving` = "The address stays on this phone until the member signs in."; GC `inputs[SCR-001.email].kept` = "The typed value stays until the screen is left."; no shared-state record in GC `shared` except `SHD-01` (`me`). BB has `shared.sign_in_code` with fields and kept rules (`works/screens/SCR-001.md`, "Shared state used here").
- Harm: the builder keeps the address in memory and loses it on restart, or keeps it forever. Screen example: after the app is closed, Welcome shows an empty field, while the sheet says the address stays.
- Filled by: Spec, assume and show: add a shared field or change the sentence. No question needed.
- Simplest fix: make `inputs.kept` and `after_leaving` say the same thing, and point at one shared record.
- Cost: none beyond a line of text.
- My decision: WORTH IT; a contradiction in the stand-in, and the same gap can happen in Spec output.

### G-2003 · Gym Classes: Welcome has no back rule

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app with a first screen | FIXED | S | SEEN |

- Missing: what the first screen does on back.
- Proof: GC `routes[SCR-001].back` = "". BB `routes[SCR-001].back` = "leaves the app"; MB `works/global/navigation.md` row for `bread_for_tomorrow`: "Leaves the app; chosen_breads stay on the phone."
- Harm: agent 5 picks a back behaviour (a dialog, or a route back to nothing). Screen example: a back gesture on Welcome shows an empty screen.
- Filled by: Spec, assume and show: "Leaves the app" for the screen opened first.
- Simplest fix: one prompt line or one default in Spec for the first screen: back leaves the app.
- Cost: none.
- My decision: WORTH IT. Small, and the two real samples already do it.

### G-2004 · Gym Classes: the start screen states are thin

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app with a sign-in screen | FIXED | M | SEEN |

- Missing: a moment for each mode. The records name the modes "loading" and "error", and have one moment (new phone). No moment covers no internet, code expired, too many codes, a wrong code, or the code field after send.
- Proof: GC `works[SCR-001].modes` (loading, error); `works[SCR-001].moments` (one); `words` for SCR-001 (12 keys, no no-internet or code-expired text on the start screen). BB has 16 tests and about 10 moments (`works/screens/SCR-001.md`, "States and special cases"); MB has about 20 moments.
- Harm: the builder invents the no-internet line and the wait time. Screen example: "No internet" appears in a different tone from the rest of the app (the look is fixed, the words are not).
- Filled by: Spec, assume and show, from the error codes already in `operations[OPR-001]` (`invalid_email`, `too_many_codes`, `server`) and `OPR-002` (`wrong_code`, `code_expired`).
- Simplest fix: one moment per error code and per mode, each with its words key.
- Cost: none beyond the Spec run that makes the stand-in.
- My decision: WORTH IT. This is a stand-in gap; the real Spec output on BB already has the moments.

### B-2002 · Gym Classes: one field has two labels and two error sentences

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec), 4 (Verify) | every app: the sheet and the words must agree | FIXED | S | SEEN |

- Missing: a check that a sentence quoted in the sheet is the same as the one in the words file.
- Proof: GC `inputs[SCR-001.email].label` = "Email address" vs `words` `SCR-001.email_label` = "Your email address". GC `inputs[SCR-001.email].when_wrong` = "Please type a valid email address, like name@example.com." vs `words` `SCR-001.send_code.fail.invalid_email` = "That email address does not look right." Both for the same error, `OPR-001.errors[invalid_email]`. The book's own rule says the sheet quotes the same wording (the preamble of `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/START.md`). DID NOT CHECK whether Verify compares quotes with words: its files were only grepped by name.
- Harm: the builder shows one label and one error, and a checker tests the other. Screen example: the field says "Email address", the error says "That email address does not look right.", and a test expects "Please type a valid email address".
- Filled by: Verify, check: quotes in the sheet must match the words file (exact match). Spec: one source for each sentence.
- Simplest fix: a string comparison in Verify for each `quote` against `words`.
- Cost: none.
- My decision: WORTH IT.

### B-2003 · Gym Classes: words are keyed by screen id, not by route name

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app that looks up words by key | FIXED | S | SEEN |

- Missing: nothing; the key style is wrong in the stand-in.
- Proof: GC `words` keys are `SCR-001.title`, `SCR-001.send_code`, and so on (`records.json` `words`). BB `words/en.json` uses `welcome.title`, `welcome.send_code`, `welcome.moment.offline`. MB uses `bread_for_tomorrow.morning`. The rule is in the preamble of `.../book/START.md` (MB and BB): key is `<route name>.<part or button>`.
- Harm: agent 5 looks up `welcome.send_code` and finds nothing. Screen example: the button shows a blank or the key itself.
- Filled by: Spec, fixed rule. No question.
- Simplest fix: check in Verify that each key starts with the route name of its screen.
- Cost: none.
- My decision: WORTH IT. The stand-in is the only sample with the wrong style.

### P-2001 · Spec prompt: give the first screen a back rule and a signed-in rule

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app | SUGGESTION | S | INFERRED |

- Missing: an explicit instruction for the start route's `back` and `not_allowed`.
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/screen_works/system.jinja`: grep for "back" returned no rule about the screen's back behaviour (SEEN). DID NOT CHECK which lane writes `routes.back`; BB and MB show it is filled, so the rule may sit in another prompt.
- Harm: as G-2003 and G-2001: a start screen with no back or no signed-in rule.
- Filled by: Spec, prompt change. Suggested line, to be placed in the screen prompt, not changed here: "For the screen a new person sees first: say what back does (it leaves the app, unless the route says otherwise), and what a person who is already signed in gets."
- Simplest fix: that one line.
- Cost: none in questions or calls; a few tokens per screen call.
- My decision: WORTH IT. Test it after the Verify checks, because the samples already do it in two books.

### C-2001 · Cut the answer ledger from records.json

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | nobody (agent 5 never reads it) | FIXED | S | SEEN |

- Missing: nothing. This is a cut.
- Proof: `works[SCR-001].answered` in BB has 23 entries, 10 with a blank answer, and `where` names "everywhere" and "route" that are not records. Same in MB (blank answers, "route"). Written by `agents/spec/src/mde_spec_agent/lanes/book/screen_given.py:201`. Nothing in `harness/src` reads `answered` or `still_open` for the book (grep, SEEN; the hits are harness's own worker and request fields).
- Harm: none for agent 5. Cost to it: context, since the records are read.
- Filled by: no one. Remove from `records.json`, or keep in a Spec-internal file.
- Simplest fix: drop the two fields from the output of the book step.
- Cost: none.
- My decision: WORTH IT as a cut. Saves a large part of each screen's record.

### C-2002 · Cut the phone clock formula from the Welcome hand-off

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | nobody directly; agent 5 needs only the rule | AGENT 5 DECIDES | S | SEEN |

- Missing: nothing. The rule matters; the arithmetic does not.
- Proof: BB `works[SCR-001].handover`: "clock_ahead_seconds = phone.clock minus (requestCode.new_code_from minus requestCode.resend_after_seconds)". Worked out "when the answer arrives" (`works/screens/SCR-001.md`, "Hands over").
- Harm: none if the rule is kept: "the wait counts from the server's time". The formula is a build detail agent 5 can choose.
- Filled by: Spec, keep the rule, drop the formula.
- Simplest fix: keep the sentence "the seconds on the page are right also when the phone's clock is wrong", drop the arithmetic.
- Cost: none.
- My decision: WORTH IT as a cut of over-detail.

### I-2001 · A start-screen check in Verify that runs the harness's own start rule

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 4 (Verify) | every app | FIXED | S | INFERRED |

- Missing: a test that the start screen the harness would open is the one the book says.
- Proof: `harness/src/generators/app/routes.ts:24-37` (the rule). DID NOT RUN.
- Harm: if B-2001 is left open, a book can pass Verify and still open the wrong screen once the harness rule changes.
- Filled by: Verify, code only. No model call.
- Simplest fix: port the start rule into Verify's check, or call it in a test.
- Cost: code time; no money.
- My decision: IDEA. Do after B-2001.

### I-2002 · Research on sign-in patterns for the start screen

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 2 (Research) | apps with sign-in | SUGGESTION | M | INFERRED |

- Missing: a researched view of how good apps start (number of fields, trust words, what to say on the first screen). None of the three books used research: `meta.research` = "none" (BB, GC) and `research_sheets` = {} (MB).
- Proof: `records.json` `meta` in each book (SEEN).
- Harm: the start screen looks like every other AI-built app. Screen example: a generic "Welcome to [app]" with a single button.
- Filled by: Research, if the owner wants it. It costs search credits and time; no question to the user is needed.
- Simplest fix: run Research once for the start screen of a sample app and compare.
- Cost: search credits and a Research run; no question.
- My decision: IDEA. It is not a gap in the start screen's facts; it is a question of taste.

## 5. NOT CHECKED

- The layout drawings (`looks/screens/SCR-001.A.svg` and the others) were not opened. Layout findings are from the text of the sheets.
- The look and pattern files of BB and MB (`looks/look-1.md`, `patterns.md`) were not read in full.
- SCR-004 and SCR-005 (the phone-number sign-in) of MB, and SCR-002 (the code page) of BB, were not traced. They are the next step of the sign-in path.
- Compass's own output for these books (`docs/compass/outputs/`) and the Compass lines behind `people.lines` were not compared with the book.
- Research: no research output exists for these books (`meta.research` = "none"), so no Research row is graded from evidence.
- The harness was not run. The `startScreen` reasoning is from reading `harness/src/generators/app/routes.ts`.
- Verify: only grepped by name for `first_screen` and for words; its critic prompts were not read.
- Tablet and dark layouts, and the words for other languages (all three books are en only, per `meta.languages`).
- `docs/spec-agent/outputs/stand-in-2026-12-25/looks-of-five-apps/` and the picture file in the same folder were not opened.
- The `docs/frontend-engine/` design pages were not checked against the start-screen rules.
