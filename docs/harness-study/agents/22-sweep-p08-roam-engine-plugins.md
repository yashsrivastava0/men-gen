# Sweep P08: Roam engine plugins

Subagent `a83adb110d0ad54b4`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P08 = Pi Roam's logic plugins (harness, subagents, runner, sessions, tools, coding, context, environments, mcp, prompt, providers, debug, files, git, vcs, search, terminals, ssh, secrets, backup, control, agent-to-agent).
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P08.tsv
Earlier chapters: pi-server.md. It never read mcp, prompt, providers, terminals, files, git, vcs, search, debug, control, secrets.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P08.md and P08.tsv

## Report

P08 sweep done: 859 files, R 71, S 36, N 752 (N is mostly screens and server plumbing). Written under docs/frontend-engine/harness-study/sweep/: P08.md (84 lines) and P08.tsv. Nothing was run or committed.
Top 5 findings (paths under pi/apps/roam/plugins/ unless they start with packages/):
1. "Prompt changes are appended, so the cache survives" (pi-durable.md:85) holds only for models marked as accepting mid-chat system messages. Gemini and Bedrock fold them into the first prompt (packages/ai/src/api/google-shared.ts:229), so freeze the global context and tool list per phase.
2. A failed build keeps the last good code (control/README.md:105), and runtime errors from the open pages return to the agent (control/page-error-lines.ts:14-33). This answers the "one bad file breaks everyone's preview" risk better than blueprint.md:119.
3. A terminal read returns only the last 16K and moves past the rest (terminals/tools-object.ts:221-229), so the first build errors get lost (likely, from reading). Our check and logs should show the first errors.
4. A watchdog shell kills dev servers if the worker dies (environments/node-process.ts:157, :238). But child programs inherit the whole server environment, keys included (:53).
5. Cache keep-warm: 1-token replay at 90% of lifetime, only if it saves at least USD 0.05; it cannot warm Claude budget-style thinking (packages/ai/src/cache-warming.ts:46, :65-69). Useful while the user reviews a preview.
Also: docs/frontend-engine/harness-study/research/ is untracked in the worktree; it is not mine and I did not touch it.

