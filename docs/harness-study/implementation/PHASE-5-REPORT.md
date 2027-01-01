# Phase 5 report: finish the harness

The brief: [PHASE-5.md](PHASE-5.md). Kept current while the work runs, so a new session can continue from it.

## Verdict

**Not finished yet. Work is running.** Nothing below counts as done until it says what was seen.

## To continue this work in a new session

- Branch `claude/agent-5-phase-5-c1d1fc`, in the worktree of the same name. Both branches of the brief are merged
  (`2652c85c`; `origin/main` had nothing newer). The harness's decisions D-475 and D-476 are now **D-499 and D-500**
  (main's Compass and Verify hold D-475 to D-498). Safe point before the merge: `pre/agent5-phase5-<time>`.
- Starting state: `pnpm check` green (1,237 passed, 31 skipped, 0 failed).
- Four helpers, each with its own folders: speed (`conductor`, `gate`, `trial`, `checks`, `tools`, `workspace`),
  cost (`context`, `roles`, `runner`, `models`, `skills/`, model config), app (`template/`, `generators`, `app-model`,
  `changes`, `plugins`, `web`, `studio`), hand-off (`intake`, `agents/spec` printing, the golden input).
- Free runs always with `LLM_MODE=practice` (a `.env` may otherwise switch live mode on).

## Money

| | USD |
| --- | --- |
| Anthropic in `data/harness/spend.jsonl` of the main checkout at the start | 3.41 |
| Most this phase may add | 3.00 (aim 2.00) |
| Added so far | 0.00 |

Live settings for Claude are written outside git with `budget.vendor_total.anthropic: 6410000`.

## Speed

| | Baseline (commit `2652c85c`, Box by Box, practice) | Now |
| --- | --- | --- |
| Minutes to the first preview | running | not measured |
| Most screens in progress at once | running | not measured |

## D1 to D8

Nothing closed yet.

## Items

Filled in as helpers report.
