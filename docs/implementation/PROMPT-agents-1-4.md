# Implementation prompt: agents 1 to 4

Written 2026-12-31. **Not approved yet. Build nothing until the owner approves this page.**

---

## Your job

Make Compass, Research, Spec and Verify do what
[AGENTS-CHECKLIST.md](AGENTS-CHECKLIST.md) says, in the three steps below, and prove it with real runs.
Working and realistic: not over-complicated, not over-simplified. Each agent does its own job in a normal way.

Read fully first: [HANDOFF-agents-1-4.md](HANDOFF-agents-1-4.md), then the checklist. This page adds the owner's last
answers, the order, the stop point and the money. Where this page and they differ, this page wins.

## Fixed by the owner

- **Models:** Claude Haiku 5.5 everywhere. Claude Sonnet 5.6 only for Spec's app-wide calls: `look`, `look_ideas`,
  `settle`, `things`, `ways`, `operations`, `patterns`. `screen_works` and `screen_layouts` move to `standard` (Haiku).
- **No model or vendor name in engine code or prompts.** Models are set by `MODEL_ROUTES`, all three routes named.
- **Platform question:** iPhone, Android or both (both if unanswered). No "web" answer.
- **talks.md:** not part of this work.
- **The harness is not changed.** Write into the fields it reads (handoff section 7).
- **No privacy, security or safety items** in the work, the findings or the reports.
- **All testing together: USD 7,** model calls and paid searches. Start with 10 screens on Haiku only.

## Before writing code

1. Check that `HEAD` holds commit `3c213030`. Tag `pre/agents-1-4-<yyyymmdd-hhmm>`.
2. Stay on this branch. No new branch, no push, no change to `main` without the owner's word.
3. Baseline, offline: the four test commands in handoff section 10, plus lint, typecheck and layers. Write down what
   fails already, so it is not counted against this work. No green claim for anything not run.
4. `just` is not installed: use `uv run`. A worktree has no `.env`: set `MDE_ENV_FILE` to the main folder's, and never
   read or print it.

## Team

One lead and at most four helpers (`AGENT_PROTOCOL.md`), one per agent folder, each editing and committing only its own.
The lead owns the gateway, `pricing.yaml`, `contracts`, `spec-core`, `compass-intake`, `flow.py`, the website and docs.
Helpers that write code use the lead's model; helpers that only search or check use Sonnet.

Research alone has its own prompt: [PROMPT-research-agent.md](PROMPT-research-agent.md).

## Step 1: one real 10-screen run

| Order | Items | Note |
| --- | --- | --- |
| 1 | C1, C2 | Sonnet price row, estimate priced per route, the two calls moved, `judge` and `builder_check` to `high` |
| 2 | A13, A21 | a failed step is shown; reasoning, output limits and time limits raised together |
| 2 | B3, B2 | keyed search only; cost estimate before a book run |
| 2 | C5, C3, C17 | channel name; no said line lost; `records.json` the way the harness reads it |
| 3 | C15, D3 | estimate and yes before Spec; free checks as book checks |

**Sonnet 5.6 needs more than a price row** (platform docs, read 2026-12-31: input USD 2, cache read 0.10, output 10 per
million). Cover these with offline tests in the gateway:

- It refuses schema keywords that are not part of JSON Schema. Check the built request schema of all seven calls.
- It has a new stop reason, `schema_enforcement_failed`. The Anthropic provider must treat it as a bad answer, not a
  good one.
- Thinking cannot be turned off, counts against `max_tokens`, and the default effort is `medium`: always send effort.

**D3 in step 1:** add only the checks whose facts exist already. "Platform stated" lands with A4, and "signed out opens
sign-in, the first screen is the home" lands with C7, both in step 2. The harness `check` is run by hand now and called
from the book step with D2.

**Step 1 is done when:** the offline tests pass (apart from the baseline); a free offline book from the sample package
passes `check` (handoff section 7, `LLM_MODE` unset); a test that fails one Compass call shows it on the review page; an
unused `said` line fails a code check; a missing search key stops Research with a clear message.

### Live run 1 (all Haiku)

Compass (`evals.compass.live_talk small`), then Research (`book run`), then Spec (`bench run`), with the commands in
handoff section 10 and `MODEL_ROUTES=claude-haiku-5-5` for all three. Start the agents one at a time. Check the export
has 8 to 12 screens; if not, say so before going on to Research. Then run the harness `check` on the book.

Read the result yourself, do not only count: sensible assumptions; choices unchanged; every screen's sheet full; the
same shared parts on every screen; nothing basic without a warning; estimate close to real cost.

### Stop here

Report to the owner: does it work, what is weak (with examples from the book), spend per agent, time. Ask to go on.

On yes, **live run 2**: Spec only, the same package and research, `deep=claude-sonnet-5-6`, `fast` and `standard` on
Haiku. **A new run, never a resume or `--from-run`:** saved answers do not record the model. Put the two books side by
side on look, data, routes and patterns, and say plainly whether Sonnet is worth it.

## Step 2: quality

Define the new package fields first (platform, payment, "added by us", status colours, pictures, effects, channel,
refusal line) with defaults, and thread each through **every** reader named in checklist A. A missed reader loses the
field without an error.

| Agent | Items |
| --- | --- |
| Compass | A1 to A12, A14 to A19 |
| Research | B1, B4 to B8, B10 |
| Spec | C4, C6 to C12 |
| Verify | D1, D2, D4 to D13 |

Verify is a book step in `agents/spec` before `book_check`. Reuse Spec's screen writer, builder check and saved-answer
runner; write no second copy. Its calls stay off `deep`, use `high` reasoning, run for books of every size, and are in
the estimate.

**Done when:** each item's own "done when" holds; an offline book passes `check`; an export with changed platform, price
and admin role shows all three; a book with a planted thin screen is fixed by Verify and a good one is left unchanged.

## Step 3: cleanup and size

A20, C13, C14, B9. Skip C16 unless a stopped run leaves a server behind. Then **live run 3**: 20 screens, all Haiku.

## Money

| Cap (set all before the first live run) | USD |
| --- | --- |
| `COMPASS_LIVE_BUDGET_USD` | 1.00 |
| `RESEARCH_LIVE_BUDGET_USD`, `RESEARCH_TRIPWIRE_USD` | 2.00, 1.80 |
| `SPEC_LIVE_BUDGET_USD`, `SPEC_TRIPWIRE_USD` | 4.00, 3.80 |
| `LLM_BUDGET_USD` (shared ledger; it stops at 95%) | 7.00 |

| Run | Spec, estimated | Compass and Research |
| --- | --- | --- |
| 1: 10 screens, Haiku | 0.5 | not measured |
| 2: same, Sonnet app-wide | 2.2 | none |
| 3: 20 screens, Haiku | 0.9 | not measured |

- Spec totals about 3.6 of a 3.80 tripwire. That is little room: if a run must be repeated, drop run 3 first.
- **A 60-screen run does not fit** (about 2.3 more), and neither does a 20-screen Sonnet run (about 3.2).
- Run every live test from one checkout, since spend records are per checkout. Read every record before the first run
  and after each one, and report the sum. Never raise a cap; if a run cannot finish inside one, stop and ask.
- Live means `LLM_MODE=live` in the launch shell. Nothing else.

## Keeping records

Commit each finished item or group as `type(scope): summary` with what, why and tests run. Per step, update
`PROGRESS.md`, `CURRENT_STATE.md`, `DECISIONS.md`, the agents' readmes and runbooks, and tick the checklist. Report
short and plain, verdict first; say what was skipped and what was not verified.
