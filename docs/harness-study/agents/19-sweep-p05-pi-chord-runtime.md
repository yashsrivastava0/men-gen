# Sweep P05: Pi chord runtime

Subagent `a8026cc555069bb30`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P05 = Pi's "chord" package (object runtime, live state, stores, links, delta sync, telemetry store).
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P05.tsv
Earlier chapters: pi-server.md (which said "leave chord" after reading very little). Test that verdict properly: is there any part we should design in (live progress sync to a web page, store interface, process supervision)?
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P05.md and P05.tsv

## Report

P05 done: 429 files, R 50, S 35, N 344 (N = name and header only). Files: docs/frontend-engine/harness-study/sweep/P05.md (94 lines) and P05.tsv. Nothing run or committed.
Verdict: "do not depend on chord" holds. Nothing to take for a store interface (SQLite only, internal), and it supervises no workers; but several of its rules should be designed in.
1. Progress page: state snapshot on every connect is the truth, live events may drop, every user question carries a step ID so a repeated or late click is refused (docs/design.md:3741-3748).
2. A localhost page with buttons needs Host and Origin checks against other websites (src/node/http/README.md:77-90); the blueprint has no page protocol or such check.
3. Take from src/output.ts: strip terminal escape codes, and pace progress writes (first at once, then by size at 100 KiB/s, one in flight); keep Pi's output-accumulator as the blueprint says.
4. Allow only one harness process per build folder (kernel-held lock, src/node/workers/lock.ts:1-4), and stamp saved tasks with a version so a resume after a code or book change does not run them blindly.
5. Traps: a repeated job key returns the old run and ignores new arguments (src/jobs/README.md:55-56); Stop only asks and a late result is kept (src/jobs/job.ts:34-36, README.md:79).
(All chord paths are under pi/packages/chord/.)

