# Sweep P06: Pi remote env, TUI

Subagent `acc49510714e9e60c`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P06 = Pi's remote environment package (env, with its Rust daemon), the terminal UI package (census only), repo scripts, CI files and root docs.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P06.tsv
Earlier chapters: pi-durable.md (section on env), pi-tools.md. Look for how a sandbox "hands" service should work: exec, processes, file watching, port fetch, keep-alive, cleanup.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P06.md and P06.tsv

## Report

P06 is written: sweep/P06.md (140 lines) and sweep/P06.tsv (242 files: 85 read, 26 skimmed, 131 name and first lines). Nothing was run, nothing committed.
Both are in ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/
1. Pi leaves `server &` running after a shell call returns (env/docs/semantics.md:76; daemon/src/exec.rs:584-588). Our `bash` should kill the whole session when the call ends.
2. Its `process` run kind does kill what it started on exit (env/docs/protocol.md:300-306): use that rule for bundler, API and preview.
3. It has no port allocation, ready wait, health check or stored log. We need our own `services` module; blueprint.md:31-50 names no owner for this.
4. Make `logs` cursor-based, as its kept terminals are (4 MiB at byte offsets, with `skipped` and `end`; protocol.md:227, 234-236).
5. Pi measures its harness from saved sessions (scripts/*-stats). Our build log (OWNER-REQUIREMENTS.md:177) lacks error kind, result size, context size and cache tokens: add them or keep transcripts.
Also: pi-durable.md:225 overstates the 30 s silence kill (only still-running commands), and its "leave" for env should become "leave the code, take the rules".

