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

Filled in as helpers report. "Done" means code and unit tests; **nothing here has been seen with a real model yet**.

### Cost (C), B4, O2, O3

| Item | State | What was done |
| --- | --- | --- |
| B4 | done | a test writer can say "the test stands" (once); disputes about code-made checks go to starting states or `cannot`; tests may not use screens not built yet |
| C1 | done | the test writer gets an exact list: needed lines, money/permission/saved-data lines, starting states; nothing else |
| C2 | done | rules as signatures; the given lists are said to be complete |
| C3, C4 | done, then mended by the lead | old tool results are cut near 100,000 tokens; handover only if that frees too little. Review found a screen worker (opens at 59,000 to 74,000) would have handed over at 80,000, a step or two in; 5,000 is now kept before the price step instead of 20,000 (`16159857`) |
| C5 | done | editor and fixers list rare skills instead of pasting them |
| C6 | done | no Opus in default or Anthropic-only settings; a refused request is asked once more of the same model |
| C7 | done | fault pictures go with the task, not the cached group message |
| C8 | done | the prompt asks for independent calls in one reply |
| O2 | done | with only an Anthropic key every job asks Anthropic (unit tests) |
| O3 | done | the estimate prices each job at its model; a live build prints what is left of each total; a stop names file, line and value |

- With default settings the gym book is estimated at **USD 5.35, more than the shipped USD 5.00 Anthropic total**
  (the total counts all builds ever; 3.41 is already used). The owner's next build would stop unless this changes.
  Decided after the paid proof shows the real cost.
- A Gemini key in `.env` now lets a spent Anthropic total move work to Gemini instead of pausing.
- Expected on Haiku, from the failed real run: USD 0.05 to 0.07 a screen (a projection, not measured).
