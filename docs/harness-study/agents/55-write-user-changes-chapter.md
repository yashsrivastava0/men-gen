# Write user changes chapter

Subagent `a2a3735a59906751b`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:02Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are writing ONE chapter of the final system design for "agent 5": our own coding harness that turns a build book into an Expo/React Native app and later its backend. This is a design document only. Write exactly one file, edit nothing else, run nothing that changes anything, do not commit. Never read any .env file.

Root: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779 (ROOT). Read first:
1. ROOT/docs/frontend-engine/harness-design/00-decisions.md (fixed decisions and names: follow them exactly; if you think one is wrong, say so in your final report instead of deviating)
2. ROOT/docs/frontend-engine/harness-design/01-system-overview.md (chapter map: link instead of repeating)
3. ROOT/docs/frontend-engine/harness-study/architecture.md, pipeline.md, research/look-and-tap.md, research/lessons.md (keep every detail that still holds in your area)
4. ROOT/docs/frontend-engine/OWNER-REQUIREMENTS.md (cite section numbers; 4, 6, 10, 11, 15, 22 matter most). The user of the finished platform cannot program.

Your file: ROOT/docs/frontend-engine/harness-design/08-user-experience-and-changes.md, titled "# 8. What the user sees, changes and logs".

Cover every item, with enough detail that a developer could build it:
- The web layer: the parts of the builder page (progress, chat, preview, versions), the protocol (full state with a sequence number, then events; reconnect), every action (pause, resume, stop, approve, request a change, tap an element, undo, build backend), one click per decision, resume never approves, messages typed during a build are queued, never wait for the page, Host and Origin checks, preview on its own origin.
- What the user sees in every phase, in plain words, including every reason a build can stop (budget, key, provider, a phase failing) and what they can do; the honest list at preview.
- The example-screen approval: what changing the look then unlocks.
- Preview in the browser and on the phone (QR; Android build; iPhone needs a paid account and registered phones), real phone screenshots, new native code needs a new build.
- Changes by chat end to end: intake, tap-and-comment (how screen and element ids reach the editor), one short question with 2 to 4 options, big features and agent 3 (not possible yet: say so), the impact analysis by code (from app model references, generated types, import graph, ids) with a worked example, the change plan, when the editor edits screens itself and when it hands them to screen workers in parallel, theme-wide changes on 60 screens, tests updated by the test writer, the change copy, all-or-nothing publish, the change log, versions and undo (what happens to data created after that version: ask), a new wish while a change runs, conflicting wishes, wishes that contradict the book, removing a screen and its links, demo data against user data, migrations before and after the backend. Include mermaid diagrams and at least four worked examples of different kinds of change.
- Observability: exact fields of build.jsonl and app.jsonl with example lines, fault reports, transcripts, screen ID and request ID traced from a tap to a server line, /debug page, activity table, React Native Grab and DevTools, how an AI debugs one problem step by step, what is never logged, disk growth and cleanup.
- Any other small detail or edge case in this area that is missing. Think hard.

Style: plain English, short sentences. Tables, mermaid diagrams, short JSON examples, numbered rules. No filler. Anything not verified is marked as a guess. Relative markdown links must resolve. About 250 to 450 lines.

Final report (under 250 words): decisions you think are wrong or incomplete, open questions, and requirements no chapter seems to cover.

## Follow-up 1

Update your chapter 8 for the changed decisions; re-read 00-decisions.md sections 1, 4, 9, 10 and 12. "group" (a worker's screens) against "journey" (book path); a copy is a local clone, not a worktree; app model changes only by named operations; the publish gate takes batches. Edit only your file. Reply in under 60 words.

Address this before completing your current task.

## Report 1

Written: `~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/08-user-experience-and-changes.md` (433 lines). Its link to `06-context-cache-models.md` resolves only once that chapter exists. Nothing else edited or committed.

**Decisions wrong or incomplete**
- Section 12 lists no chat log; I added `state/chat.jsonl`.
- `architecture.md` lets the editor write `tests/`; I barred tests of screens it edits.
- No rule for a change that fails after 3 tries; I hold it rather than placeholder a working screen.
- Data must be copied and upgraded at publish, with writes paused.
- Library requests must go to the operator, not the non-programming user.
- Also marked (new): paused after crash, `tap`/`req` IDs, `demo`/`user` row marks, two settings, version numbering.

**Open questions**
- Offer a "small version" of a big feature despite R11?
- Are wishes made mid-build queued until first preview acceptable?
- Restore to a pre-backend version is untested.
- One shared phone preview build or one per app? Apple review risk.
- Chapter 2 must keep each screen's behaviour text in the app model, or changes cannot update tests and workers.

**Requirements possibly uncovered** (chapters 2-6 and 9 were unwritten): user's own logo and photos (R3, later); who creates app name, icon and splash (R7); owner-provided material (R19).

## Report 2

Chapter 8 updated: group versus journey; local clones; named app-model operations; a change passes the batching gate alone, unsplit; data is copied only when its shape changes. Only the `06-context-cache-models.md` link is unresolved (unwritten). `add_field` and `batch` are names I invented.

