# Reader 11: model layers

Subagent `a2f9d61af42004839`, general-purpose, model sonnet, started 2026-12-26T13:11Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "models" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md
Also read OWNER-REQUIREMENTS.md section 16 closely.

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/models.md
Title: "# The model layers of Pi, Cline and OpenHands".

Your part (under ~/Desktop/Men-Gen Workspace/harness-references):
- pi/packages/ai/src (types.ts, api/, providers/, utils/, models.ts, model-catalog.ts, cache-warming.ts; do not read generated catalogs).
- cline/sdk/packages/llms/src (providers/, services; not the generated catalog/), and where core picks and configures providers.
- openhands-sdk/openhands-sdk/openhands/sdk/llm (llm.py, fallback_strategy.py, router/, options/, mixins/, streaming.py, message.py, utils/; say what it relies on, for example LiteLLM).

Questions you must answer, with a side by side table for the three:
1. Which vendors and API formats; what it takes to add one; can the same conversation move to another model mid-way (what breaks: thinking blocks, tool call IDs, images)?
2. Streaming and tool calls: how each normalises them; repair of broken tool-call JSON.
3. Reasoning level: one setting across vendors?
4. Prompt caching: exactly where cache marks are put, lifetimes, how usage of the cache is reported, what a worker must do to share a cache.
5. Retries, rate limits, timeouts, overload, backup or fallback model. Real numbers.
6. Token and cost accounting.
7. Testing without paid calls (fake providers, recorded calls).
8. Verdict: should our harness depend on one of these as a package (which, and which version), copy parts, or write its own small layer? Weigh: one solo developer, speed of change of the package, size, dependencies. Note: this product's existing Python repository has its own rule that only its gateway imports vendor libraries; the harness may live in a separate TypeScript project, which is still undecided. Give options and your pick; the owner decides.

## Report

File written (315 lines, no commit): ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/models.md

Verdict (owner decides): depend on @earendil-works/pi-ai pinned at exactly 1.12.0, imported by one file of ours that adds job settings, backup, pause, a rate queue and the spend log. This assumes the harness is a separate TypeScript project.

Five things to take:
1. Pi's cross-model message handover (transform-messages.ts, 256 lines): drop foreign thinking, rewrite tool IDs, fill missing tool results.
2. Pi's fake provider: scripted answers plus simulated cache reads and writes, for free harness tests.
3. OpenHands' ordered backup list (175 lines, rewrite), made sticky per worker until its screen ends.
4. Cache layout: identical tools and system prompt for global context, journey text in the first user message, one shared cache key but a unique session ID per worker.
5. Tool-argument rule: never close a cut-off string; return the raw text to the model as an error.

Three biggest weaknesses:
1. No shared rate limiter or queue across parallel workers was found in any of the three.
2. None pauses and saves state after retries and backup fail; Pi and Cline have no backup list of our kind.
3. Pi changes fast (1.5.0 to 1.12.0 in under eight weeks, with breaking changes) and pulls in several vendor SDKs; a few of its behaviours hang on one `sessionId` value.

Surprises:
- Pi's adapters retry 0 times by default, although its own type comment says the SDK clients default to 2.
- With a subscription (OAuth) token, Pi's Anthropic adapter adds a "You are Claude Code" system text and renames tools; use API keys.
- No "start one worker first to warm the cache" step was found; Pi's cache warmer only keeps an existing cache alive. When a cache entry becomes readable must be checked in vendor docs.

Limits: everything comes from reading code; nothing was run; vendor behaviour, AI SDK internals and LiteLLM internals were not checked (section 10).

