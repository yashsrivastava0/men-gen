# Build test: three ways to give the same screens to a builder (2026-12-24)

**Question:** does better context change what a builder makes, or only how nice the paper looks? Until this test nobody had written a screen from one of our packs.

**Answer:** yes, but not in the way of "fewer questions". With today's text the screens look finished and the booking cannot be completed. Cutting the same text smaller repairs little. Writing down the missing connections repairs most of it: of 24 points, 4 to 5 were right because today's text said so, and 15 to 16 because the completed one did.

This is a small test, one try per case. Read section 6 before quoting a number.

## 1. What was done

- App: the home services example (medium, 58 screens). Jobs: **sign in** (two screens), **choose a day and slot**, **check and book**. The last two are steps of one path.
- Three kinds of input for the same jobs:

| Set | What the builder got | Tokens: sign in / slot / book |
| --- | --- | --- |
| A, today | the exact text of today's build task (rules, theme, API, cards) | 28,944 / 15,112 / 22,356 |
| B, cut | the same facts, cut by plain code into a global sheet and a screen packet; missing facts marked `NOT STATED` ([recut.md](recut.md)) | 12,654 / 11,589 / 12,457 |
| C, completed | a global sheet and packets completed by hand in the proposed format ([target format](../../frontend-engine/examples/target-format/GLOBAL.md)) | 4,797 / 4,438 / 4,584 |

- Nine separate builders (coding-assistant subagents on one mid-size model) wrote the real React Native files, each from its one text only. They did not see each other, the web or the repository. They were told that a shared foundation exists and to use the names they need from it. Each also listed what it had to make up or ask.
- 24 points were written down **before** any code existed: 13 things the owner had said in the interview, 11 that follow from plain safety. Examples: "a mobile number only, no email", "the chosen slot reaches Check and book", "the price is never sent by the app".
- Two other subagents, on two different models, marked all files against that list. They did not know which set was which.
- The lead checked the marks that matter by searching in the code.

## 2. Results

24 points. Two numbers in a cell are the two graders. They gave the same mark on 70 of 72 points.

| | A, today | B, cut | C, completed |
| --- | --- | --- | --- |
| Right **because the text said it** | 4 and 5 | 7 and 8 | 15 and 16 |
| Right because the builder guessed well | 16 and 15 | 14 and 14 | 8 and 6 |
| Wrong | 4 and 4 | 2 and 1 | 0 and 0 |
| Missing | 0 and 0 | 1 and 1 | 1 and 2 |
| Places where the screens of the three builders do not fit | 4 and 4 | 2 and 4 | 3 and 3 |
| Things the builders made up or asked, by their own notes | 78 | 74 | 71 |
| of these, serious | 42 and 38 | 48 and 47 | 38 and 34 |

"Guessed" means that the builder's own notes call the point invented, or a contradiction it had to settle.

The two marks on which the graders differ, decided by reading the code: set B, "the slot reaches Check and book together with service and home", is **wrong** (the home is an id in one file and a whole record in the other). Set C, "only the next 7 days, 8 to 8", is **right** (the sheet says the server sends only slots that can exist). That gives 20, 21 and 23 right.

How to read it:

- **The builder is good at guessing.** With today's text it got 20 points right, but 15 or 16 of them by luck and experience, not from us. A less usual app probably gives it less to guess from.
- **What it guessed wrong are the things only the owner knows, or that cross from one screen to another:** where a new customer goes, what back does, how the chosen slot travels.
- **The number of notes hardly falls (78, 74, 71).** A better text does not make builders silent. The questions become finer: with set A "is this sign-in by email or by phone?", with set C "what if another person signs in on the same phone?".

## 3. What broke, checked in the code

**A, today.** The booking cannot be completed, for three separate reasons:

1. The slot screen keeps the choice as `slot { day, startsAt, endsAt }`; Check and book reads `slotStart` and `slotEnd`. The page answers "Choose a service, a home and a time slot before booking".
2. Sign-in hands over no role; Check and book turns away everybody whose role is not `ROL-001`. It works only if the foundation happens to fetch the role by itself.
3. "Choose another slot" opens `/choose_day_and_slot`; the screen's address is `/choose_a_day_and_slot`.

Also: back leads from Services home into the sign-in screen again, and a new customer lands on Services home and is never asked for the home.

**B, cut.** Less text, the same kind of break: the home is `addressId` in one file and a whole `home` record in the other. Whichever of the two the address screen writes, one of these screens does not find it. A new customer lands on Services home here too, and on a full day no next free day is offered.

**C, completed.** Every name that the global sheet had written down (`service_id`, `address_id`, `slot_start`, `photo_ids`, the addresses, the calls) is the same in all files. What the sheet had not named still differs: the function that empties the slot, `returnTo` against `return_to`, and one text key used for two different sentences.

**In one sentence: what the global sheet names, parallel builders agree on; what it does not name, each one invents differently.**

## 4. What the builders found wrong in the completed sheet

Set C was written by hand by somebody who knew the questions, and it still had these mistakes. They are corrected in the example files; the test ran on the version before.

1. "No network: show what was saved last" against "slots are never shown from memory".
2. Any other price shows a visit fee, against "price after a measuring visit".
3. When the service is missing "open that step", but that step needs the service.
4. The code screen took the language "from the session", before there is one.
5. A flag "is new" is not enough: somebody who leaves before giving consent is never asked again.
6. Another person signs in on the same phone and finds the first one's half-made booking.
7. One packet used a call that the global sheet did not list.
8. "Change" on the last page opened a step that did not know it had to come back.
9. The shape of an error, of money, of a phone number and of the language codes was not written down. The builders then invented such things differently: the error is read as `kind` in one file and as `code` in another.

The lesson for Verify: even a careful sheet contradicts itself. Comparing the global sheet with every packet is real work, and it is Verify's.

## 5. What follows

1. **Name everything that two screens share.** This is the cheapest line in the whole pack and it had the largest effect.
2. **Two halves of the "global cache".** Our sheet names facts and fields. The names in code (hooks, the error class, components) come from the engine's own foundation, which must be finished and written down before parallel work starts.
3. **Cutting is not completing.** Set B was much smaller than A and its booking path was broken too.
4. **Count seriousness, not questions.** The number of notes did not fall with better context.
5. Repeat this test after the fixes, with the same list, more jobs and three tries per case. The list, both briefs, the tested sheet, the nine builds and the gradings are in the [test kit](build-test-kit/README.md).

## 6. Limits

- One try per case; another try would give other numbers. Three jobs of one app.
- The builder, the graders and set C all come from the same family of models, and the lead wrote both set C and the list of points. The list was finished before the code, but set C had been written with the same knowledge. **C is an example of the target, not proof that our agents can produce it.**
- The files were read, not run and not type-checked. There was no foundation to run them on. With a real foundation some disagreements about names would have shown up at once.
- The wording of the pack was written by coding assistants (D-242), so a live pack may read differently.
