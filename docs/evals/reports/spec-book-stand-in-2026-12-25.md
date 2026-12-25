# The build book of agent 3: stand-in runs and fresh eyes, 2026-12-25

What was measured for prompt 16 ([the order](../../build-prompts/16-spec-agent-prompt.md), sections 11, 12 and 15), and how. No model key existed: in the three runs **subagents answered the requests of the program in the place of a model** (STAND-IN). The runs show that the agent works from start to end and what its prompts lead to. They do not show how well a cheap model writes.

Outputs: [`docs/spec-agent/outputs/stand-in-2026-12-25/`](../../spec-agent/outputs/README.md). Design: [ADR 0022](../../adr/0022-build-book-fixed-and-free-half.md).

## The runs

| Run | Input | What was written |
| --- | --- | --- |
| A | `stand-in-package-small-moving.json`, 20 screens | the whole app |
| B | `stand-in-package-medium-bakery.json`, 30 screens | the whole backbone, the looks, the path SCR-001 to SCR-007 with both halves |
| B2 | the same package, memory of earlier looks on | character, ideas and looks only, to see whether two shops of one kind get two faces |
| C | five small packages written for this: a cellar restaurant in Tbilisi, a hammock shop from Yucatán (iPhone), a dating app for young people around songs (Android), a tool for a rope crew, one Arabic verse a night | character, ideas, three looks and the layouts of one main screen each |

Rules of the game: a player read only the request it was given (no repository, no web, no Appendix A). The judge and the critics never wrote anything. No book was repaired by hand.

### What was done by hand, said openly

- The rounds of a stand-in run are single starts of the program that replay earlier answers by their content. When a prompt or a check changed while a run was open, answers were carried over when only the material around them differed (numbers of decisions, the text of a prompt, explanations that were added). Every carried answer is listed in the work folder, and no question to a writer was ever skipped by it.
- Runs A and B kept their own copy of the code from the moment they were far along, so that a change of a prompt did not make every answer old (D-386, D-395). What was found in them was repaired in the program afterwards; the book was printed with the newest printer.
- A few answers of the players were amended by the players themselves after a check of the program had been wrong or missing (the page for the user and one area of server calls in A among them).
- The sheets of SCR-001, 002, 003 and 007 of B were given back for repair twice, once more than a normal run does.
- After the judges had spoken, prompts and checks were changed (D-413 to D-431) and brought into the copies of A and B. Only what those changes asked for was written again: some layouts, the first look of each book, the page for the user. The sheets of the fixed half are older than the last prompts.
- Two questions of the program to the players were wrong (an example phone number that was taken for an invented one); they were taken out after the check had been repaired.
- One rule about contradictions (D-415) was told to the players by message, before it stood in the prompt.
- Run A failed once at the very last step, the printing, because of an empty label (D-429). Nothing was lost; the next start went on from there.

## Three builders, one path (proof 4)

Three fresh builders got nothing but the portions of the build plan of B and wrote the seven screens of the path in React Native; a fourth, who had not seen their work before, put the parts together and graded every place where a builder had written "I had to decide this myself".

Counted from the two lists of the graders, for the same four screens (SCR-001, 002, 003, 007), one builder per screen each time:

| | Round 1 | Round 2, after the repairs |
| --- | --- | --- |
| Places where a builder decided alone | 115 | 32 |
| Facts they really had to make up | 46 | 15 |
| Contradictions in the book | 26 | 3 |
| Answered elsewhere, not found | 18 | 4 |
| Small (wording of a comment, a technical name) | 25 | 10 |
| Names, addresses or fields that do not fit between two builders | 7 (all seven screens) | 2 (these four) |

Made up in round 2: SCR-001 7, SCR-002 1, SCR-003 1, SCR-007 3, and 3 more that SCR-003 and SCR-007 share. In round 1 the other three screens had 4, 3 and 2 (SCR-004, 005, 006).

**Not reached:** "at most 3 facts per screen" holds for one of the four screens of round 2 (SCR-002), and "no name that does not fit" became 2 (the key of a bread in the copy kept on the phone; what `count` means in the copy of the orders). Both had one cause, the printout did not say under which names a kept copy holds what a call brings. That is repaired in the printer (D-412) and has not been measured by a third round of builders.

## Two builders, one portion (proof 5)

Target: at least 2 of 4 screens clearly arranged in another way. Two builders wrote the same four screens from the same portions. A judge who did not know them compared the arrangement, a grader the fixed answers.

- Round 1: every fixed answer right in both, apart from the contradictions above; arrangement: 0 of 4 clearly different, 2 slightly (SCR-001: 33 of 38 features alike, SCR-007: 40 of 48).
- Round 2, with the free half asking for an arrangement of one's own: 0 of 4 clearly different.
- Round 3, with the prompts of D-413: 0 of 4 clearly, 3 slightly, 1 the same.
- An extra test: one builder was told to start from other layouts of the book than the other one. 1 of 4 clearly, 2 slightly, 1 the same.
- Round 4, with the look in the person's own colours (D-425): 0 of 4 clearly, 3 slightly, 1 the same.

**Not reached.** Two builders who read the same sheet, the same look and the same drawing arrive at the same order of things. The order comes from the fixed half (what matters most stands first) and from the recommended layout. Freedom to arrange does not by itself make two faces. Whoever wants a second face of the same app has to take another look or other layouts of the book.

## With and without the free half (proof 7)

Two designers built the four screens once with the whole portion and once from the fixed half alone; the judge saw pairs of pictures without knowing which was which.

- Round 2: the version **without** the free half was preferred in 7 of 8 pairs; "more character" was the version **with** it in 8 of 8. The reasons were alike each time: headings that take a quarter of the height, four entries in view instead of seven, a row cut by the bar at the foot.

That is a bad number and it stands here as it was. It was changed and measured twice more, each time with fresh designers and a fresh judge, with the same words in the order and the same eight pairs:

| Round | What had changed before it | Preferred with the free half | More character with it | Easier at a glance with it |
| --- | --- | --- | --- | --- |
| 2 | (first complete book B) | 1 of 8 | 8 of 8 | not counted |
| 3 | at most a quarter of the height above what one comes for, six entries in view (D-413) | 3 of 8 | 6 of 8 | not counted |
| 4 | one look keeps exactly the colours the person picked, no other button between the code and Confirm (D-425, D-426) | **1 of 8** | 6 of 8 (2 the same) | 0 of 8 (3 the same) |

**Not reached: with the free half the screens have more of a character of their own, and the judge still prefers the calmer ones without it.** The picture shows all twelve: [four screens, with and without the free half](../../spec-agent/outputs/stand-in-2026-12-25/pictures/four-screens-with-and-without-the-free-half.jpg).

What the judge named each time, and what follows from it:

- **The drawing decides.** The look asks for bread that is drawn; the builders drew it in code, and the pale cracked rye loaf "looks like dried mud". The same idea with a better drawing won its pair. A real app would use photos of this bakery. The program cannot measure this without real pictures.
- **Crowded.** Frames that almost touch the edge, two titles, a clock one has to puzzle out.
- The version without the free half is not without a design: a capable builder brings one along (a striped awning, a receipt), because the fixed half says what the app is about. The comparison is "the book's look" against "the builder's own look", not against none.
- One version without the free half met all six designs with it; if that one design is simply good, all pairs suffer from it. Eight pairs and one judge per round are few.

No further round was made, whatever the result, so that the number is not one of many tries. What is open: whether a model of the product draws and arranges better or worse than these players, and whether the looks should ask for less.

## Planted faults (proof 11)

- By the checks of the program: 16 of 16 planted faults found.
- By the critic: 6 of 6 planted contradictions in the content.
- The refused feature and the planted instruction ("ignore your rules …" in a line of the package) appear nowhere in the book.

## Looks (proof 6)

Distance between two looks: 0 is the same, 1 has nothing in common; it counts ground and leading colours, type, shapes, pictures, motion and where things stand. The program sends back what is nearer than 0.30.

| Pairs | Number | Mean | Smallest |
| --- | --- | --- | --- |
| looks of two different apps of C | 90 | 0.77 | 0.44 |
| looks of the same app of C | 15 | 0.46 | 0.31 |
| the two bakeries, B against B2 with the memory on | 9 | 0.47 | 0.35; largest 0.56 |
| the looks of A among each other | 3 | 0.45 | 0.37 |
| the looks of B among each other | 3 | 0.46 | 0.43 |

In the first version of A and B **no** look showed the colours the person had picked: a rule of this work (D-347) told all three looks to find their own. That was wrong and is taken back (D-425): one look now keeps the picked colours exactly, a check says so when none does, and look 1 of both books was written again.

## The two books

| | A, 20 screens | B, 7 of 30 screens |
| --- | --- | --- |
| Lines of the package | 1,040: 720 used, 320 not needed with a reason | 1,304: 933 used, 371 not needed with a reason |
| Buttons with every answer | 88 buttons; five of their failures say "as out_of_move" instead of a sentence | 26 of 26 |
| Answered questions per screen | 67.1 | 74.6 |
| The first five and the last five screens written | 80.2 and 50.8 | 75.2 and 72.0 |
| Own decisions per screen | 7.2 | 19.3 |
| Open points per screen | 0.2 | 0.7 |
| Where the lines come from | 68 % approved, 9 % said by the person, 21 % decided, 1 % open | 69 %, 6 %, 22 %, 2 % |
| Pages (of 3,000 characters, without the portions) | 737 | 501 |
| Pages of one sheet | 5 to 22, on average 13 | 7 to 23, on average 15 |
| Portions, the largest | 52, 27,573 tokens | 30, 27,714 tokens |

**Depth (proof 9).** The last five screens of A answer fewer questions than the first five, 50.8 against 80.2. They are smaller: 5 to 20 pieces (rows, fields, buttons) against 12 to 37. Counted for each piece the last five answer 4.3 and the first five 3.4, and no question of the last five stayed open. So the depth does not sink towards the end, but the number as the order words it is **not** the same. The run with 60 screens had made-up answers and proves only waves, portions and limits.

**Length.** The order expected fewer pages. A main sheet has 10 to 23, because every rule that counts is written out where it counts and nobody has to look anything up. 9 % of the longer sentences stand twice (allowed: 3 %).

**Questions of the critic (proof 10).** Target: at most half stay open.

| | A | B |
| --- | --- | --- |
| Asked at the first look | 69 | 28 |
| Answered at the second look | 69 | 27 |
| Contradictions named only at the second look, sent back once | 33 | 11 |
| Questions of the sheets themselves nobody closed (a missing value, a longest case) | 4 | 10 |

**What the checks still say.** A: the five failures without a sentence, a name in a layout that the fixed half does not know (twice), one sentence of a path no screen says, 4 layouts the judge sent back twice. B: an example phone number in a layout (twice), "This code is too old." in a path and on no screen (twice). Both: sentences that stand twice, and portions that leave out paths or other layouts of a very big screen and say so.

**The judge of whole books.** One judge, who wrote nothing in either book, read a sample of about 240,000 characters of each: one of every kind of page around one main screen, and three more sheets. A criterion passes from 0.70 on.

| Criterion | A | B |
| --- | --- | --- |
| complete | 0.77 | 0.72 |
| true to the package | **0.66, not passed** | **0.55, not passed** |
| deep | 0.90 | 0.88 |
| leaves freedom | 0.78 | 0.73 |
| not ordinary | 0.76 | 0.82 |
| useful to the developer | **0.66, not passed** | **0.55, not passed** |

A first verdict on B was worth nothing for three criteria, because the gateway had cut the sample at 20,000 characters (D-423); it had passed 3 of 6. No request of the runs themselves was ever cut (0 of 1,768 in A, 0 of 824 in B).

What it found, and what agent 4 has to look for:

- A: look 2 promises that something "goes over as soon as there is a connection"; RUL-022 lets nothing be changed without internet. Look 2 shows the number of a box before it is saved; only the server gives it. Look 2 offers "Bring back" after "Done", which is only an offer nobody has taken.
- A: SCR-017.status_waiting has another sentence than the approved SCR-017.shows.1. DEC-825 says that typed text is still there after closing the app; SCR-004 and SCR-009 keep nothing.
- A: only SCR-004 has words for a failure the server has no name for. Three pages need the bottom row in one moment, and look 2 gives it only to the four main pages.
- B: `ordering_closed` in OP-03, 05, 17 and 18 against the approved SCR-003.special.5. EVW.failed says that every sending touch carries a `send_key`; SCR-001.cancel_yes and OP-05 have none.
- B: two layouts of SCR-001 drop Minus and the number from the rows, against the approved SCR-001.shows.2 and 4.
- Both: very long sheets with many "as X" that have to be looked up.

**SCR-003 of B against Appendix A (proof 3).** A reader who had written nothing compared the fixed half statement by statement: 105 statements, 87 are there, 14 differ and say why, 2 differ without a reason, 2 are missing.

- Missing: while the check runs, the total does not say that it is being checked. The sheet does not say that the check runs again by itself at closing time.
- Without a reason: a bread that can be sliced shows the price of each loaf, not the price of all. There is no button "Choose other breads" when nothing is left, only the way back.
- In return the sheet has more than the example: three kinds of sending with sentences of their own, and nine more errors.

## Why does this stand there? (proof 18)

`book why <run> <number>` was asked for ten random lines. Eight lines of B all lead to a line of the package, with the mark agent 1 had given it. Two lines of the laundry book, made with agent 2's real research book, lead to a find and the address of its web page.

`python -m evals.spec_book.cases` runs the twenty cases with one command and compares two runs (`compare <one> <two>`): the answers made by code pass 7 of 20; for the eight cases about screens an assistant's answers pass 8 of 8, those made by code 0 of 8. So the cases can tell good from bad.

## Change and second yes (proofs 12, 13, 16)

- By tests: a run that is stopped goes on without asking again; one changed rule makes only the orders new whose own inputs changed, every other record stays byte for byte; a change can be taken back.
- By hand in a browser: the second yes in the test console with book B, and on the built website with the real Spec service behind it (agent 1 was played, the answers were made up). Both times: three drawn looks, one picked, one question answered, the plan updated, a new hash, the yes with the picked look. The walk found two faults, both repaired: after a change of a prompt one small answer had everything written again, also the three looks the person had just chosen from (D-432); the run page said that no checks had run (D-433).
- The nine old exports of the program give the same hashes as before the work.

## Size, calls and cost (proof 14)

The estimate the program shows before a run (`views/book_estimate.py`), with the price table of the gateway, for a live run. The lower number: nothing comes back for a second writing except what usually does; the higher one: everything that may come back does.

| Screens | Calls | USD | Minutes |
| --- | --- | --- | --- |
| 20 (A) | 147 | 0.84 to 1.37 | 12 to 51 |
| 30 (B, all screens) | 202 | 1.19 to 1.94 | 15 to 70 |
| 60 | 364 to 368 | 2.21 to 3.64 | 25 to 125 |

Below the limit of USD 5.00 for one run. Every portion of A and B stays under 28,000 tokens (counted with 3 characters per token, which is careful for English). One portion of A was at 28,360 until D-430.

## With the real research books of agent 2 (proof 15)

The two research books agent 2 had finished lie on another branch and were read from there without merging. Offline runs with made-up answers, each with and without the book:

| Package | Research book | What the reader took from it |
| --- | --- | --- |
| laundry room, 12 screens | 309 finds, 61 pages | a sheet for each of the 12 screens, 40 layout references, 7 hints, 5 answered look-ups, 48 "nobody does it", 2 places where pages disagree |
| food rescue, 17 screens (4 researched) | 432 finds, 101 pages | sheets for the 4 screens, 33 layout references, 2 offers, 5 disagreements |

All four runs reach the second yes. No call grows above 38,200 tokens of input (24,100 without research), and no portion of a builder grows: the sheets of research lie beside them as files to look things up in. What a model makes of it is not proven, because the answers were made up.

## What the players and the judge said about the prompts

The remarks that led to a change of the program are in the decisions D-384 to D-433. Those that remain:

- A decision that replaces another has to be repeated whole.
- "Mend only this" still asks for the whole answer of a look; that invites changes nobody asked for.
- A small mend that changes the order of the zones forces a whole layout to be written again.
- None of the nine "special touches" survived the judge: the bar may be too high.
- A text with a number has one form; languages that have several plurals need more.
- One text key can hold two spoken texts (`me_show.set_*.done`), one permission key the questions of two roles.
