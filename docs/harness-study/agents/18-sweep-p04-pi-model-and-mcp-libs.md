# Sweep P04: Pi model and MCP libs

Subagent `ac448f6441a3eb4a4`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P04 = Pi's model library (ai), MCP client, schema library and codemode.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P04.tsv
Earlier chapters: models.md, pi-tools.md. The first study skipped Google, Mistral, Bedrock, Codex adapters, images, classifiers and most compat flags. Find what a harness that must run any vendor (OpenAI, Anthropic, Gemini, Chinese models via OpenAI-compatible endpoints) has to know: per-vendor traps, image input limits, reasoning, cache marks, token counting.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P04.md and P04.tsv

## Report

P04 done: 400 files in the ledger, R=116, S=36, N=248 (unread ones are mostly stubs, sign-in code and format checkers). Source read only; nothing run, no commits.
1. Endpoint compat is auto-guessed only for some hosts (none for Qwen, MiniMax, Xiaomi), so per-job settings need compat flags, not just model and URL (pi/packages/ai/src/api/openai-completions.ts:1537-1640).
2. Image count and request-size limits are catalog data that nothing enforces for chat; our look/tap loop must count and drop screenshots (ai/catalog/providers/anthropic.ts:87-90, google.ts:25).
3. A text-only model or backup silently gets "(image omitted...)" and carries on; screen workers must require vision (ai/src/api/transform-messages.ts:12-13; DeepSeek V4 Pro is text only).
4. A required string sent as null is coerced to "null", so write(content: null) would write that word; likely, from reading (schema/src/coerce.ts:197-198, :437-446).
5. "Reasoning level" differs by vendor (DeepSeek medium becomes high, some cannot turn it off, thinking can eat all of max_tokens) (ai/src/models.ts:1377-1400; openai-completions.ts:897-902).
Files are in ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/: P04.md (80 lines) and P04.tsv.

