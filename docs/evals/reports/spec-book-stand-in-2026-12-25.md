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

Two builders wrote the same four screens from the same portions. A judge who did not know them compared the arrangement, a grader the fixed answers.

- Round 1: every fixed answer right in both, apart from the contradictions above; arrangement: 0 of 4 clearly different, 2 slightly (SCR-001: 33 of 38 features alike, SCR-007: 40 of 48).
- Round 2, with the free half asking for an arrangement of one's own: 0 of 4 clearly different.

**Not reached.** Two builders who read the same sheet, the same look and the same drawing arrive at the same order of things. The order comes from the fixed half (what matters most stands first) and from the recommended layout.

## With and without the free half (proof 7)

Two designers built the four screens once with the whole portion and once from the fixed half alone; the judge saw pairs of pictures without knowing which was which.

- Round 2: the version **without** the free half was preferred in 7 of 8 pairs; "more character" was the version **with** it in 8 of 8. The reasons were alike each time: headings that take a quarter of the height, four entries in view instead of seven, a row cut by the bar at the foot.

That is a bad number and it stands here as it was. What was changed after it (D-413): the prompts for looks and layouts now set a limit for everything that stands above what one comes for (a quarter of the height), ask how many entries are in view (six on an ordinary phone, unless a picture has to be large), and the judge counts it. The result of a new round with these prompts: see "The new round" below.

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
| the two bakeries, B against B2 with the memory on | 9 | 0.45 | 0.297, just under the line; largest 0.56 |

## Size, calls and cost (proof 14)

The estimate the program shows before a run (`views/book_estimate.py`), with the price table of the gateway, for a live run. The lower number: nothing comes back for a second writing except what usually does; the higher one: everything that may come back does.

| Screens | Calls | USD | Minutes |
| --- | --- | --- | --- |
| 20 (A) | 147 | 0.84 to 1.37 | 12 to 51 |
| 30 (B, all screens) | 202 | 1.19 to 1.94 | 15 to 70 |
| 60 | 364 to 368 | 2.21 to 3.64 | 25 to 125 |

Below the limit of USD 5.00 for one run. Every portion of B stays under 28,000 tokens (largest: 27,946, counted with 3 characters per token, which is careful for English).

## With the real research books of agent 2 (proof 15)

The two research books agent 2 had finished lie on another branch and were read from there without merging. Offline runs with made-up answers, each with and without the book:

| Package | Research book | What the reader took from it |
| --- | --- | --- |
| laundry room, 12 screens | 309 finds, 61 pages | a sheet for each of the 12 screens, 40 layout references, 7 hints, 5 answered look-ups, 48 "nobody does it", 2 places where pages disagree |
| food rescue, 17 screens (4 researched) | 432 finds, 101 pages | sheets for the 4 screens, 33 layout references, 2 offers, 5 disagreements |

All four runs reach the second yes. No call grows above 38,200 tokens of input (24,100 without research), and no portion of a builder grows: the sheets of research lie beside them as files to look things up in. What a model makes of it is not proven, because the answers were made up.

## What the players and the judge said about the prompts

The remarks that led to a change of the program are in the decisions D-384 to D-415. Those that remain:

- A decision that replaces another has to be repeated whole.
- "Mend only this" still asks for the whole answer of a look; that invites changes nobody asked for.
- A small mend that changes the order of the zones forces a whole layout to be written again.
- None of the nine "special touches" survived the judge: the bar may be too high.
- A text with a number has one form; languages that have several plurals need more.
- One text key can hold two spoken texts (`me_show.set_*.done`), one permission key the questions of two roles.
