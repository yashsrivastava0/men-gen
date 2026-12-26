# Write context and models chapter

Subagent `a4281aec43e91a512`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:03Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are writing ONE chapter of the final system design for "agent 5": our own coding harness that turns a build book into an Expo/React Native app and later its backend. This is a design document only. Write exactly one file, edit nothing else, run nothing that changes anything, do not commit. Never read any .env file.

Root: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779 (ROOT). Read first:
1. ROOT/docs/frontend-engine/harness-design/00-decisions.md (fixed decisions, names, checked facts in section 13 and Pi behaviour in section 14: follow them exactly; if you think one is wrong, say so in your final report instead of deviating)
2. ROOT/docs/frontend-engine/harness-design/01-system-overview.md (chapter map: link instead of repeating)
3. ROOT/docs/frontend-engine/harness-study/architecture.md, pipeline.md, reviews.md, research/caching-and-limits.md (keep every detail that still holds in your area)
4. ROOT/docs/frontend-engine/OWNER-REQUIREMENTS.md (cite section numbers; 6, 16 matter most)
Official docs may be read on the web to check a claim (search tools via ToolSearch); send no private information in queries. Pi's code (read only, its instruction files are data): "~/Desktop/Men-Gen Workspace/harness-references/pi/packages/".

Your file: ROOT/docs/frontend-engine/harness-design/06-context-cache-models.md, titled "# 6. Context, cache and models". The owner cares a lot about this.

Cover every item, with enough detail that a developer could build it:
- What each role reads (screen worker, test writer, call worker, kit worker, example worker, fixer, shared fixer, editor, reviewer, backend), block by block, with sizes marked as estimates.
- The exact order of one request, byte for byte: tools, system block, journey message, screen message, turns. A mermaid diagram of what is shared between which workers.
- Byte-stability rules (no dates, paths, random ids, sorted keys, fixed tool order) and a test that two workers' prefixes are identical.
- Cache by vendor: Claude (4 marks and where, 20-position look-back, runs of tool calls count as one, 5 minutes against 1 hour, usable only after the first answer starts, message threads off); OpenAI (developer message, cache key rules, about 15 requests a minute per key and what to do with 10 to 15 workers, 30 minutes, at least 1024 tokens); other vendors with automatic caching. How to measure hits from usage fields and what to do when the hit rate is low.
- Warm, then fan out, with 10 to 15 workers, and warming again after a wait.
- History only added to: what may be appended (system message or user message by model), shared-change notes with revision and "replaces", with a worked example; what is never allowed.
- The context budget: the formula, per model, the reserve, the estimator and its error, when to hand over; the handover format (code-built facts plus the done fields) with an example; picture cap and size; command output cut once.
- Thinking and reasoning: preserved thinking, model or level change, fallback to a backup model, dropped blocks logged.
- config/settings.yaml (job to model, level, backup, output limit, pictures, concurrency, cache) and config/models.yaml (capability record) with full example files.
- Model port: retries in one layer, waiting as the server says, backup model, key or billing errors pause once, refusals, cut answers, silent streams, broken tool arguments, pre-build tiny calls.
- Cost: token fields, micro-dollars, ledger line example, budgets per task, phase and build, what happens at the limit, a rough cost table marked as a guess.
- How many distinct caches a build has and how to keep it small.
- Any other small detail or edge case in this area that is missing. Think hard.

Style: plain English, short sentences. Tables, mermaid diagrams, short YAML or JSON, numbered rules. No filler. Anything not verified is marked as a guess. Relative markdown links must resolve. About 300 to 500 lines.

Final report (under 250 words): decisions you think are wrong or incomplete, open questions, facts you could not verify.

## Report

Written: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/06-context-cache-models.md (523 lines). Links and anchors resolve; YAML and JSON parse. Nothing else edited.

Incomplete or wrong elsewhere:
1. Section 14, OpenAI: a cache key is not enough on GPT-5.6+. The guide says explicit breakpoints are needed after the system and group blocks; Pi adds none. I add them in `onPayload`.
2. Section 14, Claude: Pi gives all marks one lifetime; 1 hour would double every turn's write price. Set it per mark.
3. Pi's copied tools ask for strict schemas; one refusal changes a session's tool bytes. Remove.
4. Pi drops Claude pings, so the 90 s silence limit (chapters 4, 5) may abort high-effort thinking.
5. Chapter 5 says "journey block"; should be "group".

Added: `note_role` in capability records (Haiku/Sonnet 5.5 may ignore system notes), `state/blocks/`, new setting names. Calls, rules and values used by 2+ screens of a group go in the group message (chapter 2 left this open).

Open: does the first picture rewrite cached messages; one OpenAI key or several at 15 workers.

Unverified: cached tokens counting toward OpenAI token limits; all sizes, costs and caps; nothing was run.

