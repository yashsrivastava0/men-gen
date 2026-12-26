# What is only in the chat

Checked on 2026-12-27 against every page of `harness-study/` outside `chat/` and `agents/`. Each item was searched for in those pages. **This is not a full audit:** the pass was cut short so the folder could be pushed, the design chapters were searched more than read, and agent reports 1 to 42 and 52 to 58 were only skimmed.

"T" is a line of [the chat](transcript-1.md). "A" is a number in [the agent pages](../agents/README.md). Items marked * are also in [what happened](what-happened.md), but in no other page.

## 1. Gaps that can change a decision

| Item | Said where | Why it matters | Belongs in |
| --- | --- | --- | --- |
| **The first AI's original review is missing.** The owner pasted only its follow-up, "Two notes on my first review", which cites numbered fixes (#1, #6, #9, #25). The first review was never pasted, and the owner was not told | T 1283, turn 7 | "Reviews, word for word" is incomplete. Some of its numbered points may never have been answered | [reviews](../reviews/reviews.md) |
| *** Choices the owner never answered are treated as settled.** Only Pi was confirmed. Not answered: the harness as its own TypeScript project; state in plain files; HeroUI Native or react-native-reusables; the demo server as its own program; the build waiting for a yes on examples; proving the core by hand first. Claude asked "Do you want to go with those five picks?" | T 1053, turn 4; turn 5 | [Rules page section 2](../design/00-decisions.md) states the first two as fixed. The [design's choices table](../design/README.md) leaves all of these out | [design front page](../design/README.md) |
| **More departures from the requirements than the design front page lists.** Also: the build waits for a yes on examples (section 6); an added "hard screen alone" step (6); cache policy decided now, not later (6); core skills loaded in full, not by name (18); too many placeholders stops the phase (12); react-native-reusables is a fallback, not a gap filler (20); Playwright added (20) | A60 | The table says "the design departs from the ones below". The owner may believe that is the whole list | [design front page](../design/README.md) |
| **Two settings wait for the owner:** the minimum share of tests that must pass before a preview is shown, and whether a first preview may hold placeholder screens | A58 | The chapters carry settings ("not decided", at most 3 or 10%) but no page asks the owner | [design front page](../design/README.md) |
| **Apps will pull toward looking alike,** because all of them use one base component library. Claude's verdict on "apps that look different" was "Partly" | T 1211, turn 6 | A limit on a main wish of the owner, not among the listed things the design cannot promise | [chapter 9.9](../design/09-walkthrough-and-failures.md) |
| *** "Half of it is plain code" is Claude's estimate, not a measurement.** The build book has holes, so models will fill more than the phrase suggests | T 1047, turn 4 | The study's third main finding repeats the claim without the caveat | [analysis](../analysis/README.md) |
| **The default reference pictures and default taste rules do not exist.** The design says they "ship with the harness"; they are promised, not written | A59, editor's report | The first build has no picture of "good" unless someone writes them | [chapter 2](../design/02-book-app-model-generators.md) |

## 2. Facts and risks not carried into a page

| Item | Said where | Why it matters | Belongs in |
| --- | --- | --- | --- |
| It was **not checked whether `pi-agent-core` and `pi-ai` 1.12.0 on npm match the source that was studied** | A49 | The design installs the published packages and relies on behaviour read in the source | [studied code](../sources/code.md), [chapter 5](../design/05-workers-and-tools.md) |
| **PGlite has reported problems:** `pglite-socket` issue #1046 (interleaving, deadlocks) and issue #691 (heavy RAM with many instances; instances created one after another) | A51 | One open choice is PGlite from the start; tests load many instances | [chapter 3](../design/03-runtime-server-backend.md) |
| *** The design's diagrams were never rendered** | T 2065, turn 8 | A broken diagram would show only when someone opens the page | [design front page](../design/README.md) |
| One test world for each server may make `done` slow | A53 | It adds to the time estimate, which is already a guess | [chapter 7](../design/07-verification-and-repair.md) |

## 3. Smaller

| Item | Said where | Belongs in |
| --- | --- | --- |
| The requirements still say about 4 to 6 workers. The owner later asked for 10 to 15 screens generating at once, with parallel repair. The design covers it; the requirements page does not record the wish | turn 8; A60 | [requirements](../requirements/OWNER-REQUIREMENTS.md) |
| The owner once asked for no page: "do not get an artifact. Just tell me" | T 1166 | [how the owner works](../notes/how-the-owner-works.md) |
| *** Five database tests of this repository errored in turn 3** because Postgres was off; the other 143 security tests passed | T 972 | [checks](../sources/checks.md) |

## 4. Files made in the chat that are not in the folder or the repository

The scratchpad is `/private/tmp/claude-501/s/781780594912/scratchpad`. A reboot can clear it.

| File | State | Matters? |
| --- | --- | --- |
| `reader-brief.md` and `sweep/brief.md`: the shared rules given to the study's readers | **gone**: not on disk, not in the repository | **Yes, a little.** 14 agent task pages point to the first one, so those tasks are not complete on their own |
| The sweep's per-reader file lists, and the running design notes | not found in the scratchpad | No. The results are in [the sweep](../analysis/sweep/README.md) |
| `bookhash.py`, `linkcheck.py` | in the scratchpad | Copied into [checks](../sources/checks.md) |
| `extract.py` (built the chat and agent pages), `move.py`, edit and fix scripts, log and trace scripts, `explainer.js`, `oldbook/` | in the scratchpad | No. One-off tools and copies |
| The visual page at claude.ai | private page of the owner | Its source is [explainer.html](../analysis/explainer.html); it shows the third version |

## 5. To fix around the push

- [The folder's front page](../README.md) links to `sources/README.md`, which did not exist at the time of this check.
- [What happened](what-happened.md) says the work is "not pushed and not merged". After the push, that is out of date.
