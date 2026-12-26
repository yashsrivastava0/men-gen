# Write walkthrough and failure chapter

Subagent `a4d8b8a58aa740eb8`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:22Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are writing the last chapter of the system design for "agent 5": our own coding harness that turns a build book into an Expo/React Native app and later its backend. Design document only. Write exactly one file, edit nothing else, run nothing that changes anything, do not commit, never read any .env file.

Folder: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/. Read 00-decisions.md first (it wins over any chapter; in particular section 9: there is NO separate done build, a screen is judged in the batched gate), then chapters 01 to 08. Also ../harness-study/pipeline.md (experiments and building order) and ../OWNER-REQUIREMENTS.md sections 2, 19, 21, 22, 23.

Your file: 09-walkthrough-and-failures.md, titled "# 9. One build walked through, and how it can fail".

Cover:
1. A walkthrough of one real build of the sample book (20 screens, ../../spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/), phase by phase, with real screen IDs and names, what runs in parallel, what is in each model's context, what the user sees, then one shared change in mid-build, one failing screen through its three tries, one crash and resume, and two user wishes (one small, one wide). Use a mermaid gantt or timeline. All durations and costs are guesses and marked so.
2. The same design at 60 and 120 screens with 10 to 15 workers: what changes and what saturates first.
3. A table of failure modes end to end: what can go wrong, how it is noticed, what happens, what the user sees, what is still unsolved.
4. The honest limits of this design: what it cannot promise.
5. The order of building the harness in small steps a person with AI coding agents can finish one at a time, each with its done-when test, and the experiments that gate each step (keep the hand test before any harness code). Say which parts of chapters 2 to 8 are NOT needed for the first slice.
6. "Version one is done when" (requirement 22) mapped to evidence.

While writing, note every contradiction you meet between chapters and list them in your final report rather than copying them.

Style: plain English, short sentences, tables, mermaid. No filler, no praise. Relative links must resolve. 250 to 400 lines.

Final report (under 250 words): contradictions and gaps found.

## Report

Wrote ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/09-walkthrough-and-failures.md (341 lines; links resolve; mermaid not rendered; uncommitted; docs index untouched). It follows page 00.

Contradictions:
1. "No separate done build" is missing from ch1 1.4; ch4 4.5, 4.7, 4.11, 4.12 (the gate reruns tests only after shared changes); ch5 `done`; ch7 7.2, 7.5, 7.14.
2. 00 has `model_op`; ch2/ch5 use `request`, and also give fixers operations.
3. App model: file per screen (00 §1) vs one `app.json` (00 §12, ch2).
4. `lanes_per_journey` vs `lanes_per_group`; `gate.max_wait_s` vs `batch_wait_s`.
5. New pictures go alone (ch4) vs not (00).
6. Try 3 keeps the copy (ch4) vs discards it (ch5 5.9).
7. `add_field` vs `field.add`; pause behaviour (ch4/ch8); where country is asked (ch2/ch8); phase 2a one worker vs two roles.
8. 00 §9 says trials serve only try/look; the test writer also needs them (ch7).

Gaps:
- When `done` returns, and whether a gate crash costs a try.
- Who judges `done` in a change copy.
- How the hard screen and cross-group order are chosen.
- The hand test needs a runtime that is built afterwards.
- `check` runner missing from the capacity formula.
- Shared prompt growth may fail phase 0 at 120 screens.
- 5-minute turn cache versus gate waits.

