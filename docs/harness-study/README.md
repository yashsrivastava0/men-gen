# Agent 5, the coding harness: everything in one place

Gathered on 2026-12-27, from the chat of 2026-12-26 and 27 and the pages it used.

## Where things stand

| | |
| --- | --- |
| What agent 5 is | our own coding harness: it turns agent 3's build book into an app, then its backend, and changes both on request |
| Requirements | complete, in the owner's words; Claude's proposals are marked (P) |
| Study of Pi, Cline and the OpenHands SDK | done |
| Design | written in full, fourth version. A proposal |
| Base | **Pi**, chosen by the owner (D-446) |
| Code | being built since 2026-12-27 in [`harness/`](../../harness/README.md), in TypeScript. [What works and what does not](implementation/STATUS.md) |
| Next | make it work, phase by phase: [START-HERE](implementation/START-HERE.md) |

## Read in this order

1. [What happened in the chat](chat/what-happened.md): the whole discussion, turn by turn.
2. [The requirements](requirements/OWNER-REQUIREMENTS.md).
3. [The design](design/README.md): the verdict, the choices still open, then nine chapters.
4. [What is only in the chat](chat/only-in-the-chat.md): things said or found that no other page holds.

## The folder

| Folder | Holds |
| --- | --- |
| [requirements/](requirements/OWNER-REQUIREMENTS.md) | what the harness must do |
| [design/](design/README.md) | the current design. [Its rules page](design/00-decisions.md) wins over every other page |
| [implementation/](implementation/PLAN.md) | the plan of the code, [the rules its builders followed](implementation/BUILDER-RULES.md), [its state](implementation/STATUS.md) |
| [analysis/](analysis/README.md) | the study of the three harnesses: comparison, what to take, research, the full sweep of their files, and the earlier third version of the design |
| [reviews/](reviews/reviews.md) | three outside reviews, word for word ([1 and 2](reviews/outside-reviews-1-and-2.md), [3](reviews/outside-review-3.md)), and the verdict on each point. Also [our own blunt review of the fourth version](reviews/own-review-of-version-4.md): its flaws and what to add |
| [chat/](chat/what-happened.md) | the story, [the chat itself](chat/transcript-1.md), and the gaps |
| [agents/](agents/README.md) | every subagent: the task it was given and what it reported |
| [sources/](sources/README.md) | web sources, [the studied code and its versions](sources/code.md), [checks and their scripts](sources/checks.md), [every page and search](sources/web-raw.md) |
| [history/](history/HANDOFF-2026-12-26.md) | the handoff that started this chat, [the first proposal](history/AGENT-5-HARNESS.md), [the study plan](history/plan-of-the-study.md), [the subagent briefs](history/subagent-briefs.md), [the decisions](history/decisions.md) |
| [notes/](notes/how-the-owner-works.md) | how the owner likes to work |

## Newer and older

Where pages disagree: the requirements say what is wanted, then `design/`, then everything else. `analysis/architecture.md`, `analysis/pipeline.md`, `analysis/explainer.html` and `history/` are older and kept as history. The chat, the agent pages and the reviews are records: what was said, not rules.

## Kept outside this folder

| What | Where |
| --- | --- |
| The sample build books (the harness's input) | [the stand-in books](../spec-agent/outputs/stand-in-2026-12-25/) |
| What agents 1 to 4 hand over | [context map](../frontend-engine/CONTEXT-MAP.md), [handoffs](../frontend-engine/AGENT-HANDOFFS.md) |
| The project's decision and progress logs | `docs/implementation/` |

## Not copied, and why

- **The code of Pi, Cline and the OpenHands SDK:** large and not ours. [The exact versions](sources/code.md) can be fetched again.
- **The raw logs of the chat:** they hold whole web pages, tool output and system text. They are on this Mac only, under `~/.claude/projects/`.
- **The published visual page:** a private page of the owner at claude.ai. Its source is `analysis/explainer.html`; it shows the third version.
