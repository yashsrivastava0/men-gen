# Trace: forms that save or pay (block 22)

Contents

1. Books and screens used
2. Trace table (item, agent, records path, quote, grade)
3. Guessed questions
4. Findings (G-2201 to I-2201)
5. NOT CHECKED

Read this first. Both sample books are labelled **STAND-IN** (`meta.label`, and the first line of each `START.md`: "the texts of this book were not written by the product's own models"). So the grades below show what the book format can hold and how well it reads. They do not show what Compass, Research, Spec or Verify produce today. No Spec run was made. Where a finding depends on who wrote a line, the record says so.

Labels: SEEN = I opened the record or file. INFERRED = I worked it out from SEEN facts. GUESS = a guess.

---

## 1. Books and screens used

Shorthand used in the table:

| Short name | Book folder (relative to `docs/spec-agent/outputs/`) | Screens traced |
|---|---|---|
| MB | `stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/` (Morning Bread, medium, partial: only SCR-001 to SCR-007 written) | SCR-003 checkout "Send order" (full); SCR-006 name form "Save name" (full) |
| BBB | `stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/` (Box by Box, small, all 20 screens written) | SCR-008 task form "Save task" (full); SCR-004 first form (checked for one failure text only) |
| GYM | `stand-in-2026-12-31/gym-classes/book/` (Gym Classes, hand-written stand-in, no `words/`, no `works/screens/`, no `build/`) | SCR-003 "Book this class"; SCR-006 "Yes, cancel" |

Each book has `records.json` (paths below are keys inside it). MB and BBB also have `words/en.json` (text by key), `works/screens/<SCR>.md` (the sheet as Markdown) and `build/portions/` (the worker parts). I checked the sheet text against the word file with a short script: for MB SCR-003 27 failure sentences, 24 found verbatim in the word file (the 3 misses are the not_enough_left sentences, B-2201); for BBB SCR-008 9 of 9 found; for MB SCR-006 1 of 1 found.

Other notes on the books:
- MB has no payment screen. The customer pays the bakery at collection (`lines` APP.money.1, SEEN). The total says "You pay when you collect it." (`works[SCR-003].parts[SCR-003.total]`, SEEN).
- The route list of MB names SCR-022 (change bread, a form with upload) and SCR-026 (bakery details, a form with seven days of hours) but neither has a sheet in `works` (`works` lists only SCR-001 to SCR-007). Their route stubs say `"origin": "decided"`. Not traced further.
- The GYM book has no `words/`, so none of its text is checked against a key.

---

## 2. Trace table

Grades: GOOD = a builder can build it from the text alone. THIN = present but missing, vague or in conflict. MISSING = not present.

Prefix on `records.json` paths: `works[ID]` means the work record with that id in the book's `records.json`. `actions[X]` means the action with that id inside it.

### 2a. MB SCR-003, checkout and send order (agent: Spec for the sheet; Compass for the facts it rests on)

| # | Item | Agent | records.json path | Quote | Grade |
|---|---|---|---|---|---|
| 1 | Job and first question | Compass (the user's words), Spec | `works[SCR-003].job`, `.first_question` | "Check morning, breads and total, choose sliced or whole for each loaf, and send the order." / "Is everything right before I send it, and what do I pay?" | GOOD |
| 2 | Which morning | Spec, with rule RUL-003 | `works[SCR-003].parts[SCR-003.morning]` | "For {day} morning"; format "For Saturday morning, 9 January" | GOOD |
| 3 | Sliced or whole (choice input) | Spec | `works[SCR-003].inputs[SCR-003.sliced_or_whole]` | limits "sliced, whole. sliced_count from 0 to count."; starts "Whole."; wrong: "not_sliced_any_more" | GOOD |
| 4 | Each loaf line | Spec | `parts[SCR-003.loaves]` | "{name}, {price}"; "Rye loaf, 4.20, Whole" (example has no currency sign) | GOOD (the example conflicts with the money rule, see G-2204) |
| 5 | Total text | Spec, with RUL-061 and RUL-927 | `parts[SCR-003.total]` | "Total {total}. You pay when you collect it."; format "12.00 with the money" | THIN (no case for a missing currency) |
| 6 | Currency source | Spec | `parts[SCR-003.total].sources` | checkOrder.currency, checkOrder.currency_decimals | GOOD for the source; the no-currency case is missing |
| 7 | Currency choice | Compass (open question) | `open_points`, `decisions[DEC-020]` | "Not answered yet ... the amount stands alone and no order can be sent." (DEC-020, kind open) | THIN (open in the book; see G-2204) |
| 8 | Payment rule | Compass | `lines[APP.money.1]` | "The customer pays the bakery for the bread in the morning, when they get it." | GOOD (no payment screen needed) |
| 9 | Bag name (read only) | Spec | `parts[SCR-003.bag_name]` | "Name on the bag: {bag_name}" | GOOD |
| 10 | Send button label and the signed-out case | Spec | `actions[SCR-003.send_order].label`; `actions[SCR-003.sign_in_to_order]` | "Send order"; "Sign in to order" | GOOD |
| 11 | What the send carries | Spec | `actions[SCR-003.send_order].sends`, `.never` | morning, breads (bread, count, sliced_count, price), send_key; never "Total and what is left: the server works them out." | GOOD |
| 12 | Double tap | Spec | `actions[SCR-003.send_order]`, the double-tap field | "None while waiting; the same send_key makes one order." | GOOD |
| 13 | Wait state (what is locked, what is read) | Spec | `actions[...].locked`; `parts[SCR-003.sending_state]` | "Send order ... at most 10 seconds"; text "Your order is being sent." | GOOD |
| 14 | Success words | Spec | `actions[SCR-003.send_order].says` (empty); `.changes` | says: ""; changes: "SCR-007 opens at once, without a sentence in arrival_note, and says that it arrived." The words "Your order has arrived at the bakery." sit on SCR-007 (`words` my_order.has_arrived) | THIN |
| 15 | Where the person goes next | Spec | `actions[...].leads_to`, `.back_from_there` | "SCR-007"; "SCR-008, never here." | GOOD |
| 16 | Failures (10 rows) | Spec | `actions[SCR-003.send_order].failures[]` | e.g. "Ordering for {day} has just closed. Nothing is ordered. Do you want these breads for {next_day}?" | GOOD |
| 17 | Not enough left: sentence | Spec vs words | `failures[SCR-003.send_order.not_enough_left].says` vs `words` check_my_order.send_order.not_enough_left | sheet: "{name}: only {left_count} of your {count} is left. Nothing is ordered yet." / words: "{name}: you chose {count}, only {left_count} left. Nothing is ordered yet." | THIN (conflict, B-2201) |
| 18 | Offline | Spec | `actions[send_order].works_when[2]`, `.no_internet` | "There is no internet. These breads are not ordered yet. Please touch “Send order” when the internet is back." / "Grey; nothing is sent later." | GOOD |
| 19 | Lost answer | Spec | `actions[send_order].answer_lost` | "After 10 seconds ... asks getSending with the same try" (paraphrase of the sheet's send-key wording); words sending_unknown | GOOD |
| 20 | Price changed before send | Spec (guess) | `failures[SCR-003.send_order.price_changed]` | "{name}: the price has changed. Now {price}, before {old_price}. Nothing is ordered yet." | GOOD |
| 21 | Total formula | Compass rule, Spec | `rules[RUL-061].example` | "2 rye loaves at 4.20 and 4 rolls at 0.90 cost 12.00." (2 x 420 + 4 x 90 = 1200, checked) | GOOD |
| 22 | Sliced costs | Compass (open) | `decisions[DEC-055]` | stand-in: "Sliced bread costs the same as whole bread."; decision: "Nobody has said so yet." | THIN (open) |
| 23 | What is reloaded after the send | Spec | `actions[send_order].reloads` | "listBreads, getBread, listMyOrders, getMyOrder, getMyPickup, getMe" | GOOD |
| 24 | Nothing left | Spec | `moments[SCR-003.m.nothing_left]` | "No bread is left to order. Please go back and choose another one." | GOOD |
| 25 | Not signed in and no name | Spec | `failures[send_order.name_missing]` | no sentence; "SCR-006 opens" | GOOD |
| 26 | Unfinished item in the record | Spec | `works[SCR-003].still_open` | ["SCR-003.other_price: not said: format"] | THIN (the record itself says a format is missing) |
| 27 | Largest letters and screen reader | Spec | `moments[SCR-003.m.largest_letters]`, `[m.read_aloud]` | case names only, no described change | THIN |

### 2b. MB SCR-006, name form and "Save name" (agent: Spec; facts from Compass)

| # | Item | Agent | records.json path | Quote | Grade |
|---|---|---|---|---|---|
| 28 | Question wording (two modes) | Spec | `parts[SCR-006.question_customer]`, `[question_owner]` | "What name shall we write on your bag?" / "What is your name?" | GOOD |
| 29 | Name field | Spec | `inputs[SCR-006.name]` | "2 to 40 characters after spaces at both ends are dropped"; "Checked while typing, told only at a touch on Save name." | GOOD |
| 30 | Name check sentences | Spec (words) | `words` name_on_the_bag.save_name.not_2 to not_5 | "This name is too short. It needs at least 2 letters." / "This name is too long. It can have at most 40 letters." | GOOD |
| 31 | Save button | Spec | `actions[SCR-006.save_name]` | label "Save name"; sends name only; answer_lost gives words | GOOD |
| 32 | Success | Spec | `actions[SCR-006.save_name].says` (empty) | "Name there: as success."; words have no name_on_the_bag.save_name.done | THIN (silent, not said) |
| 33 | Failure text pointing at a code | Spec | `actions[SCR-006.save_name].failures[not_valid].next` | "That for sign_not_allowed; too_short and too_long read as in the checks." (no such failure code exists in the list) | THIN (B-2203) |
| 34 | Back means sign out, no question | Spec | `actions[SCR-006.go_back].danger` | "Asks nothing: only the typed name and one sign-in are lost." | GOOD (a choice; see guessed question 10) |

### 2c. BBB SCR-008, write a task and "Save task" (agent: Spec; facts from the user's words)

| # | Item | Agent | records.json path | Quote | Grade |
|---|---|---|---|---|---|
| 35 | Title field | Spec | `inputs[SCR-008.title]` | "1 to 120 letters, spaces before and after dropped; a 121st is not taken. An emoji or a letter with an accent counts as one" | GOOD |
| 36 | Title empty | Spec | `works_when[0]`; `words` task_write.save_new.not_1 | "Write what is to do." | GOOD |
| 37 | Day field | Spec | `inputs[SCR-008.due_on]` | "From today on by phone.clock. A passed day stays until another is chosen. It cannot be taken away." | GOOD |
| 38 | Passed day | Spec | `works_when[2]`; `moments[SCR-008.m.midnight]` | "This day has passed. Choose a day from today on." | GOOD |
| 39 | Who does it | Spec | `inputs[SCR-008.doer]`; `parts[SCR-008.doer_choices]` | starts "Nobody yet"; choices by name, "Me", "Nobody yet" | GOOD |
| 40 | Child | Spec | `inputs[SCR-008.child]` | starts "No child"; "Mia" as choice | GOOD |
| 41 | Note | Spec | `inputs[SCR-008.note]` | "Up to 500 letters ... A 501st is not taken." | GOOD |
| 42 | Button: what it sends and never sends | Spec | `actions[save_new].sends`, `.never` | move_id, save_key, title, note, due_on, doer, child; never "who and when: the server knows" | GOOD |
| 43 | Double tap | Spec | `actions[save_new]`, the double-tap field | "Nothing while waiting; one save_key never makes two tasks." | GOOD |
| 44 | Wait state, visible words | Spec | `actions[save_new].locked`; words | locked: "All fields and buttons but the way back." No waiting sentence exists for task save (compare MB "Your order is being sent.", and `me_name.save_name.waiting` in BBB) | MISSING (B/G-2203) |
| 45 | Success words | Spec | `actions[save_new].says`; `words` task_write.save_new.done | "“{title}” is saved." | GOOD |
| 46 | Where next | Spec | `actions[save_new].leads_to` | "SCR-007" | GOOD |
| 47 | Failures (9) | Spec | `actions[save_new].failures[]` | "This task is no longer there.", "Your plan is full: 300 tasks. Delete one, then save again." etc. | GOOD (9 of 9 found in words) |
| 48 | Lost answer | Spec | `actions[save_new].answer_lost`; words task_write.moment.unanswered, task_write.save_new.answer_lost | "We do not know yet whether this was saved." then "Not saved yet. Touch “Save task” again." | GOOD (the two sentences sit under two keys; a builder must join them) |
| 49 | Offline | Spec | `actions[save_new].no_internet` | "Grey; everything typed stays." | GOOD |
| 50 | Draft kept when left | Spec | `inputs[...].kept`; `moments[SCR-008.m.draft_back]` | "You had started this." | GOOD |
| 51 | Reloaded after save | Spec | `actions[save_new].reloads` | listTasks, listChildren, getChild | GOOD |
| 52 | Delete with confirmation | Spec | `actions[delete_task].danger`, `.says` | "Delete this task for both of you?" / "Yes, delete it" / "No, keep it" | GOOD |
| 53 | Tests | Spec | `works[SCR-008].tests` | 12 tests with given, when, then | GOOD |

### 2d. GYM SCR-003 and SCR-006 (hand-written stand-in, not agent output)

| # | Item | Agent | records.json path | Quote | Grade |
|---|---|---|---|---|---|
| 54 | Cost question | stand-in | `works[SCR-003].first_question` | "Can I book this class, and what does it cost me?" (no part shows a cost) | THIN |
| 55 | Book button | stand-in | `actions[SCR-003.book].label`, `.sends` | "Book this class"; sends class_id only | GOOD |
| 56 | Never sent, offline | stand-in | `actions[SCR-003.book].never`, `.no_internet` | both empty | MISSING |
| 57 | Full class | stand-in | `parts[SCR-003.full_note]`, `actions[join_waiting]` | "This class is full. Join the waiting list and you get the place if one opens." | GOOD |
| 58 | Failures | stand-in | `actions[SCR-003.book].failures[]` | "You have used all your classes for this month. Cancel one to book again." | GOOD (no words file to check) |
| 59 | Cancel dialog | stand-in | `parts[SCR-006.confirm_title]`, `[confirm_text]` | "Cancel this booking?" / "You can book the class again if a place is free." | GOOD |
| 60 | Late-cancel rule | stand-in | `parts[SCR-006.late_note]` | "Cancelling less than 2 hours before the class does not give the class back to your allowance." | GOOD |
| 61 | Cancel lost answer | stand-in | `actions[SCR-006.confirm_cancel].answer_lost` | "The screen asks again; nothing is booked twice." (a cancel, not a booking) | THIN (B-2202) |
| 62 | Cancel success | stand-in | `actions[SCR-006.confirm_cancel].says`, `.leads_to` | "Booking cancelled." then SCR-005 | GOOD |
| 63 | Cancel offline | stand-in | `actions[SCR-006.confirm_cancel].no_internet` | empty | MISSING |

Totals: 63 rows. GOOD 49, THIN 11, MISSING 3 (rows 44, 56 and 63: the task-save wait words, and the two gym offline rules).

---

## 3. Guessed questions

I would have to ask these while building these screens from the text alone.

1. What total do I show while no currency is chosen? The sheet says "with the money", DEC-020 says "the amount stands alone" (INFERRED, MB SCR-003.total).
2. How is the money written: with a symbol, a three-letter code, or after the number? Are the decimals from checkOrder.currency_decimals? (INFERRED: sources list them, the format does not say.)
3. Does "Your order is being sent." show during the wait, or only after a lost answer? (GUESS; sending_state says "Nothing sent: nothing.")
4. What does the Send order button look like while it waits: grey, a spinner, the same words? (INFERRED: "locked" says what is locked, not how it looks.)
5. After Send order succeeds, do I show words on the form before SCR-007 opens? (INFERRED: says is empty, changes says "SCR-007 opens at once".)
6. What words show on task save while it waits? (INFERRED: none in the record, see row 44.)
7. When the connection comes back after a lost answer on a task save, do I resend by myself, or wait for a touch? (INFERRED: "The next touch sends the same save_key"; the sheet says "Once connected, listTasks.tasks.save_key is looked through".)
8. Does the day picker count "today" by the phone clock or the bakery clock? (INFERRED: BBB uses phone.clock, MB uses bakery_clock.time_zone.)
9. Does a name save show a message when it works? (GUESS; the sheet says "as success" and there is no words key.)
10. Does Back on the name form sign me out with no question even when I typed a name? (INFERRED from go_back.danger; yes.)
11. What does the gym booking answer to "what does it cost me?" (INFERRED: no cost part exists.)
12. On the gym booking screen with no internet, is the button grey or does it try? (INFERRED: no_internet is empty.)
13. What do I show on the cancel button when the cancel answer is lost? (INFERRED: answer_lost gives no words.)
14. Does the total round to the currency's decimals on the phone or on the server? (GUESS; RUL-927 says the server works it out "exactly and in the smallest unit".)

---

## 4. Findings

Blocks: 22. Levels: MUST 2, WORTH IT 6, IDEA 2. The MUST check: I asked of each MUST whether a real team needs it. B-2201 failed the test as a MUST (it is a wrong wording, not a missing one) and I moved it to WORTH IT. That is 1 of 3 MUSTs downgraded.

### G-2201 · Money rules are missing when the brief names a price

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 | apps that take money in the app or name a price in the brief | FIXED | M | SEEN |

- Missing: no record says how money is paid (in the app, at the counter, later) when the brief names a cost.
- Proof: GYM `works[SCR-003].first_question` "...what does it cost me?", with no cost part in `parts`; MB `lines[APP.money.1]` gives the at-collection rule, so MB is fine.
- Harm: a gym builder shows a price with no way to pay and no rule for failed payment, refund or receipt. Or the builder makes up a card flow. Screen example: GYM SCR-003 shows "Book this class" with the question about cost and no figure.
- Filled by: Compass, by asking one question when money is named: "How do people pay: in the app, at the counter, or later?" Assume and show if the user does not answer.
- Simplest fix: one question in Compass when a price is said. If "in the app", Spec adds a `pays` block to the checkout action (provider left to the builder, currency, the amount sent, what happens on failure). If not, Spec writes the money line once.
- Cost: 1 question per app that has money; no model call; time small.
- My decision: keep as MUST for apps that name a price. Not needed for apps with no money.

### G-2202 · Save and send buttons do not state their success words

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app with a save or send button | FIXED | S | SEEN |

- Missing: the success text of a save button, or a line that says there is none and where the person lands.
- Proof: MB `works[SCR-003].actions[SCR-003.send_order].says` is "" and `.changes` says "SCR-007 opens at once, without a sentence in arrival_note, and says that it arrived." The sentence "Your order has arrived at the bakery." sits on SCR-007 (`words` my_order.has_arrived; decision DEC-842). MB `actions[SCR-006.save_name].says` is "" and words have no name_on_the_bag.save_name.done. The schema allows "" (`lanes/book/screen_works/schema.py:117`).
- Harm: a builder does not know whether to show a toast. The name form may show a message the author did not intend, or none at all. Screen example: after "Send order" the builder shows "Order sent!" from its own guess, not the book's words.
- Filled by: Spec, by a prompt rule (see P-2201).
- Simplest fix: P-2201.
- Cost: none; about 40 extra prompt tokens.
- My decision: WORTH IT. Fix with P-2201.

### G-2203 · Save buttons give no words while they wait

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app with a server save | FIXED | S | SEEN |

- Missing: the words the person reads while a save or send waits, on forms that have none.
- Proof: BBB `works[SCR-008].actions[SCR-008.save_new].locked` "All fields and buttons but the way back." and no waiting sentence in `words/en.json` for task_write. Compare MB `parts[SCR-003.sending_state]` "Your order is being sent." and BBB `me_name.save_name.waiting`.
- Harm: the person taps Save task, the fields lock, and nothing says why. Builder guesses a spinner or a label. Screen example: BBB SCR-008 with no network reply for 8 seconds shows a grey form and no line.
- Filled by: Spec, with a prompt rule (P-2201): "locked" names the words read while it waits.
- Simplest fix: P-2201. Optional: the foundation gives one standard waiting line for all server buttons, so Spec writes only exceptions. That is a foundation change, not a model call.
- Cost: none; a few words per save button.
- My decision: WORTH IT. Use P-2201 first; the foundation default is a later option.

### G-2204 · Currency is still open when the book is built

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 and 3 | every app that shows a price | FIXED | S | SEEN |

- Missing: the currency of the prices. Compass left it open, so the build book has no currency and no rule for the total without one.
- Proof: MB `open_points` and `decisions[DEC-020]` (kind open, "Not answered yet"). MB `parts[SCR-003.total].format` "12.00 with the money". MB `works[SCR-003].still_open` lists "other_price: not said: format". MB `parts[SCR-003.loaves].format` shows "Rye loaf, 4.20, Whole" with no sign, which conflicts with the rule in START.md that an amount always shows the sign of its currency, even in an example.
- Harm: every price is wrong or is shown with a guessed sign. Screen example: MB SCR-003 total shows "12.00" beside a guessed sign on the checkout and on SCR-001 at once.
- Filled by: Compass asks (CHK-003 already is the question; it was not answered in this sample). Spec writes the total with no currency (show the amount alone and say no order can be sent, as DEC-020 says), and gives the other-price format.
- Simplest fix: make currency a required answer before Gate 1 (one card); Spec fills the no-currency case in `total` and `other_price`.
- Cost: 1 question; no model call; no money.
- My decision: keep MUST for apps that show prices. The question already exists (CHK-003), so the fix is to make it required.

### B-2201 · Words for "not enough left" differ from the sheet

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT (was MUST) | 3 (Spec) | every app with stock limits | FIXED | S | SEEN |

- Missing: one wording for one error. The sheet and the word file disagree.
- Proof: MB `works[SCR-003].actions[SCR-003.send_order].failures[SCR-003.send_order.not_enough_left].says` = "{name}: only {left_count} of your {count} is left. Nothing is ordered yet." and `words` check_my_order.send_order.not_enough_left = "{name}: you chose {count}, only {left_count} left. Nothing is ordered yet." The same sheet sentence appears for send_in_place and send_change (their words keys were not found by the script, see NOT CHECKED).
- Harm: the person sees a sentence the sheet does not describe, with the word "chose" where the sheet says "your". Agent 5 may copy either. Screen example: a customer with 3 rye loaves, 1 left, reads "you chose 3, only 1 left" on send and "only 1 of your 3 is left" on the change screen.
- Filled by: Spec, by a code check: the word file is built from the sheet's `says`, and a test fails when they differ.
- Simplest fix: a string-equal check at book build between `failures[].says` and `words`.
- Cost: none (a code check, no model call).
- My decision: WORTH IT. Downgraded from MUST: the error is the same and only the wording differs.

### B-2202 · Gym cancel's lost-answer text is copied from booking

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (stand-in author) | every app with a cancel button | FIXED | S | SEEN |

- Missing: the right lost-answer text for cancel.
- Proof: GYM `works[SCR-006].actions[SCR-006.confirm_cancel].answer_lost` = "The screen asks again; nothing is booked twice." A cancel books nothing; `actions[SCR-003.book].answer_lost` has the same words.
- Harm: the builder writes "nothing is booked twice" for cancel and does not check whether the cancel happened. Screen example: GYM SCR-006, after "Yes, cancel" with no reply, the builder asks again without saying whether the booking is gone.
- Filled by: Spec (or the hand writer of a stand-in). Write "nothing is cancelled twice; the screen asks whether it is cancelled."
- Simplest fix: correct the text.
- Cost: none.
- My decision: WORTH IT. This is in a stand-in book, so it shows the risk of hand-written text, not agent behaviour.

### B-2203 · A failure text names a code that does not exist

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app with form checks | FIXED | S | SEEN |

- Missing: a correct code name inside the failure text.
- Proof: MB `works[SCR-006].actions[SCR-006.save_name].failures[not_valid].next` = "That for sign_not_allowed; too_short and too_long read as in the checks." The failure list has only `not_valid` and `signed_out`.
- Harm: the builder cannot tell which error this is and may build a fifth error that the sheet never meant. Screen example: MB SCR-006, a name with a digit gives the not-valid text; the builder does not know which code to show in the "next" case.
- Filled by: Spec, by a check that every code named in text exists as a failure row.
- Simplest fix: the same string check as B-2201, extended to codes.
- Cost: none.
- My decision: WORTH IT.

### P-2201 · Prompt rule: every save or send button states its success and its wait words

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec) | every app with a save or send | FIXED | S | SEEN |

- Missing: the prompt does not ask for success words or wait words on server buttons.
- Proof: the button rule is item 3 of the list, at line 17 of `agents/spec/src/mde_spec_agent/lanes/book/screen_works/system.jinja` (SEEN). The schema has `locked` ("what is locked while waiting") and `says` ("success: what is said") both with empty defaults (`schema.py:114`, `:117`).
- Old text (end of line 3): "...Give failures one row for every error of its server call, and one for each mode where it ends differently."
- New text (add after it): "A button that saves or sends also gives `says` with its success words, or writes that it is silent and where the person lands. Its `locked` names the words the person reads while it waits, or says there are none."
- Harm: see G-2202 and G-2203.
- Filled by: Spec, through its prompt.
- Simplest fix: the new sentence above. No new field, no new step.
- Cost: about 40 prompt tokens per call of the screen-works lane; no question, no extra model call.
- My decision: WORTH IT. I did not run the prompt; the text above is the proposal.

### I-2201 · A payment block for in-app payment (only if G-2201 says yes)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 (Spec) | apps that take money in the app | AGENT 5 DECIDES | M | GUESS |

- Missing: a set of fields for in-app payment (method, provider, amount sent, currency, refund, receipt).
- Proof: no sample book has one; the MB book does not need it.
- Harm: without it, an in-app payment screen is built from guesses. With it, the builder may build a provider-specific flow the owner did not choose.
- Filled by: Compass, if the user says money moves in the app; else nothing.
- Simplest fix: none until G-2201 is answered yes in a real run.
- Cost: 1 to 3 questions for in-app payment apps; money and time only at build time.
- My decision: IDEA. Test it only after the first run where the user names in-app payment.

### C-2201 · Some sheet fields may not be read by the builder

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | cut candidate | AGENT 5 DECIDES | S | GUESS |

- Missing: nothing. This is a cut candidate.
- Proof: `works[SCR-003]` has `answered`, `written`, `reader_order` and `tests`. `answered` and `written` look like bookkeeping for the verifier.
- Harm: if a builder reads them, nothing breaks; if not, the sheet is larger than it needs to be (the SCR-003 sheet file is 69 KB, SEEN).
- Filled by: nobody; test in a run which fields the builder reads.
- Simplest fix: measure which fields an agent 5 worker reads before cutting.
- Cost: a run of agent 5 on one screen.
- My decision: IDEA. Do not cut before a run shows it.

---

## 5. NOT CHECKED

- The Spec prompts other than `screen_works` (the `ways`, product plan and journey prompts) and the words-generation code. I do not know whether `words/en.json` is made by code or by a model, and I did not check it.
- Whether `send_in_place` and `send_change` have their own words keys for the "not enough left" sentence. The script found no match for the sheet sentence in those two modes (B-2201).
- MB SCR-022 (bread form with upload) and SCR-026 (bakery details with hours): route stubs only, no sheet. Not traced.
- BBB SCR-012 (box form) and SCR-004 (name, cities, moving day): not traced beyond one failure text.
- Verify agent: not read. `scripts/flow.py` does not start it (brief).
- Keyboard types, pictures and uploads in forms, and the look: not traced.
- The GYM book has no words, no sheet files and no build book. Its grades show only the record text.
- No Spec run was made and no model was called. I opened no `.env` file. I ran only read-only Python to parse JSON and compare strings, and `grep` to find references. I did not run the test suite (not asked for this block).
