# Reader 8: OpenHands engine

Subagent `a1d99dcc07abec838`, general-purpose, model sonnet, started 2026-12-26T13:11Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "openhands-engine" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/openhands-engine.md

Your part of OpenHands (under ~/Desktop/Men-Gen Workspace/harness-references/openhands-sdk):
- openhands-sdk/openhands/sdk/agent (agent.py, base.py, parallel_executor.py, response_dispatch.py, critic_mixin.py, stream_context.py; acp_* only to say what it is).
- openhands-sdk/openhands/sdk/conversation (state, event_store, impl/, stuck_detector, cancellation, resource_lock_manager, fifo_lock, goal/).
- openhands-sdk/openhands/sdk/context (condenser, view, agent_context, prompts, memory), event/, critic/.
- examples/01_standalone_sdk where they show these (14, 20, 24, 31, 34, 45, 48, 50, 54, 55).

Questions you must answer:
1. How one step of the agent works, how many tool calls run at once and how locks on files or resources prevent clashes.
2. Stuck detection: the exact patterns and numbers. Iteration limits. What happens after.
3. The event log: event types, how it is stored, how state is rebuilt, pause and resume, fork.
4. Condensing context: when, how, what is kept, what it does to the prompt cache.
5. The critic and goal loops: how work is judged and retried. Could this be our "reviewer that cannot edit"?
6. Which ideas carry over to a TypeScript harness, and which only make sense in Python.

Other readers cover OpenHands' tools, sub-agents and skills, its server and sandboxes, and its model layer (sdk/llm). Do not spend time there beyond what you need.

## Report

Chapter written (255 lines): ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/openhands-engine.md
Verdict: rewrite the small pieces, take ideas from the big ones, copy nothing (Python, threads, Pydantic). Read only; nothing was run.

Take or learn:
1. Parallel tools: each call declares resource keys, keys are locked in sorted order, undeclared tools run one at a time, results are written in call order. Default concurrency is 1.
2. Append-only event log as the truth, with the model's context as a calculated "view": gives resume, fork, rewind and audit.
3. Condenser safe cut points: never split one response's calls, a call from its result, or a signed thinking chain.
4. Goal loop with a plain-code evaluator returning Complete, Continue(feedback) or Stop: the best base for our check, review, retry loop.
5. Stuck numbers: same call and result 4x; same call and harness error 3x nudge, 4th stops; 3 agent messages in a row; A-B alternation over 6; window 20; 500 steps per run.

Biggest weaknesses:
1. The summarizer gets str(event): actions without arguments, results cut at 500 characters, and the previous summary cut to 497 characters on the next round (condenser line 253, event/base.py:83-101).
2. Stuck detection is easy to slip past: "same call" also requires the same text before it; failing builds are not counted by the 3-strike rule; some harness nudges are saved as user messages and reset the window.
3. No project-wide write guard: locks live inside one agent, the shell ignores file locks, and nothing in these parts schedules many workers.

Surprises, against what people assume:
- The critic is always called with git_patch=None, so the two patch-based critics always score 0 inside the loop; a crashing critic counts as finished.
- Example 31 "iterative refinement" is not a read-only reviewer: its critic is a full agent with all tools. The goal judge cannot edit, but sees only text of the transcript, no files or screenshots.
- In the plain SDK, tool calls with no result are run again on the next step; only the agent server marks them as lost after a restart.
- Fork and rewind move the conversation only, never the files.

Not covered fully: the async loop, remote conversation, hooks, and the listed examples (mostly searched); listed in section 8.

