# Sweep P03: Pi durable, loop, evals

Subagent `adf4154db72474bee`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P03 = Pi's durable runtime (with its docs, spec and examples), the agent loop, telemetry and evals.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P03.tsv
Earlier chapters: pi-durable.md, pi-engine.md. The first study read only parts of the 7,761-line spec and of the scheduler: read them properly. Say exactly which state machine, task table and recovery rules a small TypeScript re-build needs.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P03.md and P03.tsv

## Report

P03 done: 175 files, 79 read in full, 67 skimmed, 29 judged from the top. P03.md (111 lines) and P03.tsv are in docs/frontend-engine/harness-study/sweep/. Nothing run or committed.
1. Pi cannot force-stop a stuck tool or task (forced termination is a non-goal; no general time limit found), so our checks, bundler and shell need child processes with deadlines.
2. Judge a screen before it counts as done: Pi's onYield does this, while with afterRun `wait()` returns early. We must bound the retry loop ourselves.
3. In the agent loop the blueprint copies, a throwing after-tool hook turns a successful edit into an error; our check-after-edit must never throw.
4. P03.md section 2 gives the small TypeScript re-build its task table, state machine and nine recovery rules (restart limit 5; rerun a tool only if the saved and current flags both say safe).
5. blueprint.md:58 statuses (waiting/running/done/failed) are too few, and Pause/crash also need an abort flag, restart count, checkpoint and a clean stop that is not counted as a crash. No plainly false claim found in the earlier chapters.

