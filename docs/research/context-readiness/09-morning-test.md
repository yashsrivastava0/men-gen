# 09 · Morning test

Nothing here was run. No live step was run in this session (DID NOT RUN). Each command below comes from code or a runbook that I checked. Run them on your Mac, one at a time.

## Contents

1. What you need
2. Money limits
3. Test order
4. What to look at after each agent
5. What will probably fail first

## 1. What you need

Names only. Never paste values into a file or a chat.

| Name | Used by | Note |
|---|---|---|
| `ANTHROPIC_API_KEY` | agents 1 to 4 (Claude models) | needed for every live step |
| one of `TAVILY_API_KEY`, `KEENABLE_API_KEY`, `SERPER_API_KEY` | agent 2 (Research) | the lead confirmed Research needs one search key. Collector 2 reports Keenable needs no key (reported, not re-checked). Check with `uv run mde doctor`. |
| `MODEL_ROUTES=claude-haiku-5-5` | all routes | sends all three routes to one model |
| `LLM_MODE=live` | every live step | the one mode setting (owner policy, CLAUDE.md rule 13) |

Presence check, no values shown: `uv run python scripts/doctor.py`.

## 2. Money limits

| Setting | Value | Where it is set |
|---|---|---|
| Repository ceiling | USD 8.00 total | `CLAUDE.md` rule 3 |
| `LLM_BUDGET_USD` | 6.00 | `packages/core/src/mde_core/settings.py:44` |
| Research live budget and tripwire | 5.00 and 4.50 | `agents/research/src/mde_research_agent/config.py:48-49` |
| Spec live budget and tripwire (`SPEC_LIVE_BUDGET_USD`, `SPEC_TRIPWIRE_USD`) | 5.00 and 4.50 | `agents/spec/src/mde_spec_agent/config.py:32-33` |
| Agent 1 talk limit | USD 1.00 for all talks together | `evals/compass/live_talk.py` (`--limit`, default 1.00) |

Keep the total of all live steps under USD 8.00. Run one agent at a time. Look at the ledger with `just budget` after each step.

Harness: do NOT run it live. The harness check estimated USD 43.33 for 12 screens (G-4003, `notes/chain-run.md`, an estimate, not measured).

## 3. Test order

Offline check first, no money. In the earlier run, agent 2's offline suite did not finish in 14 minutes (reported to me by the lead; I did not time it). Allow a long time, or run one folder at a time.

```bash
env -u LLM_MODE uv run pytest agents -q -m "not integration and not e2e and not live"
```

Then the live steps, in this order.

```bash
# (a) presence only, no values
uv run python scripts/doctor.py

# (b) agent 1: one talk, the owner's runbook, under USD 1.00
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 uv run python -m evals.compass.live_talk

# (c) agent 2: real searches and pages, no model call (--search-only)
uv run python -m mde_research_agent.book run --export docs/compass/outputs/stand-in-package-small-laundry-room.json --out data/book-runs/morning-search --search-only

# (d) agent 2: with the model, same small package
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 uv run python -m mde_research_agent.book run --export docs/compass/outputs/stand-in-package-small-laundry-room.json --out data/book-runs/morning-live

# (e) agent 3: one bench run, live, small package
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 SPEC_LIVE_BUDGET_USD=5.00 SPEC_TRIPWIRE_USD=4.50 uv run python -m mde_spec_agent bench run --input docs/compass/outputs/stand-in-package-small-laundry-room.json

# (f) agent 4: no command. No script starts Verify. The file agents/verify/src has no main function (grep, SEEN).
```

Notes on the commands:

- The earlier draft used `docs/compass/outputs/stand-in-package-small-moving.json` for step (e). That file does not exist (checked with `ls`). This test uses the laundry-room package.
- `bench run` takes `--research` with a default of "best match". If no Research output matches, the run may fail. This is a guess, not checked.
- `bench run` may pick Gate 2 and write "approved" for you (B-1202, B-4002). Read the output and note it.

## 4. What to look at after each agent

| After | Look at | Good sign | Finding to check |
|---|---|---|---|
| (b) Agent 1 | the talk output under `data/package-talks` | role lines say how each role uses the app; choice inputs list their values; money and personal data asked | B-3001, B-3202, G-2201, G-3501 |
| (c) and (d) Agent 2 | the run folder `data/book-runs/morning-search` and `morning-live`: `research_book.md` and its JSON | facts have quotes that match the page; spend under the USD 4.50 tripwire | B-1102, G-1101 |
| (e) Agent 3 | `records.json` and `START.md` in the bench output folder | a pretend world with people and places (G-1002); font groups kept (B-1401); every `SCR-` id has a route | G-1002, B-1401, B-4001 (264 lines flagged, passed as open points) |
| Harness | offline `check` on the book folder (`notes/agent-5-needs.md` 7.1). Not run here. | no crash; screens listed | B-1402 (hash), B-1403 (limit 60) |
| (f) Agent 4 | nothing: no output exists | none | G-1301 |

## 5. What will probably fail first

1. **Agent 4 (Verify) cannot be run at all.** No script starts it and it has no entry point. G-1301.
2. **Agent 2 needs a search key.** A missing key stops step (c) or (d) at once. Check with `uv run python scripts/doctor.py` first. Keenable keyless use is reported, not checked.
3. **Agent 3 may write "approved" by itself.** The headless bench picks Gate 2 for you. B-1202 and B-4002. Read the output and do not count it as your approval.
4. **Spec output may miss the pretend world and role topics.** These are content faults, not crashes. G-1002 and B-3001.
5. **Choice values and font groups may be lost.** B-3202 and B-1401. Check `records.json`.
6. **The hash check fails only when intake runs.** This test does not run intake. The first place B-1402 shows is the harness check.
7. **Money guard.** A run stops at the Spec tripwire (USD 4.50). A stop here is a guard working, not a bug.
