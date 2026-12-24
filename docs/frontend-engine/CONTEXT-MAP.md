# Context map: what agent 5 needs, item by item

**Question of the owner (2026-12-24):** for small and medium apps, what exactly must the first four agents hand to the engine that writes the Expo / React Native app? What is shared by all screens, what belongs to one screen, what is optional, what is missing today and from whom? The engine must stay free and creative.

**Scope:** agents 1 to 4 (Compass, Research, Spec, Verify). Agent 5 is not designed here. This page is a proposal, not final ([DISCUSSION-SUMMARY.md](DISCUSSION-SUMMARY.md)); the code does not do it yet. D-269 in [DECISIONS.md](../implementation/DECISIONS.md). **Which agent is responsible for which item, and how the four work together: [AGENT-DUTIES.md](AGENT-DUTIES.md).**

**Read with it:** the same screens written in this format, [examples/target-format/](examples/target-format/GLOBAL.md); the build test that compares today's text with it, [build-test-2026-12-24.md](../status/context-audit-2026-12-22/build-test-2026-12-24.md); every gap with its place in the code, [findings.md](../status/context-audit-2026-12-22/findings.md). Numbers are "small / medium": the yoga app (16 screens) and the home services app (58 screens, 3 apps) of 2026-12-23, whose wording was written by coding assistants, not by live models (D-242).

## 1. The answer in short

1. The pack says well **what the app is for** and badly **how its parts are connected**: where data comes from, what a button sends, what happens next, who may see what.
2. Give the engine four layers: **global**, **shared by a few screens**, **one screen**, **ideas**. Every line is marked MUST, DEFAULT, OPEN or IDEA. Only MUST binds.
3. A fifth thing is not ours: the engine's **own record** (names of its components, hooks and spacing), written after its foundation and first screens. Our global sheet and that record together are the "global cache" every parallel worker reads. What we owe for it is a written job for the foundation; today that job is only a title (PCK-17).
4. **Do not ship sample rows.** Ship the recipe for them (section 7).
5. **Verify cuts, after the last repair, with plain code** (first planned as a step of Spec, changed the same day, D-275). The cut halves the reading, but it does not add one missing fact.
6. **Competitor looks are welcome as ideas**, never as rules, and never as pictures inside the product (section 5).

## 2. Global sheet: read by every worker

One sheet per app (a program with three apps has three). Target: 4,000 to 10,000 tokens.

| # | What | Example (home services) | Today (small / medium) | From |
| --- | --- | --- | --- | --- |
| 1 | The app in three lines, what people worry about, what is **not** in this version | "never pay more than was shown" | good | Compass |
| 2 | Who uses it, which app is for whom | professionals have their own app | wrong for medium: every role is listed for every app | Compass, Spec |
| 3 | First screen per kind of person: signed out, new, returning, wrong role | new customer: save the home once, then Services home | wrong: after the code everybody lands on one screen (4 roles / 3 roles) | Compass, Spec |
| 4 | Order of checks when the app starts: signed in, consent, something half done, version too old, server closed for work | | missing (no word about old versions or maintenance) | Spec default |
| 5 | Always one touch away; the main paths; what back does; what leaves the history | back after booking never opens the finished form | missing: only a list of arrows. 20 of 32 / 33 of 90 exits have no button | Compass, Spec |
| 6 | Route table with what each route needs, and links from outside (notification, message, QR code) | `/booking_details/:booking_id` | partly: on 4 / 17 screens a button needs an id, and the card does not say where it comes from | Spec |
| 7 | Signing in: method per role, code length, waiting time, wrong tries, how a session ends, coming back to the same place | mobile number and SMS code, no email | wrong in both: the card asks for email and password | Compass, Spec library |
| 8 | State that several screens use: what, who writes, who reads, when it is emptied, kept on the phone or not | the half-made booking | missing. In the build test this is where parallel workers broke each other | Spec |
| 9 | Things and their fields: kind, unit, limits, required, who writes, who may see | 5 photos at most | partly: a limit on 0 of 35 / 53 of 169 fields | Compass, Research, Spec |
| 10 | Status words, their order, who moves them, by which button | "On the way" | partly: 4 of 9 / 31 of 60 moves can be reached by a button | Spec |
| 11 | How many there are: usual and most | 30 services, 200 bookings a year | missing for 6 of 6 / 17 of 17 records | Compass draft |
| 12 | The calls: what goes in, what comes back, filter, sort, paging, upload | `GET /bookings?state=open` | partly: 30 / 102 calls; a list shows names the server only sends as ids in 1 of 7 / 13 of 32 lists | Spec |
| 13 | Whose records a call returns: own, team, all | a customer sees own bookings | missing: said for 0 of 5 / 0 of 15 kinds of data; the record knows only role and action (SPC-04) | Compass, Spec |
| 14 | What goes wrong: one shape for errors, the words, the next step | "Nothing is booked yet." | partly: 12 / 13 kinds, one sentence for all of them | Spec |
| 15 | After a change, load again | paid: the booking, the receipt, My bookings | missing for 16 of 16 / 57 of 57 changes | Spec |
| 16 | Rules that hold everywhere; money with its formula | prices include GST | there: 23 / 77 rules, but in medium 14 groups of rules repeat each other. 7 of its 21 money fields have a formula; the agreed price, the professional's earning, the bill total and the GST have none, and the contract lets the app send them | Compass, Spec |
| 17 | The same behaviour everywhere: loading, empty, failed, no network, double touch, ask before deleting, asking for a permission | slots are never shown from memory | there, but copied into every card: 44 of 56 / 284 of 366 check lines are repeats | Spec, once |
| 18 | Notifications: event, who gets it, words, what it opens, when to ask | "On the way" opens the map | missing: one sentence, no list | Compass draft, Spec |
| 19 | Outside services: what for, who holds the key, how the person comes back, what is pretended for now | UPI payment | partly: the story is there; package, keys and test data are not | Research, Spec |
| 20 | Phone abilities and store rules, with the sentence that explains each | camera, live place, notifications | partly: the medium app uses photos, live place and notifications; its list has one entry, maps | Spec |
| 21 | Words: voice, glossary, money, dates and time zone, names, languages, longer text, reading direction | "8 to 10 am" | partly: 18 of 38 / 75 of 159 button texts are only the code name ("Submit credentials") | Compass, Spec |
| 22 | Quality: text size, contrast, reading aloud, speed, oldest phone | | partly | Spec library |
| 23 | Look: the owner's own brand if there is one (locked), otherwise a free starting point with a light and a dark theme | seed colour, "not the owner's" | there | Compass, Spec |
| 24 | Pictures, app icon, sounds: where each is needed, what it shows, what to avoid, what stands in for it | "a kitchen tap leaking at its base", no real faces | good in words: 8 / 29 entries, each with a substitute. Missing: the user's own photos, and where a free picture may come from | Compass (own photos), Spec |
| 25 | Parts that appear on many screens; which screens are alike; which to build first | price line; 16 forms in medium | missing: nobody owns shared parts | Spec |
| 26 | Events to measure | `booking_confirmed` | good: 19 / 124 events | Spec |
| 27 | Versions of Expo and React Native, with the date they were read | SDK 58 | good | Spec sheet |
| 28 | Not decided yet, with a safe answer until then, and who decides | the price of a measuring visit | partly: 14 / 52 questions, no receiver | all, Verify routes |
| 29 | There is no server yet: the app first runs on pretend answers behind the same calls | | missing: no word about it (PCK-17) | Spec |

## 3. Shared by a few screens

Read only by the workers of that group.

| What | Example | Today |
| --- | --- | --- |
| The path: steps, what the person feels, what goes wrong | "Book a service", six steps, 4 / 16 paths | good, one of the best parts of the pack |
| The things of this part of the app in full | professional, papers, areas: only for the supervisor's screens | there, but sent too widely |
| Its rules | the six rules about extra work | all 77 rules go to every worker |
| The family: lists look and behave alike, so do forms and details | the finished example to follow | missing |

## 4. One screen

Target: 600 to 2,400 tokens. With the global sheet one worker reads about 6,000 (small) or 11,000 (medium) tokens for one screen.

| # | What | Today (small / medium) |
| --- | --- | --- |
| 1 | The job in one sentence, and the first question the person has | job good, except 5 filler screens in medium; first question missing |
| 2 | Who opens it, and what differs per role | partly |
| 3 | From where, with what; what to do when that is missing | no button opens 4 / 14 screens; in medium also My bookings, Pay for the job, Earnings and Notifications |
| 4 | Which call loads each part; when again (coming back, pulling, every 30 seconds) | not said on 8 of 16 / 45 of 58 screens |
| 5 | The parts in order of importance (not of position), with fields and status words | good on most. The customer home of the medium app is a template about "figures" (SPC-24) |
| 6 | For lists: search, filter, sort, paging, one row, how many | none of 3 / 7 list screens has search, filter or sort |
| 7 | What the person gives: kind, limits, required, starts as, when wrong, kept if they leave | 10 / 68 inputs, a rule on 4 / 44, a length on none |
| 8 | Every button, with the chain of section 4.1 | 38 / 159 buttons |
| 9 | States of its own: first time, nothing found, all done, closed, too late, part failed | none: 108 / 418 states are library text |
| 10 | The rules that count here, by sentence | no card lists its rules; 2 of 23 / 10 of 77 rules can be found from a screen, through a field that is worked out from them |
| 11 | What changes by itself while it is open | good: 2 / 19 parts |
| 12 | What happens on back, on leaving half way, after success | partly |
| 13 | Phone abilities used here, and what happens after a "no" | partly |
| 14 | Reading aloud, and another way for every gesture and map | good on 8 / 43 screens |
| 15 | The real words: title, texts, empty state | partly: every list says "No {items} yet." |
| 16 | Done when: checks of this screen, also what must **not** happen | 12 of 56 / 82 of 366 are specific |
| 17 | What the preview must be able to show (section 7) | sample rows, all invalid |
| 18 | What is not known here | partly |
| 19 | Ideas, free to ignore | 5 / 36 |

### 4.1 One button, the whole chain

"When the button is pressed, what happens?" is twelve small answers. Today a card gives two or three of them.

1. Its words. 2. When it is there and when it works. 3. Whether to ask first. 4. What is sent, and **where each value comes from** (typed, route, half-made booking, signed-in person, server). 5. What the person sees while waiting. 6. What a second press does. 7. The words on success. 8. Where the person goes, and what back does then. 9. What is loaded again or emptied. 10. Each way to fail, its words, the next step. 11. Without network. 12. What must never be sent (a price, a code, a status).

Missing today: the source of 10 of 23 / 121 of 186 values that buttons send (in medium roughly a third could be filled by plain code, a third are optional fields no screen asks for, a third need a written answer); the reload after 16 of 16 / 57 of 57 changes; the question first on 3 of 4 / 7 of 8 actions that are hard to undo; own words for failures. How the button looks, moves and feels is not on the list: that is the engine's.

## 5. Ideas: optional, rich, never binding

The owner: "we can give thousands of options and it can choose". Agreed, with one condition: the engine chooses **once**, before the first screen, and then keeps it. That is how freedom and consistency live together.

| What | From | What we found |
| --- | --- | --- |
| Known apps of the category: how they look, how they are laid out, what people praise and hate | Research: store search and web search | Apple's store search answers in 0.3 to 1.5 seconds and costs nothing. Good for dating, food, home services, habits, languages, expenses, doctors. Weak for a yoga studio, farm produce and freight: there a web search has to find the names first |
| Colours, typefaces, the thought behind a brand | web search, best on the company's own brand page | works. For dating, five searches at once and seven pages gave colours, type and layout for three apps. Third-party colour lists disagree with each other |
| Motion, touch feedback, the special moment | our own motion list and the Expo documentation | not found by searching. It is on no page; one has to see the app run |
| Pictures of real screens | not into the pack | the store's pictures are adverts: of three opened, one showed no real screen, one half of one. Apple's terms allow them only to promote the app. The user's own pictures are fine |
| Written descriptions of real screens | [Refero](https://doc.refero.design/mcp/tools.md), a paid service | the best fit in form (text: layout, functions, fonts, colours). Business use starts at USD 2,000. Not now |
| Three or four complete directions | Spec already writes three for a medium app and ships one (DSG-02, D-229) | its own list allows 3.78 million combinations. Ship the other two as ideas |
| Advanced possibilities that fit the app | Spec's list of phone abilities and delight patterns | 26 and 20 entries in our library; 0 / 1 and 5 / 36 arrive |

Example of the result: [IDEAS-dating.md](examples/target-format/IDEAS-dating.md). Rules for the sheet: links and words, no pictures and no copied texts; "borrow the thought, not the thing"; more than one direction; always a line that says it may be ignored. It is read once by the step that chooses the look, not by every worker.

**Locked is only** what the user owns: their logo, their colours, their photos, their words. A palette is free inside two limits: the user's brand colour, if there is one, and text that can be read (contrast at least 4.5 to 1) in the light and in the dark theme.

## 6. Stop sending

| What | Why |
| --- | --- |
| Sample rows | 0 of 15 / 0 of 51 are valid against the pack's own contract |
| The same states and checks on every card | 78 per cent of all check lines; say them once |
| All rules to every worker | in medium about 60 per cent of what everybody reads |
| Hindi and Marathi to every worker | the key is enough; the copy store holds the text |
| Screens that Research added with "The user uses Add photos to get this part of the job done" | 4 in medium. They are suggestions, not screens; they also cost the app its home screen (SPC-24) |
| Research facts about other businesses | in an earlier sample of 68 facts 13 were useful and 35 noise |

## 7. Sample data: proposed, no rows, only a recipe

The owner thought sample data is not needed and may restrict. Mostly right. The rows do harm: they are wrong, and they show only a pretty day. But a screen built without any data looks finished and breaks with real names. So:

- **We give the recipe:** kinds, limits, usual and largest number, two or three realistic values for each hard field (a long Marathi name, Rs 12,499, a slot tomorrow), and the situations that must be visible: empty, usual, very many, failed, no network, each status.
- **The engine makes one pretend world from it, once,** in its foundation. All screens use the same one. Otherwise ten parallel workers invent ten customers, and the same booking has two prices.
- **It sits behind the real calls.** When the engine builds, there is no server: the backend is made after the user has approved the preview. If every screen asks through the same calls and the pretend world answers, agent 6 later replaces only the inside.

## 8. Who cuts, and how

Plain code cuts, as the last step of Verify, when nothing will be repaired any more (D-275; before, this page gave the step to Spec). Code loses nothing, and it proves it by counting: every fact of the whole is in the parts, no fact twice, no word changed. A model never cuts, and Verify writes no content, so it does not check its own work.

Measured on the same facts:

| | Small | Medium |
| --- | --- | --- |
| Today's build tasks, the same screens in the old and the new form, middle | 14,845 -> 8,532 | 23,007 -> 11,725 |
| the largest one | 20,856 -> 8,610 | 28,727 -> 15,668 |
| all of them together | 63,532 -> 33,666 | 740,312 -> 395,399 |
| Global sheet, per app | 5,654 | 10,494, 9,812, 8,800 |
| Screen packet (middle / largest) | 620 / 1,905 | 1,122 / 2,353 |
| If every worker builds one single screen, all together | 101,514 | 820,835 |
| Holes that the cut makes visible ("not stated") | 29 on 14 screens | 207 on 56 screens |

Tokens are characters divided by 3. The 4,000 that Spec reserves for the engine's own instructions are left out on both sides. With them the largest new task has 19,668, so nothing would pass the 28,000 limit any more, and the medium app would no longer need a raised limit.

**One screen per worker, or a batch?** A batch of screens that belong together. In the new form one worker can read a whole path (the global sheet and every screen of it):

| | Small | Medium |
| --- | --- | --- |
| A whole path, middle / largest | 8,532 / 8,610 (3 screens) | 14,914 / 19,965 (7 screens, "Book a service") |
| One task today: middle of all / of those with one single screen | 14,845 / there are none | 23,007 / 21,817 |
| Screens that are on a path | 8 of 16 | 46 of 58 |

Two reasons for batches. In the build test the booking broke between screens of one path that were written by different hands. And one worker per single screen reads more in total than today, because everybody reads the global sheet again. So: the steps of one path in one hand, the other screens by family (all lists, all forms). The pack names the groups; how many workers run at once is the engine's choice.

## 9. Agent 4, Verify: small, for every size, before Gate 2

Its one job stays: is what we hand over correct, complete and in agreement? It already has the right idea, one reader per task card and one critic for the whole, and where real answers were given in the big example (134 screens) they were good: five readers asked 23 questions that stop the work, and the critic found 11 blocking problems, for example that a customer can ask for a quote but nobody in the company can answer it.

What is wrong with it today:
- **It never sees a small or a medium app.** It runs for the deepest profile only. Whether medium should be added was left open for the owner (OI-45 in [architecture-v3](../architecture-v3/00-index-and-decisions.md)); on 2026-12-24 the owner asked for it.
- **Nobody repairs what it finds.** 162 repairs were proposed in the big example and none was carried out: code can do one form only ("set this field back to that value"); a re-write is skipped (VER-04).
- **Gate 2 shows a number, not the problem:** "37 problems the independent check found are still open". None of the 11 sentences and none of the 23 questions appears (VER-03).

Proposed:

**First plain code, free, on every app.** Each line answers yes or no:
- every part has a call that loads it, every value a source, every route its id, every screen a way in;
- the job, the parts, the inputs and the call of a screen talk about the same thing (this alone would have caught the sign-in card and the customer home);
- the first screen per role is the same in the role, the sign-in button and the menu;
- each role is only in its own app; "only your own" in a sentence is also in the call;
- every status can be reached by a button or by the system, by the right person;
- every money field has a formula or an open question;
- no value that only the server may set is accepted from the app;
- every rule is on at least one screen; no rule twice;
- names and status words are the same in the global sheet and in every packet; nothing got lost in the cut;
- no code name as a button text, no filler sentence, no template on a main screen;
- every open question has a safe answer and somebody who decides.

**Then a cold reader:** a model that sees only the global sheet and one packet, and says what it would have to make up. Medium and big: every screen. Small: sign-in, the first screen, the main path and every screen with money, so a small app does not wait long. Reading every screen would be about 100,000 / 820,000 tokens; at the cheapest price in our own list roughly 1 cent / 10 cents. (Calculated from `pricing.yaml`, not measured.)

**Then a walk** along each main path, across screens: does what one screen hands over arrive at the next?

**It sends each finding to an owner:** Spec writes that one part again (two rounds at most) and Verify looks again, or the user decides at Gate 2, where the sentence itself is shown. Verify never rewrites anything itself.

## 10. What each agent adds, improves, removes

| | Add | Improve | Remove |
| --- | --- | --- | --- |
| **1 Compass** | first screen and always-near things per role; what a main screen shows, as a list; rules and money as records; one batch about the look (logo, photos, one or two loved apps, feeling); one card "we assumed this" for limits, numbers, notifications | sign-in per role; read pictures; hand every open question on | the silent default tone; more single questions (do not add any) |
| **2 Research** | the ideas sheet per category; how others solve this path and what goes wrong there; package, keys and test data of a chosen service | "is this about this kind of app?" for every fact | added filler screens; facts our own sheets already hold |
| **3 Spec** | the wiring (load, source, reload, ask first, words); the state table; the menu; own, team or all; families, shared parts, order; the recipe; a written job for the foundation (session, shared state, calls with a pretend server behind them, shared parts, and a record of the names) | sign-in and the ten other ready-made screens; filters by meaning instead of by alphabet; names inside lists; a failed screen falls back alone, not with its batch | sample rows; repeats; rules for everybody; templates on main screens |
| **4 Verify** | the plain checks and the walk of section 9; the cut into four layers, and its proof; an address for every sentence of the user | runs for every size, not only the deepest; what it finds is repaired by Spec or decided by the user; Gate 2 shows the sentences, not a number | nothing; it never writes content |

No new agent is needed. The cut is the last step of Verify; the ideas sheet is a step of Research.

## 11. Small and medium

| | Small (about 20 screens) | Medium (about 60) |
| --- | --- | --- |
| Global sheet | one | one per app, plus what the apps share (sign-in is built once, today three times) |
| Shared by a few | hardly needed | needed: 13 kinds of screens, 16 paths |
| Order of building | foundation, then the main path, then the rest in one or two groups | the same per app, then parallel groups that never share a file |
| Ideas | one sheet | one sheet, one brand, a variant per app |
| Biggest danger | screens that are only a frame | parts that do not fit together |

## 12. What always stays free

Layout, order on the page, navigation style, components, colours and type (unless the user owns a brand), pictures, motion, effects, touch feedback, sound, the special moment of each screen, extra helpful touches that change no fact. The engine may also refuse a DEFAULT with a reason. It may not invent who sees what, an amount, or a status.

## 13. Kept open for later

- Versions are read again on the day of building (SDK 59 is close).
- Agent 6 (backend) reads the same calls, so sections 2.9 to 2.15 serve both.
- After the user has seen the preview, changes come back. Every fact keeps its id, so a change names the screens it touches.
- The web, tablets and a second phase: nothing in the format prevents them; nothing is written for them yet.

## 14. Order of work, and the proof

| Step | What | Proof |
| --- | --- | --- |
| 1 | Ready-made screens: sign-in per method, code, profile, settings, notifications, with their calls | the sign-in card of both packs asks for a phone number, and every button calls something |
| 2 | A failed screen falls back alone; a main screen may never be a template | the customer home lists the next visit, the groups and the search |
| 3 | Calls: own or all, server-only values, filters by meaning, names inside lists | the four bad fields of `POST /bookings` are refused |
| 4 | Wiring and shared state | "not stated" falls from 29 / 207 to the real open questions |
| 5 | Menu, first screen per role, start order | one table, and Verify finds no difference |
| 6 | Rules on their screens; own words for states, failures and buttons | no rule without a screen, no code name as text |
| 7 | The cut, the recipe, the foundation's job, the ideas sheet | sizes of section 8 |
| 8 | Verify for every size, and its findings go back to Spec or to the user | planted mistakes are found, and come back repaired or as a question |
| 9 | The build test again, by the same key ([test kit](../status/context-audit-2026-12-22/build-test-kit/README.md)) | fewer guesses, no broken hand-over |

Steps 1 to 3 and 7 are plain code and data. Steps 4 to 6 also need the model calls of Spec to write the links, so they need credits to prove live.

## 15. What this page rests on, and what it does not

- Counted by scripts on two example packs. Real structure, wording by assistants, no live models.
- A build test with three jobs and one try each ([report](../status/context-audit-2026-12-22/build-test-2026-12-24.md)): of 24 points, 4 to 5 were right because today's text said so, 7 to 8 with the same facts cut, 15 to 16 with the completed sheet. It shows where things break, not a percentage to rely on.
- The target format was written by hand for four jobs. That it can be produced by code and models for a whole app is not proven.
- Nobody has built and run a whole app from a pack yet.

## 16. What the owner asked for, and where this page answers it

The owner's wishes of 2026-12-24, so that nobody has to ask again. The owner left what to add, improve and remove to us ("you are the sole authority").

| The owner said | Proposed here |
| --- | --- |
| Only the first four agents for now, small (about 20 screens) and medium (about 60). Agent 5 (Expo / React Native) comes later, then agent 6, the backend, after the user has approved the preview | scope of this page; section 13 |
| Think like the front-end developer: routes, API, logic, state, behaviour, "when the button clicks, what should be happening" | sections 2 to 4 |
| One part global, one part per screen, and optional context | four layers, section 1 |
| A first screen, then parallel workers, "per screen or in a batch", that check a "global cache" | foundation first, then batches by path; our global sheet plus the engine's own record: sections 1 and 8 |
| Sample data is probably not needed and may restrict | no rows, only a recipe: section 7 |
| Do not bind the engine; the design should be advanced and still consistent | only MUST binds; one direction chosen once and then kept: sections 5 and 12 |
| Looks of competitors by web search, for any category; "we can give thousands of options", "we are not deciding" | an optional ideas sheet per category: section 5 |
| Agent 4 is small and mainly checks that everything matches; it or an earlier agent may divide the content | Verify checks, sends back and then divides: sections 8 and 9 |
| Tell it in simple words, with statistics, and test what we give | the counts here and the build test |

**State on 2026-12-24:** understood, measured and written down. Nothing of section 14 is built. The first step has been offered to the owner and is not started.
