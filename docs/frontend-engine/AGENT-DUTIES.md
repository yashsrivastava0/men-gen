# Who does what: the four agents before the front-end engine

**Question of the owner (2026-12-24):** divide the work between the four agents, in depth, so that agent 5 (Expo / React Native, built later) gets the right input: one shared part and one part per screen. They work one after the other, so each one depends on the one before. Do not overload them. Real payments and real orders come later.

**Status:** a proposal under discussion, not final and not built ([DISCUSSION-SUMMARY.md](DISCUSSION-SUMMARY.md), D-278). Proposals D-273 to D-277 in [DECISIONS.md](../implementation/DECISIONS.md). What agent 5 needs, item by item, is in [CONTEXT-MAP.md](CONTEXT-MAP.md); how the files look today is in [AGENT-HANDOFFS.md](AGENT-HANDOFFS.md); the tests behind the numbers are in [duties-test-2026-12-24.md](../status/context-audit-2026-12-22/duties-test-2026-12-24.md). Numbers with a slash are "small / medium": the yoga app (16 screens) and the home services app (58 screens, 3 apps).

## 1. In short

| | Agent | In one sentence | Talks to the user | Uses the web |
| --- | --- | --- | --- | --- |
| 1 | **Compass, the interviewer** | finds out what the user wants, asks only what nobody else can know, and is the only voice the user ever hears | yes, always | no |
| 2 | **Research, the scout** | brings what the world knows: how such apps work, how a service works, what the law asks | no | yes, only this one |
| 3 | **Spec, the writer** | puts 1 and 2 together into one complete description and decides everything that is not the user's business | no | no |
| 4 | **Verify, the checker and packer** | proves that nothing is missing, lost or in conflict, then divides it into the shared part and the screen parts | no; it prepares what the user sees at the second yes | no |

The order stays: 1, first yes of the user, 2, 3, 4, second yes of the user, then agent 5.

**What the tests said**

1. The shared part depends on agent 1 (22 of its 36 lines), the screens on agent 3 (10 of 19 lines, and everything that connects them).
2. Few questions are enough for what only the user knows: 1 to 3 for a small app, 3 to 4 for a medium one. Some more pay off, because one assumption in five would build something wrong.
3. Today one question in three repeats an earlier one.
4. What the user says gets lost **after** agent 1: of the sentences that a screen needs, 12 of 27 / 30 of 44 are complete on it.
5. The finished screens call 66 points open. 2 of them are really for the user, and 17 to 25 the user had already answered.

## 2. The list they all share

"Which data is required?" has one answer: a list of **47 things** that somebody has to know before an app can be written (section 13). It is the same list for every kind of app; what stands in it is different for every app. It is a data file, not a set of questions.

The list travels with the project through all four agents. Each line has six fields:

| Field | Example |
| --- | --- |
| what | rules of the business |
| value | a booking can be cancelled up to 4 hours before |
| who said it | the user, in these words: "..." |
| how sure | said, accepted, found, usual, open |
| who is responsible | Compass |
| where it ended up | Class details, My bookings, the call "cancel a booking" |

One agent is responsible for each line: **Compass 24, Research 3, Spec 18, Verify 2.** Others may help. "Responsible" means: when this agent hands over, the line is filled or honestly marked as open.

This one list does four jobs. Questions come from its empty lines. No agent asks what is already in it. The last agent can see whether something the user said has got lost. And a later change finds every place it touches.

**Where the lines end up**

| Part of the result | Lines | Responsible | Today |
| --- | --- | --- | --- |
| **Shared part,** one per app | 36 | Compass 22, Spec 11, Research 2, Verify 1 | 14 good, 11 partly, 3 wrong, 8 missing |
| **One screen** | 19 | Spec 10, Compass 6, Research 2, Verify 1 | 3 good, 8 partly, 1 wrong, 7 missing |
| The paths, for a few screens together | 1 | Compass | good |
| Ideas | 2 | Compass, Research | both missing |
| Order of building | 1 | Verify | missing |

A line can end up in two places: a rule stands once in the shared part, and the screen that needs it shows the one sentence that counts there. So **the shared part stands or falls with agent 1, and the screens with agent 3.**

Today there are two half lists that do not know each other: Compass has 44 fields of its own (`slots.yaml`), and [doc 12](../architecture-v3/12-four-agent-pipeline.md) has 14 builder needs that no code checks for the whole app. Of the 24 lines Compass is responsible for, 7 have no field, or half a field, in its list: rules of the business, what happens when something goes wrong between people, who may see what, the first screen, notifications, how many there are, and the user's own pictures.

## 3. Agent 1: Compass, the interviewer

**Takes in:** the first message, answers, files, links, pictures. Later also every wish for a change.

**What it does, step by step**

1. **Listens.** The user may start, or be asked. Both work.
2. **Says back** in three lines what it understood: what kind of app, who uses it, what they want.
3. **Compares with the list.** Every line gets one mark: said, follows from what was said, usual answer, has to be looked up, can wait, only the user knows.
4. **Asks the last group, and the few guesses that are half sure and expensive when wrong** (section 7): in the user's own words, with three to five ready answers, "own words", "you decide" for one question and "decide the rest for me" for all.
5. **Keeps the user with it.** It answers the user's own questions in between and goes on where it was. After every batch it says in one line what has become clear, and how much is left ("two more").
6. **Thinks along.** Two answers that do not fit are shown as one either-or question, with a recommendation and the reason. They are never stored side by side.
7. **Assumes the rest, visibly.** One card "We assumed this", in sentences a person can judge ("Members get a message when a place becomes free"), each with "change". No code words.
8. **Collects the look:** feeling, logo, colours, own pictures, one or two apps the user likes and what about them.
9. **Draws the outline:** kinds of people, first screen of each, main jobs step by step, the screens with one sentence each, what comes later.

**Hands over:** the Brief. Every fact has an id, the user's own words and how sure it is; the outline; the pictures with what each one shows; the short list "please look this up".

**Does not:** talk about technology, write calls or field types, choose a look, search the web, ask anything twice.

**Today:** the strongest of the four. It plans its questions from the idea, has "You decide" and "Decide the rest for me", reads documents, and its outline carries the app: 11 of 16 / 46 of 58 final screens come from it. Weak: one question in three repeats an earlier one (section 7), pictures are accepted but not read, the feeling is assumed in silence, and 7 of its 24 lines are missing from its list or only half there.

## 4. Agent 2: Research, the scout

**Takes in:** the approved Brief and the list "please look this up".

**What it does: four jobs, no more**

1. **How known apps of this kind do it:** the main jobs, what people praise, what they complain about, and the usual figures (how late one can cancel, how far ahead one can book).
2. **Ideas for the look:** three known apps in words: colours, type, layout, special moments. Links, no pictures ([example](examples/target-format/IDEAS-dating.md)).
3. **How a chosen outside service works inside an app:** package, keys, test data, the way back into the app.
4. **What the country asks:** age, health data, identity papers, money and date formats.

Every finding says which line of the list it fills, where it was read, on which day, and whether it is really about this kind of app.

**Hands over:** findings sorted by the lines of the list, the ideas sheet, and an honest "not found".

**Does not:** decide, add screens or features, contradict the user, hand over general facts nobody asked for.

**Never blocks.** When it finds nothing or takes too long, the usual answer is taken and marked.

**Why second.** It needs the country, the kind of app and the services the user wants; those come from agent 1. And agent 3 needs its answers before it writes. In the test none of the 30 questions waited for an answer from the web, so searching before the interview would gain nothing, and it would cost money for everybody who only tries the service. Third place would be worse: the writer would have to write twice.

**Today:** the most expensive step (USD 0.27 to 1.03 a run; the three live interviews cost 0.03, 0.11 and 0.49) and the least used: of 68 sampled facts 13 were useful, 20 weak and 35 noise; the look was never searched; and it added four screens nobody had asked for to the medium app.

## 5. Agent 3: Spec, the writer

**Takes in:** the Brief and the findings, both complete.

**What it does, step by step**

1. **Combines.** The stronger source wins: the user's words, then what the user accepted, then what was found, then the usual answer. A conflict is noted, never settled in silence.
2. **Writes the shared part once:** who may see what, first screens, menu, sign-in, the things and their fields, status words, calls, rules and money, notifications, the look.
3. **Writes every screen:** its job, what loads it, its parts, what is typed, every button with everything that follows, its own empty and failed states, its words, when it is done.
4. **Connects.** Every value has a source, every screen a way in and out, every rule a screen. This is the step that is missing today.
5. **Goes deeper than the user did:** too late, sold out, taken by somebody else, no network, extra touches (as ideas).
6. **Gives three looks,** each complete, one recommended. The user picks one at the second yes, or says "you choose".

**Hands over:** one complete description, every fact written once, with an id and with the user's sentence it comes from; and the points it could not decide, each with a safe answer.

**Does not:** ask again what the user has said, invent a price or a right, leave a template on a main screen, tell the engine how to arrange a screen.

**Today:** writes well what the app is for and badly how its parts hang together (the counts are in [CONTEXT-MAP.md](CONTEXT-MAP.md)). And it asks again what the user has decided, because the step that writes the screens never sees it: it gets the names, the things and at most three *undecided* rules. The decided ones, 18 of 23 / 62 of 77, are left out (SPC-30).

## 6. Agent 4: Verify, the checker and packer

**Takes in:** Spec's description **and the Brief**. It compares the end with the beginning, not only with the step before.

**What it does, step by step**

1. **Checks with plain code**, yes or no: does every value have a source, every screen a way in, every rule a screen, every sum a formula? The full list is in [CONTEXT-MAP.md](CONTEXT-MAP.md), section 9.
2. **Follows every sentence of the user.** Each one has an address (a screen or the shared part) or is marked as background. A sentence without an address is lost.
3. **Sorts the open points.** Already answered by the user: closed. A missing link: back to Spec. A usual answer exists: taken and marked. Only what is left is for the user.
4. **Reads cold.** A model that sees only what a builder will see says what it would have to make up.
5. **Walks each main path** from screen to screen.
6. **Sends back what is thin or wrong**, with the exact gap ("My bookings: no words for an empty list"). Spec writes that part again. Two rounds at most.
7. **Divides**, by plain code: one shared part per app, one sheet per screen, the ideas, and the order of building. Then it counts: every fact of the whole is in the parts, no fact twice, no word changed.
8. **Prepares the second yes:** the plan in plain words, the three looks, and at most five open points with a prefilled answer.

**Hands over:** the pack for agent 5.

**Does not write or improve anything itself.** The owner asked whether agent 4 should also make things better and deeper. It does, by sending work back with the exact gap. If it wrote the better text itself, nobody would check that text.

**Dividing moved here** (it was Spec's step in D-269). The owner's division is better for one reason: the division has to happen after the last repair, and Verify is the step that knows when that is. It stays plain code, so the checker does not judge its own writing.

**Today:** it runs only for the largest apps, never for small and medium; of 162 repairs it proposed, none was carried out; and the user sees a number instead of the problems.

## 7. Questions

> **New limit from the owner, 2026-12-24 evening (D-282):** at most 8 questions, normally 6 or 7, plus 3 or 4 about the look. It replaces the maximums in this section; the test results below stay valid. See [AGENT-1-DESIGN.md](AGENT-1-DESIGN.md).

**The number is a result, not a setting.** Six ideas with one message each, two readers per idea who did not know the owner's limits:

| Of the 47 lines | Small | Medium |
| --- | --- | --- |
| the first message says | 2.7 | 2.3 |
| follow from it | 23.7 | 19.0 |
| have a usual answer | 12.2 | 13.7 |
| must be looked up | 3.3 | 3.8 |
| can wait for the real server | 1.7 | 2.8 |
| **only the user can fill** | **3.5** | **5.3** |
| questions that are enough for these | 1 to 3 | 3 to 4 |

**But an assumption is not always right.** 134 assumptions were compared with the real answers: 70 were right, 39 needed one small correction, 25 would have built something wrong. How sure the agent was shows where a question pays:

| The agent is | It | Because |
| --- | --- | --- |
| very sure (80 of 100 and more) | assumes, and shows it on the card | 24 of 25 were right |
| half sure, and a mistake would touch a screen, a step or a right | **asks** | 22 of the 25 expensive mistakes were here |
| unsure, but it is only a figure | assumes, and puts the figure first on the card | nearly always wrong, but changed in one place |

**So this many:**

| | Only the user knows | Half sure and expensive | Look, logo, photos, an app they like | Together | Never more than |
| --- | --- | --- | --- | --- | --- |
| Small | 1 to 3 | 2 or 3 | 1 | 4 to 6 | 7 |
| Medium | 3 or 4 | 3 to 6 | 2 | 8 to 12 | 13 |
| Big, later | | | | 30 to 40, part by part | 40 |

This is what the owner had in mind ("a few", "10, 12, or max 13"). They come in batches of 3 to 5, not one by one.

**Four topics come first:** where it is used and in which languages; how it really runs with this user ("is an appointment fixed at once, or does the front desk confirm it?"); who pays whom, and how much; what already exists (name, logo, photos, price list).

**What goes wrong today.** In the three live interviews 16 of 51 questions repeated an earlier one, and 14 of these asked about a line that had been asked about before. One rule stops them: a line that was answered is closed, unless the new question names what is still missing (CMP-15).

**Rules for every question**

1. It comes from a line of the list: one that only the user can fill, or one where the agent is half sure and a mistake would be expensive. No line, no question. Nothing is hard-coded.
2. It uses the user's own words and fits this idea.
3. It can be answered with one touch, one sentence or one file.
4. It is never asked again: not in other words, not by a later agent.
5. The one whose wrong guess would hurt most comes first. Whoever stops early has answered the important ones.
6. Everything else is assumed and stands on the card "We assumed this", the figures first.

## 8. What must not get lost between the agents

Every sentence of the user was followed to the screens that need it:

| | Small | Medium |
| --- | --- | --- |
| a screen needs it | 27 | 44 |
| **it is complete on that screen** | **12** | **30** |
| it stands only in the shared part, and the screen does not point to it | 7 | 3 |
| an important part is missing | 3 | 7 |
| the screen says otherwise, or asks for it again | 4 | 4 |
| it is found nowhere | 1 | 0 |

**Where they get lost can be seen.** The rules of the two users contain 22 figures (hours, prices, shares, limits):

| Where Compass wrote the figure down | Figures | Of these on a screen |
| --- | --- | --- |
| in its sentence about a screen | 11 | 11 |
| in the steps of a main job | 7 | 3 |
| only in the list of rules | 4 | 0 |

So two repairs, one on each side: Compass writes into each screen of its outline which rules count there, and Spec gives the decided rules to the step that writes the screen.

**One sentence through all four, today and as it should be.** "A member can cancel up to 4 hours before the class and the credit goes back to their pack."

| Agent | Today | As it should be |
| --- | --- | --- |
| 1 | writes it down as a rule with an id | the same, and names the two screens where it counts: Class details, My bookings |
| 2 | finds that other studios charge for late cancelling | the same, marked as "usual", not as a rule for this studio |
| 3 | puts it into the shared rules. Both screens with the cancel button ask: "how long before class start does a cancellation still return the credit?" | rule once in the shared part; on both screens the sentence at the button ("free until 4 hours before, later the class is lost"), a question first when it is late, and the call says whether the credit came back |
| 4 | does not run for a small app | the sentence has four addresses: the rule, two screens, one call. Done |

**Rules for every hand-over**

1. The next agent starts when every line of the agent before is filled or marked as open.
2. Nobody overwrites a stronger source with a weaker one.
3. Agents 3 and 4 read the user's own words, not only the text of the step before.
4. A gap goes down one ladder: follows from what was said, found by Research, usual answer, and only then the user, at the second yes.
5. If one agent fails, the next one goes on with marked usual answers. The user is told.
6. When two texts disagree, it is written down which one wins: the user's sentence, then the shared part, then the screen. Today the pack does not say (PCK-18).
7. After each yes the file is frozen. A later change makes a new version.

## 9. The user's own pictures

**Later, not now** (the owner, 2026-12-24). Until then stand-in pictures are used, and agent 1 notes where pictures are needed.

Example: a shop for candles, 24 photos.

| Agent | Duty |
| --- | --- |
| 1 | takes the photos, says what each one shows and matches it to a product by file name or list; asks one question about the ones it could not match |
| 2 | nothing |
| 3 | gives the product a picture field, names every place that shows it (card, product page, basket), and says what stands there when a picture is missing |
| 4 | checks: every photo is used or knowingly left out; every picture place has a source |
| 5 | places, crops and rounds them as it likes |

Today Compass answers a picture with "I can't read images yet", because the gateway has no picture input. The first step needs no model: keep the file, take the file name, ask what it belongs to.

## 10. When the user wants a change afterwards

The door is **agent 1**, because it is the only voice. It does three things first: say back what the user wants, check it against what was decided ("you said 4 hours before; shall it be 2 now?"), and say what will change. Then only the agents that are needed work.

| Size of the change | Example | 1 | 2 | 3 | 4 | New yes? |
| --- | --- | --- | --- | --- | --- | --- |
| **Small:** a word, a colour, a picture, a number | "cancel up to 2 hours before, not 4" | says back | no | changes one line; code finds every place | checks these places | no, but an undo |
| **Middle:** inside screens that exist | "members can give stars after the class" | one or two questions | no | a new field, a call, a part on two screens | checks these and their neighbours | one touch: "two screens change" |
| **Large:** a new part, a new kind of person, money | "sell yoga mats too" | a small interview | only here | writes the new part | full check of the new part | yes |

Agent 5 then builds only the screens that changed. The rules for this are already written in [doc 05](../architecture-v3/05-change-management-and-edge-cases.md); nothing of it is built for the time after the second yes.

**It works only if every fact knows its places.** Today 2 of 23 / 10 of 77 rules can be followed by their id to a screen. In the medium app the 4-hour limit for cancelling is written as plain text in five files; the rule that holds it is linked to no screen.

## 11. Small, medium, big

| | Small (about 20 screens) | Medium (about 60) | Big (later) |
| --- | --- | --- | --- |
| Questions | 4 to 6, never more than 7 | 8 to 12, never more than 13 | 30 to 40, asked part by part (customers, drivers, office) |
| Research | jobs 1 and 2, job 3 only if a service is used | all four | all four, per part |
| Spec | one shared part | one per app, and what the apps share | written part by part |
| Verify | plain checks, walk, cold reader for the main screens | cold reader for every screen | one reader team per part |
| Whole description | 17 pages, about 20 to 25 with the missing facts | 92 pages, about 105 to 120 | |
| What one worker of agent 5 reads | 6 to 9 pages | 11 to 20 pages | the same as medium |

A page is 3,000 characters. Today the same apps take 86 and 349 pages, because everything is repeated. The number of pages is a result, never a target: a page that repeats something costs and helps nobody. The range "with the missing facts" is an estimate, the other numbers are counted.

## 12. Left out for now

Real payments, real orders, real messages, live maps, store release, the backend, and big apps. The app runs on **pretend answers behind the same calls** the real server will have. A user can touch everything and pay with a pretend card. Later agent 6 replaces only what is behind the calls. In the test 1.7 / 2.8 of the 47 lines per app could wait for that day without harm: the list of products or members to bring in, the account at an outside service, exact fees.

## 13. The 47 lines, each with one responsible agent

| # | What must be known | Responsible | Helped by | Goes to | Today (small / medium) |
| --- | --- | --- | --- | --- | --- |
| N01 | What the app does and for whom | **1 Compass** |  | global | good |
| N02 | What is left out on purpose | **1 Compass** |  | global | good in these two; in general not kept (CMP-18, [AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md), section 5) |
| N03 | Kinds of people, what each wants | **1 Compass** |  | global | partly: medium: every kind of person is listed for every app |
| N04 | One app, or one per kind of person | **1 Compass** |  | global | good |
| N05 | Country, city, money, time zone | **1 Compass** |  | global | good |
| N06 | Languages | **1 Compass** |  | global | good |
| N07 | Name | **1 Compass** |  | global | good |
| N08 | How money moves | **1 Compass** |  | global | good |
| N09 | Every amount, and how a sum is worked out | **3 Spec** | 1 | global, screen | partly: a formula for 0 of 2 / 7 of 21 money fields |
| N10 | Rules of the business | **1 Compass** | 2 | global, screen | partly: in the shared file, not on the screens that need them |
| N11 | When something goes wrong between people | **1 Compass** | 2 | global, screen | partly |
| N12 | Law and safety | **2 Research** | 1 | global, screen | partly |
| N13 | How each kind of person signs in | **1 Compass** |  | global, screen | wrong: phone code was said, the card asks for email and password |
| N14 | Who may see and change what | **1 Compass** |  | global, screen | missing: own or all: 0 of 5 / 0 of 15 kinds of data |
| N15 | First screen per kind of person, always one touch away | **1 Compass** |  | global | wrong: three places name three different first screens |
| N16 | Main jobs, step by step | **1 Compass** | 2 | a few screens | good |
| N17 | List of screens | **3 Spec** | 1 | global | good: 11 of 16 / 46 of 58 come from agent 1's outline |
| N18 | What each main screen shows, most important first | **3 Spec** | 1, 2 | screen | partly: the customer home of the medium app is a template |
| N19 | What a person types or chooses, with limits | **3 Spec** | 2 | screen | missing: a rule on 4 of 10 / 44 of 68 inputs, a length on none |
| N20 | Search, filter, sort | **3 Spec** | 2 | screen | missing: none on 3 of 3 / 7 of 7 list screens |
| N21 | Status words, and who moves them | **3 Spec** | 1 | global | partly: 4 of 9 / 31 of 60 moves can be reached by a button |
| N22 | Notifications: which, to whom, when | **1 Compass** |  | global | missing |
| N23 | Each button: what is sent, what follows, what is loaded again | **3 Spec** |  | screen | missing: no source for 10 of 23 / 121 of 186 values |
| N24 | Words for empty, failed, closed, too late | **3 Spec** |  | screen | missing: 108 / 418 states are library text |
| N25 | What must work without internet | **1 Compass** |  | global, screen | good |
| N26 | The things the app keeps, with their fields | **3 Spec** | 1, 2 | global | good |
| N27 | Limits and sizes of the fields | **3 Spec** | 2 | global | missing: 0 of 35 / 53 of 169 fields |
| N28 | How many there are, usually and at most | **1 Compass** | 2 | global | missing |
| N29 | The calls: in, out, errors | **3 Spec** |  | global | partly |
| N30 | Data the user already has (price list, products) | **1 Compass** |  | global | partly: files are read, a list of products has no place |
| N31 | Which outside services, and for what | **1 Compass** | 2 | global | good |
| N32 | How such a service works inside an app | **2 Research** |  | global, screen | missing |
| N33 | What is real now and what is pretended | **3 Spec** |  | global | missing: no word about it |
| N34 | The feeling, in two or three words | **1 Compass** |  | global | wrong: assumed in silence, the same words for every app |
| N35 | Own logo, colours, typeface | **1 Compass** |  | global | missing: pictures are taken but not read |
| N36 | Own pictures, and what each belongs to | **1 Compass** | 3 | global, screen | missing |
| N37 | Apps the user likes, and what about them | **1 Compass** | 2 | ideas | missing: asked in none of the three live interviews |
| N38 | The direction of the look | **3 Spec** | 2 | global | partly: three are written for a medium app, one is kept |
| N39 | How known apps of this kind look and work | **2 Research** |  | ideas | missing: the topic never ran |
| N40 | Stand-in pictures and icons | **3 Spec** |  | global, screen | good |
| N41 | Voice, and the words this business uses | **1 Compass** |  | global | partly |
| N42 | Texts of titles, buttons, messages | **3 Spec** |  | screen | partly: 18 of 38 / 75 of 159 button texts are code names |
| N43 | Readable for everybody | **3 Spec** |  | global, screen | good |
| N44 | Versions of the tools | **3 Spec** |  | global | good |
| N45 | Order of building, which screens belong together | **4 Verify** | 3 | plan | missing |
| N46 | How one sees that a screen is done | **3 Spec** | 4 | screen | partly: 12 of 56 / 82 of 366 lines are about this screen |
| N47 | What nobody has decided, with a safe answer | **4 Verify** | 1, 2, 3 | global, screen | partly: 14 / 52, many of them already answered |

**N48, added later the same day after the owner asked for it: the features** (what a person can do in the app, and which of it comes first). Responsible: **1 Compass**, helped by 2; goes to the shared part and the screens; section 16. The counts and tests on this page are of the first 47 lines.

"Good" to "missing" describes today's two example packs, not one agent's fault: a line can be right in the Brief and wrong on the screen (sign-in is).

## 14. What was asked, and what is proposed

| The owner said | Proposed |
| --- | --- |
| Divide the work between the four agents; one depends on the other | one list, one responsible agent per line, rules for every hand-over: sections 2 and 8 |
| The position of each agent can change | checked, it stays: section 4 |
| A few questions for a small app, 10 to 13 for a medium one, 30 to 40 for a big one later | kept as the most, not as a goal: section 7 |
| Questions are not hard-coded; they fill the field that is missing | yes: they come from the lines of the list that are empty or half sure |
| "Answer this for me", "answer all for me", "we can also assume" | the buttons exist; new is one card that shows what was assumed |
| Agent 2 researches on its own what is missing from outside, for example references | yes, four jobs, and never a decision |
| Agent 3 enriches and combines everything into one detailed description | yes, and it must connect the parts, which is what is missing today |
| Agent 4 makes it more correct and deeper, gives design options, divides into shared and per screen | it checks, sends back and divides; the three looks come from Spec; it writes nothing itself: section 6 |
| 20 to 40 pages for a small app, 60 to 100 for a bigger one | fits what was counted: section 11 |
| No real payments and orders now | pretend answers behind the same calls: section 12 |
| The user's own product pictures go into the cards | section 9 |
| Somebody must handle changes after the result, and check whether the wish is right | the door is agent 1, the work is agent 3, the check is agent 4; agent 2 only for a new part: section 10 |
| Do not overload it | no new agent, no repeated question, one list instead of two |

## 15. Order of work

| Step | What | Agent | Proof |
| --- | --- | --- | --- |
| 1 | The decided rules and the user's sentences reach the step that writes a screen; an open point that a rule answers is refused (SPC-30) | 3 | the two yoga screens state the 4 hours; section 8 counted again |
| 2 | An answered line is closed (CMP-15); every screen of the outline names the rules that count there | 1 | the three interviews replayed: at most 2 of the 16 repeats are left |
| 3 | The list as one data file for all four agents; the seven missing lines; the card "We assumed this" | all | every line has a value or an honest "open" at every hand-over |
| 4 | An address for every sentence, the plain checks and the walk, for every size; then the division | 4 | it finds by itself what the readers of these tests found |
| 5 | Ready-made screens, connections, menu: steps 1 to 6 of [CONTEXT-MAP.md](CONTEXT-MAP.md), section 14 | 3 | as written there |
| 6 | The four jobs and the ideas sheet | 2 | |
| 7 | The user's own pictures | 1, 3, 4 | |
| 8 | The build test again | | fewer guesses than on 2026-12-24 |
| later | Changes after the second yes | 1, 3, 4 | together with agent 5 |

Steps 1 and 2 are small. They can be built and tested without API credits; whether a live model then writes the sentence well needs a live run. Nothing is started; it waits for the owner's go.

Section 16 (features and size) belongs to steps 2 and 3.

**What this page rests on:** two example packs whose wording came from coding assistants, three live interviews and six invented ideas. The owners were played, so real people will surprise us more often: the share of right assumptions is an upper limit. Nobody has built a whole app from a pack yet.

## 16. Features and size (added 2026-12-24, D-277; example: "create a dating app")

**The owner's point:** a person who says "dating app" expects likes, matching, distance and chat without naming them. Where does that list come from? The 47 lines had "main jobs" and "screens", but no line for features. The owner is right; it is line N48.

**What the code does today**

| Agent | Today | Place |
| --- | --- | --- |
| 1 | Has a "features" field and asks about it. Typical features come from a fixed list: 16 families, 113 features, none about dating, matching or swiping. Without a model, "I want to create a dating app" gives no family and no feature at all. A model may add its own ideas ("custom"); they appear in the play-back, but are left out where features are offered as choices | `catalog/families.yaml`; `engine/interview.py:326, 675`; `engine/service.py:1210, 1446` |
| 2 | Counts how common a feature is among comparable apps, but comparable apps were not found in 3 of 4 runs | `assemble/norms.py:132-160` |
| 3 | Uses that count only to sort. A feature that others have and the Brief lacks is offered to nobody; a missing *screen* can be added without asking | `derive/inventory.py:852-930` |

In the 10 saved test Briefs (some written by hand) there are 137 features: 118 from the user's text or file, 19 tapped from options.

**How a feature travels**

| Agent | Duty | Example: "like" |
| --- | --- | --- |
| 1 | Proposes the features of this kind of app from what the model knows, on **one** card: first version, later, no; the best choice already ticked. No fixed list per kind of app | "Like or pass on a person": ticked |
| 2 | Compares with 3 to 5 known apps, says what most of them have and the list lacks. Never adds | "most also have undo" |
| 3 | Writes each accepted feature completely: who, on which screen, what is sent, what is kept, what the other person sees, limits, what can go wrong. Takes agent 2's finds as offers for the second yes, not as screens | like is kept; if both like, a match and a chat are made; the other person is told only on a match |
| 4 | Every accepted feature has a screen, a button, a call and a result; no feature that nobody accepted | a like without a match screen goes back |
| 5 | Chooses how it feels: swipe, double tap, button | free, unless the user named the gesture; a gesture always has a button too |

**Size is decided by agent 1, from the idea,** not by a fixed rule and not by asking the user for a tier. It looks at the accepted features, the kinds of people and the number of apps, says the size in one line, and the user can change it.

| Size | Screens, as a guide | Work of the agents |
| --- | --- | --- |
| Small | up to about 20 | all four, light |
| Medium | about 20 to 40 | all four, normal |
| Full medium | about 40 to 60, when the idea needs it | all four, every screen checked |
| Large | more, later | part by part |

The numbers guide, they are never a target. Today the interview length the user picks sets the size (small 8 to 15 screens, medium 20 to 30, large 40 to 60); a bigger size is only suggested (`catalog/size_bands.yaml`, `engine/structure_derive.py:136-195`, `engine/structure_controller.py:134-165`).

**What has to change:** no new agent and no rebuild. Agent 1: the feature card, own ideas offered as choices, size from the idea. Agent 3: feature finds become offers. Agent 4: the feature check, and it runs for every size.
