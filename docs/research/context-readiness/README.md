# Context readiness report

This folder answers one question: do agents 1 to 4 give agent 5 enough to build a real app of 20, 60 and 120 screens?

## Contents

1. What is here
2. How to read it
3. Method
4. What was not done

## 1. What is here

| File | What it answers |
|---|---|
| `00-summary.md` | One page. The verdict for 20, 60 and 120. The scorecard, the ten biggest MUSTs, what to fix first, and the table of all MUSTs with an empty "My call" column. |
| `01-compass.md` | Agent 1: what it does, what is good, gaps, cuts, better prompts. |
| `02-research.md` | Agent 2: the same, for Research. |
| `03-spec.md` | Agent 3: the same, for Spec. |
| `04-verify.md` | Agent 4: the same, for Verify. |
| `05-what-agent5-needs.md` | The ideal global sheet and screen sheet for agent 5. |
| `06-trace.md` | The traced tables and the guessed questions. |
| `07-combined-flow.md` | How agents 1 to 4 work as one flow, with a simple diagram. |
| `08-bugs.md` | Bugs, worst first, with how to reproduce each. |
| `09-morning-test.md` | Exact commands to test agents 1 to 4 on the owner's Mac, the money limits, and what will probably fail first. |
| `10-ideas.md` | Speculation. Not recommendations. |
| `11-coverage.md` | Every line of the six lenses: good, a finding ID, or NOT CHECKED. |
| `notes/` | The collectors' notes, the trace notes, the six lens notes, the chain run, and the two disprover passes. |

## 2. How to read it

Level words (one per finding, never mixed):

| Level | Meaning |
|---|---|
| MUST | Without it agent 5 builds the wrong thing, or screens do not fit together. |
| WORTH IT | Clearly better quality for a small cost. |
| IDEA | Speculation or "could be nice". |

Proof labels: **SEEN** (someone opened the file or ran the grep), **INFERRED** (worked out from SEEN facts), **GUESS** (a guess).

ID scheme: a letter, a two-digit block, a two-digit number. For example `G-1203` is gap, block 12, item 03.

| Letter | Meaning |
|---|---|
| G | gap |
| B | bug |
| P | prompt change |
| C | cut |
| I | idea |

| Block | Source |
|---|---|
| 10 | agent 1 (Compass) |
| 11 | agent 2 (Research) |
| 12 | agent 3 (Spec) |
| 13 | agent 4 (Verify) |
| 14 | what agent 5 needs |
| 20 | start screens |
| 21 | lists |
| 22 | forms |
| 30 to 35 | lenses A to F: people, look, data, money, words, trust and scale |
| 40 | chain run |

## 3. Method

- **Collectors:** one per agent, plus one for agent 5 needs. Notes are in `notes/agent-*.md`.
- **Traces:** three guessed user journeys (start, list, form), traced through the package and the book. Notes are in `notes/trace-*.md`.
- **Six lenses:** people, look, data, money, words, trust and scale. Notes are in `notes/lens-*.md`.
- **Chain run:** the chain was walked over the sample outputs in the repo. Notes and counts are in `notes/chain-run.md`.
- **Two disprover passes:** each MUST was tested for real harm, cost of the fix, and whether agent 5 can handle it alone. Notes are in `notes/disprove-team.md` (the final levels) and `notes/disprove-proof.md` (the reasons).

Counts: 56 MUSTs before the real-team test, 17 kept. The other 38 went to WORTH IT and 1 to IDEA. The final levels are in `notes/disprove-team.md`.

## 4. What was not done

- No model call was made. No key was used. `.env` was not opened.
- Verify was not run. No script starts it.
- No book for 20, 60 or 120 screens exists. The largest test book is 8 screens (G-1403).
- The Research offline suite did not finish in the earlier run (14 minutes; reported, not timed here).
- The morning test in `09-morning-test.md` is not run. Its commands are checked against code, not executed.
