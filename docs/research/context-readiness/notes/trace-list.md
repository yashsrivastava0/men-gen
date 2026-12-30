# Trace: the LONG LIST screen

Lens: a screen that shows many rows of records (search, filter, sort, paging, row tap, empty state, pull to refresh).
Author: block 21 subagent. Finding IDs in this file are G-21xx, B-21xx, P-21xx, C-21xx, I-21xx.

Contents
1. Books and screens used
2. Trace table
3. Guessed questions
4. Findings (block 21)
5. NOT CHECKED

Labels: SEEN = I opened it. INFERRED = worked out from SEEN facts. GUESS = a guess.

---

## 1. Books and screens used

Three books. Two are agent output. One is not.

| Tag | Path (repo root) | What it is | Screens used |
|---|---|---|---|
| Book A | `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/` | Morning Bread, a bakery app. Partial book: SCR-001 to SCR-007 written (`START.md`) | SCR-001 Bread for tomorrow (list, sheet `works/screens/SCR-001.md`). SCR-008 and SCR-015 exist only as briefs |
| Book B | `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/` | A moving-plan app. All 20 screens written | SCR-006 Tasks (`works/screens/SCR-006.md`), SCR-010 Boxes (`works/screens/SCR-010.md`), SCR-013 and SCR-014 (briefs only) |
| Book C | `docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book/` | Gym classes. Written BY HAND as a STAND-IN (`README.md`, `records.json` `meta`). Not agent output | SCR-002 Classes this week, SCR-005 My bookings |

Use of Book C: its `records.json` has one flat record per topic. Its `works[1]` is SCR-002 and `works[4]` is SCR-005. So its findings show what a Spec-shaped book can say, not what agents 1 to 4 produce today.

Record paths below are relative to each book's `book/` folder. `works[i]` means the index in `records.json`.

---

## 2. Trace table

Grades: GOOD (builder can build it from the text), THIN (text exists but leaves a choice), MISSING (no text).

| # | Item a builder needs | Agent | records.json path | Quote (or what is missing) | Grade |
|---|---|---|---|---|---|
| 1 | The record a list shows, and its fields | Spec (3), from Compass and Research | A: `things[2]` Bread; B: `things[2]` Task, `things[4]` Box; C: `things[0]` GymClass | A: “id, state, name, picture, contents, allergens, price, baking_days, most_per_morning, can_be_sliced …” | GOOD |
| 2 | The one list call and its outputs | Spec (3) | A: `operations[16]` listBreads (`outs`: breads many, true) | “GET /breads … every bread on offer with its price, its state for that morning and the caller's own sent number.” | GOOD |
| 3 | Which fields show on a row | Spec (3) | A: `works/screens/SCR-001.md:42-61` (what it shows table); A: `patterns[2]` PAT.list_row.1 | Patterns: “the name on the left, the price at the right edge”. Sheet: `bread_name`, `bread_price`, `bread_why_not`, `bread_few_left` | GOOD |
| 4 | Missing-value rules for row fields | Spec (3) | A: `works/screens/SCR-001.md:55` (`bread_price`), `:54` (`bread_picture`) | “No money chosen: “4.20”.” “First letter of the name: “R”.” | GOOD |
| 5 | Name clash for the same cap | Spec (3) | A: `things[2].fields` `most_per_morning` vs `operations[16].outs` `most_for_me` | Two names for one number. The sheet uses the call's name. | THIN (small) |
| 6 | Search on a customer list | Spec (3) | A: `lines[132]` FTR-005.not_part.1 | “No stars, no comments, no search, no favourites.” | GOOD (decided no) |
| 7 | Search on the owner's Morning list (SCR-015) | Spec (3) | A: `looks/components.md:29` (CMP-25 TextEntry; “The search on the Morning list is the same field…”) ; A: `not_needed[314].because` “…so the search runs there and works without internet too.” | The search is described in the look and in a not-needed note. No fixed sheet for SCR-015 in the partial book, so which fields it matches is not said. | THIN |
| 8 | Filter: which filters, how they are chosen | Spec (3) | C: `works[1].inputs[0]` kind, `works[1].inputs[1]` day (choice, starts_as “All”) | “Kind … One of yoga, strength, cardio, dance, pilates, or All”. | GOOD |
| 9 | Filter: when it applies | Spec (3) | C: `works[1].actions[apply_filter]` “Show these classes” | Needs a press on a button. No instant filter stated. | THIN (see I-2101) |
| 10 | Filter: memory | Spec (3) | C: `works[1].inputs[0].kept` vs `screen_looks[1].layouts[0].remembered_for` | Input: “The typed value stays until the screen is left.” Layout: “The last filter stays until the app is closed.” | MISSING (contradiction, see B-2102) |
| 11 | Filter: hide and show a group | Spec (3) | B: `works/screens/SCR-010.md:139-150` “Show unpacked boxes” / “Hide unpacked boxes” | Stands only when box_count is higher than packed_count. | GOOD |
| 12 | Sort rule | Spec (3) | A: `operations[16].paging` (sort text); B: `operations[34].paging` (listBoxes order); C: `operations[2].does` “in time order” | A: “First the breads that can be ordered … by name; then all others, by name.” B: packed boxes with the mark first, then rooms, then unpacked. | GOOD |
| 13 | Sort rule, long tie-breaks | Spec (3) | B: `operations[19].paging` (listTasks) | Four tie-break steps for the same date. Correct, but long. | GOOD (over-detailed, see C-2101) |
| 14 | Paging | Spec (3) | A: `works/screens/SCR-001.md:92` “All breads at once, no pages: a bakery has a few dozen at most.”; B: `works/screens/SCR-010.md:72` “No pages: a move has at most 300 boxes” | Both state the cap. | GOOD |
| 15 | Paging, large list with a next page | Spec (3) | A: `operations[6]` listMyOrders `paging`: “Of the earlier ones 50 come at once … next_page … brings the next 50.” | The screen sheet SCR-008 is not written in Book A. No text says how the customer reaches the next 50. | THIN |
| 16 | Paging for a small list | Spec (3) | C: `operations[2].paging` “none” | Max 14 per week (`things[0].how_many`). | GOOD |
| 17 | Live refresh (other people's changes) | Spec (3) | A: `operations[16].live` “every 10 seconds while the screen is open”; B: `operations[34].live` “every 5 seconds”; B: `operations[19].live` “every 5 seconds” | Each names when, and what happens to the numbers chosen. | GOOD |
| 18 | Live refresh where the book promises one | Spec (3) | C: `works[1].moments[0]` SCR-002.moment.full (“The row changes from places left to Full.”); C: `operations[2].live` = “” and `reloads` = [] | Promise with no mechanism. | MISSING (see B-2101) |
| 19 | Pull to refresh | Spec (3) | none in A, B or C (grep for “pull”, “refresh” gives only `refreshSession` and look words) | Not decided anywhere. | MISSING |
| 20 | First load on a phone with no data, online | Spec (3) | A: `works/screens/SCR-001.md:249-` States table: ids `m.opens`, `m.no_morning`, … (no loading id); `:51` `shelf_empty` “never while loading” | Nothing says what the list shows while the first answer is due. | MISSING |
| 21 | First load, same item in Book B | Spec (3) | B: `works/screens/SCR-010.md:165` `m.opening` “Never loaded: only heading, add_box and the bottom row” | Explicit. | GOOD |
| 22 | Loading text in Book C | Spec (3) | C: `works[1].parts` SCR-002.loading “Loading the week...” | Explicit text, no skeleton. | GOOD |
| 23 | Empty state, filter has no match | Spec (3) | C: `works[1].parts` SCR-002.empty “No classes match. Try another kind or day.” | Covers the filter case only. | THIN (see G-2108) |
| 24 | Empty state, nothing at all | Spec (3) | A: `works/screens/SCR-001.md:51` `shelf_empty`; A: `patterns[11]` PAT.empty_state.1 “one whole sentence … where the first row would stand”; B: `works/screens/SCR-010.md:167` `m.nothing_there` | Explicit, with a call to action. | GOOD |
| 25 | Error state with retry | Spec (3) | A: `works/screens/SCR-001.md:74-76` `loading_failed`, `never_loaded_failed` (try_again); B: `works/screens/SCR-010.md:166` `m.load_failed`; C: `works[1].parts` SCR-002.error | All three say what to do. | GOOD |
| 26 | Row tap target | Spec (3) | A: `works/screens/SCR-001.md` Buttons, `{name}` (`SCR-001.open_bread`) “Stands: At every bread.”; A: `patterns[2]` “touch anywhere else on the row opens the thing” | Explicit. | GOOD |
| 27 | Row tap target, Book C | Spec (3) | C: `works[1].actions[open_class]` “stands: a row of the list”; C: `screen_looks[1].layouts[0].zones[2].parts[0]` puts SCR-002.open_class as a bottom PrimaryButton | Two places for one action, and the bottom one has no chosen class. (see B-2103) | MISSING (contradiction) |
| 28 | What the tap passes on | Spec (3) | A: `open_bread` “Hands over: bread_id”; C: `open_class` “hands_over: class_id” | Explicit. | GOOD |
| 29 | Coming back from the detail | Spec (3) | A: `open_bread` “Back from there goes to: Here, at the same bread, with the number as changed there.”; A: `patterns` “the spot in a list is kept” (`looks/patterns.md`); C: `open_class.back_from_there` = “” | A says it. C is empty. | GOOD (A), MISSING (C) |
| 30 | Who sees which rows | Spec (3) | A: `works/screens/SCR-001.md` “Not allowed: Owner and helper: SCR-014 opens.”; B: `operations[34].does` “Gives all boxes of the caller's move”; C: `operations[7]` listMyBookings “whose: the member” | Each names the scope. | GOOD |
| 31 | Rows that vanish while open | Spec (3) | B: `works/screens/SCR-010.md` `m.other_changes` (“Within 5 seconds the box stands at its new place or is gone”); B: `rules` RUL-912, RUL-915 | Explicit. | GOOD |
| 32 | Staleness line when offline | Spec (3) | A: `works/screens/SCR-001.md:60` `loaded_when` “No internet. This was loaded today at 3:12 pm.” | Explicit. | GOOD |
| 33 | Time zone for “today” and for the week | Spec (3) | A: `operations[16].outs` `time_zone`; B: `operations[19].ins` `today` (phone's day); C: `works[1].parts` SCR-002.week source `fixed.monday` (not defined anywhere); `GymClass.starts_at` “local time” | A and B say it. C has no zone and an undefined `fixed.monday` (grep finds it only in the two uses). | THIN (see G-2105) |
| 34 | A period control (previous or next week) | Spec (3) | C: no field, no action, no operation input for it (`operations[2].ins` has `week_start` only) | Only “this week”. | MISSING (see G-2104) |
| 35 | Booking horizon and started classes | Spec (3) | C: no rule (`rules[1]` RUL-002 is about places only) | Not said. | MISSING (see G-2111) |
| 36 | Expected row count | Spec (3) | A: “a few dozen at most”; B: “at most 300”; C: `things[0].how_many` “14 in the week” | Explicit. | GOOD |
| 37 | Search on a 300-row list | Spec (3) | B: none (grep: no search in any record) | No find by number; rooms are the only way in. | MISSING (see G-2107) |
| 38 | Wording error in a sheet | Spec (3) | B: `works/screens/SCR-010.md:249` (under `## Holes`) “The failure not_in_move of “Unpacked” does not say: says.” | An unfinished sentence. | THIN (see B-2105) |
| 39 | One source for the kind list | Spec (3) | C: `things[0].fields` kind `choices` [yoga, strength, cardio, dance, pilates] AND `works[1].inputs[0].limits` repeats the list as text | Two copies. | THIN (see C-2102) |
Summary of the table: about half the list items are GOOD. The main holes are: the first-load state (row 20), pull to refresh (row 19), the period (rows 33 to 35), search on long lists (rows 7, 37), and two contradictions in Book C (rows 10, 27).

---

## 3. Guessed questions

Each is what I would have to decide while building the list with only the text above.

1. [INFERRED] On a new phone, online, with no data yet: what does the bread list show while the first answer is coming? Blank, the shelf sentence, or a loader? (Row 20. The sheet forbids the shelf sentence “while loading”, but gives no other text.)
2. [INFERRED] Does any list have pull to refresh? No book says. (Row 19.)
3. [GUESS] When the 10 second refresh brings new rows, do the rows jump, flash, or keep the place? (Row 17. Only the numbers are covered.)
4. [INFERRED] Which Monday is “Week of {monday}” for a member in another time zone? `fixed.monday` is not defined. (Row 33.)
5. [INFERRED] Can a member see or book next week's classes? No control exists. (Row 34.)
6. [INFERRED] Does a class that started 10 minutes ago still show as bookable? No rule. (Row 35.)
7. [INFERRED] Does the kind or day filter stay after the member goes to a class and comes back? Two texts disagree. (Row 10.)
8. [INFERRED] Which button opens a class: a tap on the row, or the bottom “Open class” button? And which class does the bottom button use? (Row 27.)
9. [INFERRED] If a class fills while the list is open, does the row change? Nothing reloads the list. (Row 18.)
10. [GUESS] With 300 boxes, how does the owner find box 212? Scroll the room groups? (Row 37.)
11. [INFERRED] After the first 50 older orders, how does the customer reach the next 50? SCR-008 has no sheet. (Row 15.)
12. [INFERRED] On the owner's Morning list, what does the search match: name, bread, number, total? Does it search only the phone copy? No fixed sheet. (Row 7.)
13. [INFERRED] Gym: if the gym has no class at all this week, which sentence shows? Only the filter sentence exists. (Row 23.)
14. [GUESS] After coming back from a detail in Book C, does the list reload? `back_from_there` is empty. (Row 29.)
15. [GUESS] Does a list show a count line, such as “14 classes this week”? Not asked for; Book B has one for boxes. (Row 22 and I-2102.)

---

## 4. Findings (block 21)

Levels: MUST 5, WORTH IT 11, IDEA 2. One MUST was downgraded by the “would a real team need this” test (G-2103). Six MUSTs were written first, five stayed.

Books: A = Book A, B = Book B, C = Book C (hand-written stand-in, see section 1).

### G-2101 · No first-load state for a list
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every app with a list that loads from the server | FIXED | S | SEEN |
- Missing: one rule for what a list shows before its first answer, and a loading state id in the states table.
- Proof: Book A `works/screens/SCR-001.md:249-` (states table has no loading id); `:51` `shelf_empty` says “never while loading”. Book B shows the right pattern at `works/screens/SCR-010.md:165` (`m.opening`).
- Harm: On a new phone, online, Bread for tomorrow either shows nothing, or agent 5 picks the shelf sentence “The bakery is still filling its shelf” while the first answer is on its way. The sheet forbids exactly that.
- Filled by: Spec, by a short rule in the list pattern. No question to the user.
- Simplest fix: Add to every list sheet a `m.opening` state (“first answer due: show the list's place, a placeholder row, no empty sentence”). Put a default in `looks/patterns.md` too.
- Cost: 0 questions, 0 calls, about 2 lines per sheet.
- My decision: Recommend accept. Fix in the Spec prompt (P-2101).

### G-2102 · No decision on pull to refresh
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app with a list | SUGGESTION | S | SEEN |
- Missing: a yes or no for pull to refresh, as a default in the list pattern.
- Proof: no record in Books A, B or C uses “pull” or “refresh” for a list (grep). Lists already refresh by timer: A `operations[16].live`, B `operations[34].live`.
- Harm: Agent 5 adds pull to refresh to some lists and not others, or adds it to none. The owner expects it on a phone list.
- Filled by: Spec, by a default in `looks/patterns.md`.
- Simplest fix: One line in the list pattern: “Pull down refreshes the list, always; timers stay.” Or “No pull; the timer does it.”
- Cost: 0 questions, 0 calls.
- My decision: Recommend the one-line default, either way.

### G-2103 · Search on the owner's Morning list is in the look, not in the fixed half
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT (was MUST; downgraded) | 3 | apps with a list of more than about 20 rows that users look up by name | FIXED | S | SEEN |
- Missing: a fixed sheet rule for search: which fields it matches, offline or not, and what “Clear” does.
- Proof: `docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/looks/components.md:29` (“The search on the Morning list is the same field …”); `not_needed[314].because` (“the search runs there and works without internet”); SCR-015 has a brief (`briefs[14]`) but no sheet (`START.md`: partial book).
- Harm: Agent 5 picks what the search matches (maybe only name, not number). The owner searches “Anna” and gets no hit for her order number.
- Filled by: Spec, in the fixed sheet. No question needed if the rule is “name, number and bread”.
- Simplest fix: One fixed line on the search rows: “Matches name, number and bread; works offline on the loaded list.”
- Cost: 0 questions, 0 calls.
- My decision: Downgraded, because the book is partial: the sheet is simply not written yet. Becomes MUST if the full book still has the search only in the look.

### G-2104 · No period control or booking horizon for a dated list
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 | every app that books dated slots (classes, appointments, tables) | SUGGESTION | S | SEEN |
- Missing: how far ahead a member can see and book, and whether the member can go back to earlier periods.
- Proof: Book C `works[1].parts` SCR-002.title/week (“This week”); `operations[2]` listClasses `week_start` only, `does` “Gives the classes of the week”. No previous or next control in `works[1]`.
- Harm: Agent 5 builds “this week” only. A member on Friday cannot book next Monday. Or it builds a week picker nobody asked for.
- Filled by: Compass asks the user once: “How far ahead can members book, and can they look back?” Shows the answer for approval.
- Simplest fix: One question in Compass, and one line in the brief (“Booking: N weeks ahead, look back: yes or no”).
- Cost: 1 question to the user. 0 model calls beyond the normal discovery turn.
- My decision: Recommend accept. Needed by every booking app. Book C is hand-written, so its gap is a shape gap, not a Compass output.

### G-2105 · Dated list has no time zone and an undefined week start
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 and 3 | every app that shows dates by day | FIXED | S | SEEN |
- Missing: the time zone of the business or the member, and the definition of `fixed.monday`.
- Proof: Book C `works[1].parts` SCR-002.week source `fixed.monday`, which has no definition (the name appears only in the two uses); `things[0]` GymClass `starts_at` “The start time, 24 hour clock, local time.” No zone anywhere. Book A has the right model: `operations[16].outs` `time_zone` (bakery).
- Harm: “Week of 6 January” is computed in the server zone. A member one day behind sees a different week.
- Filled by: Compass asks the place of the business (already done for the bakery's details). Spec writes the zone into the record.
- Simplest fix: Add a `time_zone` field to the business record and say “week starts Monday, in the business zone” once in the global rules.
- Cost: 0 questions if Compass already asks the address; else 1 question.
- My decision: Recommend accept.

### G-2107 · A 300-row list has no way to find one row
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | lists that can reach 100 or more rows, where the user looks up one by number or name | SUGGESTION | S | SEEN |
- Missing: a find field, or a rule that says no find field and why.
- Proof: Book B `works/screens/SCR-010.md:72` (“No pages: a move has at most 300 boxes”); no search in any Book B record (grep); groups by room are the only way in.
- Harm: Owner looks for box 212 among 300 rows. Agent 5 builds scrolling only, and the owner gives up.
- Filled by: Spec, by a rule: “Above 50 rows: a find field on the number and the words.”
- Simplest fix: One rule in the list pattern, with a threshold.
- Cost: 0 questions, 0 calls.
- My decision: Recommend the threshold rule. The number in the rule is a guess; a team would test it.

### G-2108 · Empty state covers only the filter case
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app with filters | FIXED | S | SEEN |
- Missing: a sentence for “no rows at all” that is different from “no rows match the filter”.
- Proof: Book C `works[1].parts` SCR-002.empty (“No classes match. Try another kind or day.”); `works[1].modes` “empty: no class matches the filters”.
- Harm: A week with no classes at all says “Try another kind or day”, which sends the member to change filters that do nothing.
- Filled by: Spec, one more part on the sheet.
- Simplest fix: Add `SCR-002.empty_week`: “No classes this week yet.” Keep the filter one for filter misses.
- Cost: 0 questions, 0 calls.
- My decision: Recommend accept.

### G-2110 · A list with a next page has no way to reach it
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps whose lists can exceed one page (orders, history) | FIXED | S | INFERRED |
- Missing: how the user reaches older rows: a button at the foot, or scroll-to-load.
- Proof: Book A `operations[6]` listMyOrders `paging` (“50 come at once … next_page … brings the next 50”). SCR-008 sheet not written (partial book). INFERRED that the screen sheet will need the rule.
- Harm: Agent 5 loads the first 50 and never shows the rest, or loads all of them at once.
- Filled by: Spec, in the screen sheet.
- Simplest fix: One part on the list sheet: “More: a button under the last row, the next 50.”
- Cost: 0 questions, 0 calls.
- My decision: Recommend accept when SCR-008 is written. Re-check then.

### G-2111 · Booking list does not say what happens to a started class
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps with bookable time slots | AGENT 5 DECIDES | S | SEEN |
- Missing: whether a class that has started is still listed, still bookable, or moved to “past”.
- Proof: Book C `things[0]` GymClass has `starts_at` and `length_minutes`; no rule in `rules` mentions the start time (RUL-002 is places only).
- Harm: A member taps Book on a class that began 10 minutes ago. The server says no; the screen has no sentence for it.
- Filled by: Compass asks with G-2104, or Spec sets “started classes are not bookable, shown greyed for 15 minutes”.
- Simplest fix: One rule in the booking domain.
- Cost: 0 questions if bundled with G-2104.
- My decision: Bundle with G-2104.

### B-2101 · A class that fills is promised to change, but nothing reloads the list
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every booking app | FIXED | S | SEEN |
- Missing: the live mechanism that the moment needs.
- Proof: Book C `works[1].moments[0]` SCR-002.moment.full (“The row changes from places left to Full.”); `operations[2]` OPR-003 `live` = “”, `reloads` = [].
- Harm: A member sees “3 places left”, taps Book, and the booking fails. The row never changed on the screen.
- Filled by: Spec.
- Simplest fix: Set OPR-003 `live` to “every 10 seconds while the screen is open, and when the screen comes back to the front”, as Book A does.
- Cost: About 10 calls a minute per open screen on the server side. Money small, but a rate limit may be needed.
- My decision: Recommend accept. Repro: open SCR-002 on phone 1. On phone 2 book the last place. Phone 1 still says “1 place left” after 30 seconds.

### B-2102 · Filter memory: two texts disagree
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | apps with filters on a list | FIXED | S | SEEN |
- Missing: one rule for how long a filter stays.
- Proof: Book C `works[1].inputs[0].kept` (“The typed value stays until the screen is left.”); `screen_looks[1].layouts[0].remembered_for` (“The last filter stays until the app is closed.”).
- Harm: Agent 5 picks one. The member goes into a class, comes back, and sees either the filter or the full list. The test SCR-002.test.1 covers neither.
- Filled by: Spec, one rule.
- Simplest fix: Pick one. Recommend “until the app is closed” for a member app.
- Cost: 0.
- My decision: Recommend the app-closed rule. Note: the book check said “Ready” (`README.md`, “The last run said Ready”), so the check missed this contradiction. See P-2101.

### B-2103 · “Open class” appears as a row tap and as a bottom button
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every list with a tap target | FIXED | S | SEEN |
- Missing: one place for the open action, and which row it uses.
- Proof: Book C `works[1].actions[open_class]` stands: “a row of the list”; `screen_looks[1].layouts[0].zones` bottom zone lists `SCR-002.open_class` as a PrimaryButton.
- Harm: Agent 5 builds one bottom button “Open class” that has no class selected. Or it opens the first class. The member taps the bottom button and gets the wrong class.
- Filled by: Spec.
- Simplest fix: Remove `open_class` from the bottom zone. The row tap is the open action (as Book A does).
- Cost: 0.
- My decision: Recommend accept.

### B-2105 · An unfinished sentence in a sheet
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app (a sheet error breaks trust in the book) | FIXED | S | SEEN |
- Missing: the failure text for `not_in_move` on “Unpacked”.
- Proof: Book B `works/screens/SCR-010.md:249` (“The failure not_in_move of “Unpacked” does not say: says.”), under `## Holes`.
- Harm: Agent 5 invents the sentence for a failure that is in the list. Or it shows nothing.
- Filled by: Spec, rewrite the sentence.
- Simplest fix: Write the sentence, or drop the hole if `m.out_of_move` already covers it (it does: `SCR-010.md` `m.out_of_move`).
- Cost: 0.
- My decision: Recommend the drop, since `m.out_of_move` covers it. Verify then.

### P-2101 · Add a list checklist to the Spec prompt
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every list screen | FIXED | S | INFERRED |
- Missing: a checklist that every list sheet must answer: first load (G-2101), pull to refresh (G-2102), search with fields (G-2103, G-2107), paging and next page (G-2110), empty week versus empty filter (G-2108), tap target (B-2103), filter memory (B-2102), period (G-2104).
- Proof: INFERRED. The gaps above show that no list rule catches these items. I did not read the Spec prompt in full (section 5), so “no checklist” is not SEEN.
- Harm: Each list sheet answers these in its own way, or not at all, and the book check says “Ready”.
- Filled by: Spec, prompt text. No model call added.
- Simplest fix: Add the checklist to the list part of the Spec prompt. Add one check to the book validator that the checklist is answered.
- Cost: 0 questions, 0 model calls, about 20 lines of prompt. The validator check is a small code change (not made here).
- My decision: Recommend accept.

### C-2101 · Long tie-break sentence in the Tasks list
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every list with a sort | FIXED | S | SEEN |
- Cut: the four-step tie-break for tasks with the same date (nobody-has first, then usual order, then written order).
- Proof: Book B `operations[19].paging` (“In each group the earliest date stands on top … with the same date first tasks that nobody has, then the usual ones in the order of the ready-made list, then those the parents wrote …”).
- Harm (of keeping it): none for agent 5, but the sentence costs context in every task call and hides the one rule that matters.
- Filled by: Spec.
- Simplest fix: Keep “groups in this order; earliest date first; then the order written”. Keep the rest in the per-task rule only if a test needs it.
- Cost: saves about 60 words per list call. No questions.
- My decision: Recommend the cut.

### C-2102 · The kind list is written twice
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with a choice field used by a filter | FIXED | S | SEEN |
- Cut: the copy of the choice list in the input text.
- Proof: Book C `things[0].fields` kind `choices` = [yoga, strength, cardio, dance, pilates]; `works[1].inputs[0].limits` = “One of yoga, strength, cardio, dance, pilates, or All”.
- Harm: A kind is added in one place. The filter still shows the old list.
- Filled by: Spec, point the input to the choice field.
- Simplest fix: Limits read “One of the kinds in GymClass.kind, or All”.
- Cost: 0.
- My decision: Recommend the cut.

### I-2101 · Filters apply at once
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps with two or three filters | SUGGESTION | S | GUESS |
- Idea: drop the “Show these classes” button; each chip reloads the list.
- Why it may matter: fewer taps; the member sees the result at once.
- Cost: more calls per tap (about one per chip). Not measured.
- How to find out: a two-user test on a phone; count taps and time.
- My decision: Not recommended now. Keep as an idea.

### I-2102 · A count line above the list
| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | lists where the count is the first answer (classes, boxes) | SUGGESTION | S | GUESS |
- Idea: “14 classes this week” or “31 of 48 boxes still packed” above the list, as Book B does for boxes.
- Why it may matter: the first thing a user looks for.
- Cost: 0 calls; one line of text per list.
- How to find out: ask two users what they read first.
- My decision: Not recommended now.

---

## 5. NOT CHECKED

- I did not run the book check (`harness/`, `node src/cli/main.ts check …`). DID NOT RUN. The gym README says it said “Ready”; I did not verify that.
- I did not run any Python test, the harness, or any model call. My Python was only reads of JSON.
- Book A SCR-008 (My orders), SCR-013 and SCR-014 (children), SCR-015 (Morning list) have no sheets in the partial book. Only their briefs and some lines were read. Row 15 and G-2103 rest on that.
- Book B SCR-013 and SCR-014 (lists): not read beyond the brief.
- I read the list parts of Book B SCR-006 and SCR-010 in full. I read Book A SCR-001 in full (states, buttons, rules, tests), but skipped the long rules section.
- `looks/patterns.md` (both books): I read only the list, empty and feedback patterns. The motion and transition sections were not read.
- The full text of the Spec agent prompt and the validators (`agents/spec`): not read here. P-2101 assumes the prompt has no list checklist. That is INFERRED, not verified.
- Whether any agent 1 to 4 code makes the list parts for a real run: not checked (no run). Book C is hand-written, so its findings say about the shape, not about today's agents.
- The gym book's `make_book.py` was not read.
- Pull to refresh and search in the look files (`looks-of-five-apps/`): not read in full.
- Cost and rate-limit figures (B-2101) are estimates from the 10 second and 5 second intervals in the books. Not measured.
