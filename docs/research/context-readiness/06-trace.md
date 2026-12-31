# 06 · Trace: start screens, long lists, forms that save or pay

## Contents

1. Books used
2. Start screens (table, grades GOOD / THIN / MISSING)
3. Long lists
4. Forms that save or pay
5. Guessed questions (what a builder would have to guess)
6. Finding IDs used

Labels: SEEN means the file or record was opened. INFERRED means worked out from SEEN facts. GUESS means a guess. Nothing was run. No model call, no test, no `.env`.

## 1. Books used

| Short name | Book | What it is | Used for |
|---|---|---|---|
| BB | Box by Box, `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/` | A moving-plan app. All 20 screens written. Spec output (stand-in data) | Start, lists, forms |
| MB | Morning Bread, `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/` | A bakery app. Partial book: SCR-001 to SCR-007 written | Start, lists, forms |
| GC | Gym Classes, `docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book/` | Written BY HAND as a stand-in. No `works/screens/`, no `words/`, no build | Start, lists, forms. Read as shape only |

The stand-in notice matters. BB and MB are Spec output with stand-in data. GC is hand-written, so its gaps show the test input, not the Spec step. Grades for GC are read with that in mind. Trace files: `notes/trace-start.md`, `notes/trace-list.md`, `notes/trace-form.md`.

## 2. Start screens (table, grades GOOD / THIN / MISSING)

Grades mean: GOOD, a builder can build it from the text. THIN, present but a builder must guess a detail. MISSING, not there. A dash means the book was not traced for that item.

| # | Item a builder needs | BB | MB | GC | Finding |
|---|---|---|---|---|---|
| 1 | Purpose (the job) | GOOD | GOOD | GOOD |  |
| 2 | Route, name, address | GOOD | GOOD | GOOD |  |
| 3 | Which person sees it first | THIN | GOOD | GOOD | B-2001, I-2001 |
| 4 | Regions in reading order | GOOD | GOOD | THIN |  |
| 5 | Layout and drawing | GOOD | GOOD | THIN |  |
| 6 | Heading and app name | GOOD | — | GOOD |  |
| 7 | Sign-in method | GOOD | — | GOOD |  |
| 8 | Buttons and where each leads | GOOD | — | THIN | C-2002 |
| 9 | Email field rules | GOOD | — | THIN | B-2002 |
| 10 | Code field label | — | — | THIN | B-2003 |
| 11 | Loading | GOOD | — | GOOD |  |
| 12 | Error and no internet | GOOD | — | THIN | G-2004 |
| 13 | First opening, returning, signed-in | GOOD | GOOD | THIN | G-2001 |
| 14 | Back | GOOD | GOOD | MISSING | G-2003, P-2001 |
| 15 | Where the typed address is kept | GOOD | — | MISSING | G-2002 |
| 16 | Error sentences for the start | GOOD | — | THIN | B-2002 |
| 17 | Server calls used on the screen | GOOD | — | GOOD |  |
| 18 | Checks (given, when, then) | GOOD | GOOD | THIN |  |
| 19 | Look: colour, fonts, motion | GOOD | — | GOOD |  |
| 20 | Research input for the start | MISSING | MISSING | MISSING | I-2002 |
| 21 | Ledger of answered questions (noise) | THIN | THIN | — | C-2001 |

Counts (cells traced): BB 20 cells: GOOD 17, THIN 2, MISSING 1. MB 10 cells: GOOD 8, THIN 1, MISSING 1. GC 20 cells: GOOD 8, THIN 9, MISSING 3. All traced cells: GOOD 33, THIN 12, MISSING 5.

Reading: BB and MB give a builder almost every fact of a start screen. GC is thin in the states, the back rule, the signed-in case and where the email is kept. Row 20 is missing in all three books because no Research ran for them (`meta.research` = "none"). Row 3 BB is the one real contradiction: `first_screen` says SCR-006, the first opening is SCR-001.

Also: the layout drawings were not opened. Layout grades come from the sheet text.

## 3. Long lists

Source: `notes/trace-list.md`. Books: A is Morning Bread, B is Box by Box, C is Gym Classes (stand-in). Grades: GOOD 23, THIN 8, MISSING 8 of 39 rows.

| # | Item a builder needs | Grade |
|---|---|---|
| 1 | The record a list shows, and its fields | GOOD |
| 2 | The one list call and its outputs | GOOD |
| 3 | Which fields show on a row | GOOD |
| 4 | Missing-value rules for row fields | GOOD |
| 5 | Name clash for the same cap | THIN (small) |
| 6 | Search on a customer list | GOOD (decided no) |
| 7 | Search on the owner's Morning list (SCR-015) | THIN |
| 8 | Filter: which filters, how they are chosen | GOOD |
| 9 | Filter: when it applies | THIN (see I-2101) |
| 10 | Filter: memory | MISSING (contradiction, see B-2102) |
| 11 | Filter: hide and show a group | GOOD |
| 12 | Sort rule | GOOD |
| 13 | Sort rule, long tie-breaks | GOOD (over-detailed, see C-2101) |
| 14 | Paging | GOOD |
| 15 | Paging, large list with a next page | THIN |
| 16 | Paging for a small list | GOOD |
| 17 | Live refresh (other people's changes) | GOOD |
| 18 | Live refresh where the book promises one | MISSING (see B-2101) |
| 19 | Pull to refresh | MISSING |
| 20 | First load on a phone with no data, online | MISSING |
| 21 | First load, same item in Book B | GOOD |
| 22 | Loading text in Book C | GOOD |
| 23 | Empty state, filter has no match | THIN (see G-2108) |
| 24 | Empty state, nothing at all | GOOD |
| 25 | Error state with retry | GOOD |
| 26 | Row tap target | GOOD |
| 27 | Row tap target, Book C | MISSING (contradiction) |
| 28 | What the tap passes on | GOOD |
| 29 | Coming back from the detail | GOOD (A), MISSING (C) |
| 30 | Who sees which rows | GOOD |
| 31 | Rows that vanish while open | GOOD |
| 32 | Staleness line when offline | GOOD |
| 33 | Time zone for “today” and for the week | THIN (see G-2105) |
| 34 | A period control (previous or next week) | MISSING (see G-2104) |
| 35 | Booking horizon and started classes | MISSING (see G-2111) |
| 36 | Expected row count | GOOD |
| 37 | Search on a 300-row list | MISSING (see G-2107) |
| 38 | Wording error in a sheet | THIN (see B-2105) |
| 39 | One source for the kind list | THIN (see C-2102) |

Summary from the note: the main holes are the first-load state (row 20), pull to refresh (row 19), the period (rows 33 to 35), search on long lists (rows 7 and 37), and two contradictions in Gym Classes (rows 10 and 27). Lists are mostly good where the book is real (Morning Bread and Box by Box).

## 4. Forms that save or pay

Source: `notes/trace-form.md`. Grades over 63 rows: GOOD 49, THIN 11, MISSING 3. Two samples are stand-in books; Gym Classes has no words file, so its text is not checked against keys. Morning Bread has no payment screen: the customer pays at collection (`lines[APP.money.1]`, SEEN).


**2a. MB SCR-003, checkout and send order (agent: Spec for the sheet; Compass for the facts it rests on)**

| # | Item | Grade |
|---|---|---|
| 1 | Job and first question | GOOD |
| 2 | Which morning | GOOD |
| 3 | Sliced or whole (choice input) | GOOD |
| 4 | Each loaf line | GOOD (the example conflicts with the money rule, see G-2204) |
| 5 | Total text | THIN (no case for a missing currency) |
| 6 | Currency source | GOOD for the source; the no-currency case is missing |
| 7 | Currency choice | THIN (open in the book; see G-2204) |
| 8 | Payment rule | GOOD (no payment screen needed) |
| 9 | Bag name (read only) | GOOD |
| 10 | Send button label and the signed-out case | GOOD |
| 11 | What the send carries | GOOD |
| 12 | Double tap | GOOD |
| 13 | Wait state (what is locked, what is read) | GOOD |
| 14 | Success words | THIN |
| 15 | Where the person goes next | GOOD |
| 16 | Failures (10 rows) | GOOD |
| 17 | Not enough left: sentence | THIN (conflict, B-2201) |
| 18 | Offline | GOOD |
| 19 | Lost answer | GOOD |
| 20 | Price changed before send | GOOD |
| 21 | Total formula | GOOD |
| 22 | Sliced costs | THIN (open) |
| 23 | What is reloaded after the send | GOOD |
| 24 | Nothing left | GOOD |
| 25 | Not signed in and no name | GOOD |
| 26 | Unfinished item in the record | THIN (the record itself says a format is missing) |
| 27 | Largest letters and screen reader | THIN |

**2b. MB SCR-006, name form and "Save name" (agent: Spec; facts from Compass)**

| # | Item | Grade |
|---|---|---|
| 28 | Question wording (two modes) | GOOD |
| 29 | Name field | GOOD |
| 30 | Name check sentences | GOOD |
| 31 | Save button | GOOD |
| 32 | Success | THIN (silent, not said) |
| 33 | Failure text pointing at a code | THIN (B-2203) |
| 34 | Back means sign out, no question | GOOD (a choice; see guessed question 10) |

**2c. BBB SCR-008, write a task and "Save task" (agent: Spec; facts from the user's words)**

| # | Item | Grade |
|---|---|---|
| 35 | Title field | GOOD |
| 36 | Title empty | GOOD |
| 37 | Day field | GOOD |
| 38 | Passed day | GOOD |
| 39 | Who does it | GOOD |
| 40 | Child | GOOD |
| 41 | Note | GOOD |
| 42 | Button: what it sends and never sends | GOOD |
| 43 | Double tap | GOOD |
| 44 | Wait state, visible words | MISSING (B/G-2203) |
| 45 | Success words | GOOD |
| 46 | Where next | GOOD |
| 47 | Failures (9) | GOOD (9 of 9 found in words) |
| 48 | Lost answer | GOOD (the two sentences sit under two keys; a builder must join them) |
| 49 | Offline | GOOD |
| 50 | Draft kept when left | GOOD |
| 51 | Reloaded after save | GOOD |
| 52 | Delete with confirmation | GOOD |
| 53 | Tests | GOOD |

**2d. GYM SCR-003 and SCR-006 (hand-written stand-in, not agent output)**

| # | Item | Grade |
|---|---|---|
| 54 | Cost question | THIN |
| 55 | Book button | GOOD |
| 56 | Never sent, offline | MISSING |
| 57 | Full class | GOOD |
| 58 | Failures | GOOD (no words file to check) |
| 59 | Cancel dialog | GOOD |
| 60 | Late-cancel rule | GOOD |
| 61 | Cancel lost answer | THIN (B-2202) |
| 62 | Cancel success | GOOD |
| 63 | Cancel offline | MISSING |

## 5. Guessed questions (what a builder would have to guess)

Each question is one a builder would have to decide from the text alone. The tag is the one the note gives: INFERRED (the text leaves it open) or GUESS (a guess). Form questions carry the tag in brackets in the note.

| Trace | # | Question | Tag |
|---|---|---|---|
| Start | 1 | Does a parent who is already signed in see Welcome? The sheet says no (works/screens/SCR-001.md, "Not allowed"), so this is covered. Kept as a check that the rule is there. | INFERRED |
| Start | 2 | Does the heading show the word "Welcome" anywhere? The part app_name says the word stands nowhere, but words/en.json has welcome.title = "Welcome". A builder must guess that the key is only… | INFERRED |
| Start | 3 | On a tablet, is the keyboard always up, so the layout "Shown: the address is typed, the keyboard is up" holds? The look gives only a phone size. | GUESS |
| Start | 4 | Is the "No internet" line removed by itself when the connection returns? The sheet says "Coming in works again when you are connected" but not whether the line disappears. | INFERRED |
| Start | 5 | What does the button show after a code is sent to an address that is already waiting (30 seconds)? The text gives "SCR-002 opens with the seconds left", so a builder knows the target, not t… | INFERRED |
| Start | 6 | Does a member who is already signed in see Welcome when the app opens? No rule in routes[SCR-001] (not_allowed is empty). | INFERRED |
| Start | 7 | Where is the email kept when the app is closed? after_leaving says it stays on the phone; inputs.kept says it stays only until the screen is left. | INFERRED |
| Start | 8 | Which label is right for the field, "Email address" (inputs.label) or "Your email address" (words key SCR-001.email_label)? | INFERRED |
| Start | 9 | Which text says "no internet"? EVR-002 says "Try again when you are online."; no key exists for the start screen. | INFERRED |
| Start | 10 | Is there a back control on Welcome? routes[SCR-001].back is empty. | INFERRED |
| Start | 11 | Can the member ask for a new code? The records have no resend action; SCR-001.send_code leads to SCR-001 itself, and the screen gives no text for the wait. | GUESS |
| Start | 12 | After a wrong code, can the member try again without limit? RUL-007 limits sending only. | GUESS |
| Start | 13 | Does the code field accept a paste of six digits or a phone's one-time code suggestion? Not stated. | GUESS |
| Start | 14 | Is the "Sign in" button visible on the first list, and where? The sheet gives the action (SCR-001.sign_in, "Opens the field for the phone number") but the layout drawings were not opened (s… | GUESS |
| Start | 15 | In what order do the breads show on a fresh phone? The sheet says the bakery's list order but does not name it. | INFERRED |
| Start | 16 | Is the bread picture shown while it loads, or the first letter? The sheet says the first letter ("R"), so the picture is an add-on. | GUESS |
| List | 1 | On a new phone, online, with no data yet: what does the bread list show while the first answer is coming? Blank, the shelf sentence, or a loader? (Row 20. The sheet forbids the shelf senten… | INFERRED |
| List | 2 | Does any list have pull to refresh? No book says. (Row 19.) | INFERRED |
| List | 3 | When the 10 second refresh brings new rows, do the rows jump, flash, or keep the place? (Row 17. Only the numbers are covered.) | GUESS |
| List | 4 | Which Monday is “Week of {monday}” for a member in another time zone? fixed.monday is not defined. (Row 33.) | INFERRED |
| List | 5 | Can a member see or book next week's classes? No control exists. (Row 34.) | INFERRED |
| List | 6 | Does a class that started 10 minutes ago still show as bookable? No rule. (Row 35.) | INFERRED |
| List | 7 | Does the kind or day filter stay after the member goes to a class and comes back? Two texts disagree. (Row 10.) | INFERRED |
| List | 8 | Which button opens a class: a tap on the row, or the bottom “Open class” button? And which class does the bottom button use? (Row 27.) | INFERRED |
| List | 9 | If a class fills while the list is open, does the row change? Nothing reloads the list. (Row 18.) | INFERRED |
| List | 10 | With 300 boxes, how does the owner find box 212? Scroll the room groups? (Row 37.) | GUESS |
| List | 11 | After the first 50 older orders, how does the customer reach the next 50? SCR-008 has no sheet. (Row 15.) | INFERRED |
| List | 12 | On the owner's Morning list, what does the search match: name, bread, number, total? Does it search only the phone copy? No fixed sheet. (Row 7.) | INFERRED |
| List | 13 | Gym: if the gym has no class at all this week, which sentence shows? Only the filter sentence exists. (Row 23.) | INFERRED |
| List | 14 | After coming back from a detail in Book C, does the list reload? back_from_there is empty. (Row 29.) | GUESS |
| List | 15 | Does a list show a count line, such as “14 classes this week”? Not asked for; Book B has one for boxes. (Row 22 and I-2102.) | GUESS |
| Form | 1 | What total do I show while no currency is chosen? The sheet says "with the money", DEC-020 says "the amount stands alone" (INFERRED, MB SCR-003.total). | INFERRED |
| Form | 2 | How is the money written: with a symbol, a three-letter code, or after the number? Are the decimals from checkOrder.currency_decimals? (INFERRED: sources list them, the format does not say.) | INFERRED |
| Form | 3 | Does "Your order is being sent." show during the wait, or only after a lost answer? (GUESS; sending_state says "Nothing sent: nothing.") | GUESS |
| Form | 4 | What does the Send order button look like while it waits: grey, a spinner, the same words? (INFERRED: "locked" says what is locked, not how it looks.) | INFERRED |
| Form | 5 | After Send order succeeds, do I show words on the form before SCR-007 opens? (INFERRED: says is empty, changes says "SCR-007 opens at once".) | INFERRED |
| Form | 6 | What words show on task save while it waits? (INFERRED: none in the record, see row 44.) | INFERRED |
| Form | 7 | When the connection comes back after a lost answer on a task save, do I resend by myself, or wait for a touch? (INFERRED: "The next touch sends the same save_key"; the sheet says "Once conn… | INFERRED |
| Form | 8 | Does the day picker count "today" by the phone clock or the bakery clock? (INFERRED: BBB uses phone.clock, MB uses bakery_clock.time_zone.) | INFERRED |
| Form | 9 | Does a name save show a message when it works? (GUESS; the sheet says "as success" and there is no words key.) | GUESS |
| Form | 10 | Does Back on the name form sign me out with no question even when I typed a name? (INFERRED from go_back.danger; yes.) | INFERRED |
| Form | 11 | What does the gym booking answer to "what does it cost me?" (INFERRED: no cost part exists.) | INFERRED |
| Form | 12 | On the gym booking screen with no internet, is the button grey or does it try? (INFERRED: no_internet is empty.) | INFERRED |
| Form | 13 | What do I show on the cancel button when the cancel answer is lost? (INFERRED: answer_lost gives no words.) | INFERRED |
| Form | 14 | Does the total round to the currency's decimals on the phone or on the server? (GUESS; RUL-927 says the server works it out "exactly and in the smallest unit".) | GUESS |

Totals: 16 start questions (BB 1 to 5, GC 6 to 13, MB 14 to 16), 15 list questions, 14 form questions. 45 in all.

## 6. Finding IDs used

Levels are the final ones from `notes/disprove-team.md`. Where that file does not name an ID, the level in its own note stands.

| Trace | ID | Level | Short title |
|---|---|---|---|
| Start | B-2001 | WORTH IT | Box by Box: first screen SCR-006, first opening SCR-001 |
| Start | B-2002 | WORTH IT | Gym Classes: one field, two labels and two error sentences |
| Start | B-2003 | WORTH IT | Gym Classes: words keyed by screen id, not route |
| Start | G-2001 | WORTH IT | Gym Classes: no outcome for a signed-in member (drafted MUST, downgraded) |
| Start | G-2002 | WORTH IT | Gym Classes: two storage rules for the typed email |
| Start | G-2003 | WORTH IT | Gym Classes: Welcome has no back rule |
| Start | G-2004 | WORTH IT | Gym Classes: start screen states are thin |
| Start | P-2001 | WORTH IT | Spec prompt: back and signed-in rule for the first screen |
| Start | C-2001 | WORTH IT | Cut the answer ledger from records.json |
| Start | C-2002 | WORTH IT | Cut the clock formula from the Welcome hand-off |
| Start | I-2001 | IDEA | Verify runs the harness start rule |
| Start | I-2002 | IDEA | Research on start-screen sign-in patterns |
| List | G-2101 | WORTH IT | No first-load state for a list (note MUST, team WORTH IT) |
| List | G-2102 | WORTH IT | No decision on pull to refresh |
| List | G-2103 | WORTH IT | Search on the Morning list sits in the look, not the fixed sheet |
| List | G-2104 | WORTH IT | No period control or booking horizon (note MUST, team WORTH IT) |
| List | G-2105 | WORTH IT | Dated list: no time zone, undefined week start |
| List | G-2107 | WORTH IT | A 300-row list has no way to find one row |
| List | G-2108 | WORTH IT | Empty state covers only the filter case |
| List | G-2110 | WORTH IT | A list with a next page has no way to reach it |
| List | G-2111 | WORTH IT | Booking list does not say what happens to a started class |
| List | B-2101 | WORTH IT | Class that fills: list does not reload (note MUST, team WORTH IT) |
| List | B-2102 | WORTH IT | Filter memory: two texts disagree (note MUST, team WORTH IT) |
| List | B-2103 | WORTH IT | "Open class" as row tap and bottom button (note MUST, team WORTH IT) |
| List | B-2105 | WORTH IT | An unfinished sentence in a sheet |
| List | P-2101 | WORTH IT | Spec prompt: a list checklist |
| List | C-2101 | WORTH IT | Cut the long tie-break sentence |
| List | C-2102 | WORTH IT | Cut the kind list written twice |
| List | I-2101 | IDEA | Filters apply at once |
| List | I-2102 | IDEA | A count line above the list |
| Form | G-2201 | MUST | Money rules missing when the brief names a price (merge with G-3303) |
| Form | G-2202 | WORTH IT | Save and send buttons do not state success words |
| Form | G-2203 | WORTH IT | Save buttons give no words while they wait |
| Form | G-2204 | WORTH IT | Currency still open when the book is built (note MUST, team WORTH IT) |
| Form | B-2201 | WORTH IT | Not-enough-left words differ from the sheet (note MUST, WORTH IT) |
| Form | B-2202 | WORTH IT | Gym cancel: lost-answer text copied from booking |
| Form | B-2203 | WORTH IT | A failure text names a code that does not exist |
| Form | P-2201 | WORTH IT | Spec prompt: save and send buttons state success and wait words |
| Form | C-2201 | IDEA | Some sheet fields may not be read (measure before cutting) |
| Form | I-2201 | IDEA | A payment block for in-app payment (only if G-2201 says yes) |

Count: 40 IDs. MUST 1 (G-2201). WORTH IT 33. IDEA 6 (I-2001, I-2002, I-2101, I-2102, C-2201, I-2201).

