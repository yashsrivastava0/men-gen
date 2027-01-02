# Where the project is now

**This page is replaced, never added to.** When the state of the work changes, rewrite the part that is no longer true, in the same commit. No banners, no history: that is in the commit messages, and the old banners are in [archive/CURRENT_STATE-to-2027-01.md](archive/CURRENT_STATE-to-2027-01.md).

Last rewritten: 2027-01-02. `git log --oneline -20` shows what came after.

## What the product is today

| Part | State |
| --- | --- |
| Compass (1), Research (2), Spec (3), Verify (4): `agents/` | built and tested offline. Live, one at a time on a cheap model: Compass reaches approval; Research wrote one book; Spec and Verify wrote a six-screen book whose last check did not finish. **No live book has gone all the way through to the harness** |
| The harness (5): `harness/` | builds whole apps in practice mode, from the book to the preview, changes by chat, backend and database. **Meta's models built the 8-screen gym app on Linux** (2027-01-02; [report](../harness-study/implementation/PHASE-5-REPORT.md) has what was seen and the faults left); the whole-app phase and change wishes are not proven live, and no app has run on a phone |
| The website: `apps/web/app` | the whole flow from the idea to the approved plan, with the real agents. Its build step is an example, its sign-in too, and it is not online |
| The first version of the pipeline | removed on 2027-01-01 (commit `a3f1933d`). `BRIEF.md`, the product spec and older pages still describe it; where they differ from the code, the code is right |

## What is being worked on

**Agent 5, phase 6: the first real app beyond the gym book** (the coffee app, agents 1 to 4), in its own cloud session on `mem-gen2`: [PHASE-6.md](../harness-study/implementation/PHASE-6.md), at most USD 10 of Meta (D-537), nearly used. Phase 5 is closed with its open items in the report. What else needs a real model: [NEEDS-A-REAL-MODEL.md](NEEDS-A-REAL-MODEL.md).

Everything that is open, all parts: [PROGRESS.md](PROGRESS.md). For agents 1 to 4, the owner's wishes item by item: [AGENTS-CHECKLIST.md](AGENTS-CHECKLIST.md).

## Branches

Work is on `main`. GitHub has two more: `feat/combined-work`, a level copy that is moved forward with `main`, and `claude/agent-5-phase-5-c1d1fc`, the phase 5 branch, whose commits are all in `main`. A cloud session adds one of its own for as long as it runs. Rules: [GLOBAL_RULES.md](GLOBAL_RULES.md).

## Run it

Everything is practice (no key, no cost) unless `LLM_MODE=live` is set. Without `just`, read the command in the `justfile`.

| What | Command | Opens |
| --- | --- | --- |
| The agents and the website together | `just flow` | <http://127.0.0.1:5180/> |
| One agent alone | `just flow compass` (or `research`, `spec`) | port 8110 (`/ui/`), 8120, 8130 |
| The website alone | `just flow web` (once before: `pnpm install` in `apps/web/app`) | port 5180 |
| Verify alone on a finished book | `just flow verify <book folder>` | prints what it found; changes nothing |
| The harness with its window | `just flow harness <book or app>` | Studio |
| Which models would be used live | `just doctor` (agents); in `harness/`: `node src/cli/main.ts models` | |
| The harness on the smallest book | in `harness/`: `node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --country DE --currency EUR --allow-unverified-hash` | its own page |
| What the agents' model calls did | `just trace`, `just eval` | |

From an idea to an app, step by step: [make-an-app.md](../runbooks/make-an-app.md). One runbook per agent, and problems: `docs/runbooks/`.

## Money

The records are on the owner's Mac, not in git (`just budget`, `uv run python scripts/spec_spend_check.py`, `data/harness/spend.jsonl`). On 2027-01-01 they held USD 9.64 for agents 1 to 4 together (the owner had allowed 10 for that work, D-497), 4.84 of Spec's own 5.00, and 3.41 for the harness with Anthropic of a shipped total of 5.00. So a live run of agents 1 to 4 needs the owner's word first, and a harness build may stop at its total.

## Machines

- **The owner's Mac:** 16 GB of memory, zsh. It has the keys (`.env`), the spend records (`data/`) and the phone. One heavy job at a time, which the scripts see to; `just ram` shows what runs.
- **Postgres on the Mac** comes from a wheel, not from an installation: `MDE_PG_BIN=~/.local/share/mde-pg-tools/lib/python3.12/site-packages/pgserver/pginstall/bin just db-up` ([why](../runbooks/compass.md)). Port 54329, never 5432. Practice mode needs no database.
- **Cloud machines:** Linux, no keys on purpose, except `mem-gen2` for phase 6 (a Meta key added by its proxy). On Linux the harness boxes model code with bubblewrap ([sessions-and-cloud.md](../runbooks/sessions-and-cloud.md)).
- **A Windows laptop** was used earlier: the code still runs there, [troubleshooting.md](../runbooks/troubleshooting.md) has its traps.
- Not in git: `.env`, `data/`, `agents/*/.runtime/`, `.cache/`, `harness/builds/`.
