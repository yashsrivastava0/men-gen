# Critic: ways the pipeline breaks

Subagent `ab366572cce28392b`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T14:46Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are a hostile design reviewer. Your job is to break a proposed system, not to praise it. Read only: do not edit or create any file, and run nothing except read commands. Finish within about 8 minutes of work.

Context: "agent 5" is a planned coding harness that turns a build book into an Expo/React Native app with 4 to 6 model workers in parallel, then a backend. One solo builder with AI coding agents will build it. Nothing is built yet.

Read all of ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/architecture.md and pipeline.md in the same folder. The sweep reports in harness-study/sweep/*.md show how three open-source harnesses failed; grep them if you want evidence.

Task: find the concrete ways this design fails when it runs. Think about: deadlock and waiting (a screen waiting for a kit change), loops and cost that grows without limit, two writers or stale copies, the publish gate with one queue (throughput, ordering, revert when a later publish depends on an earlier one), crash and resume in the middle of publish, a change that spans many files, "done" being wrong, checks that cannot work as described, the model that reads a stale shared block, backend phase and data carried over from the preview, and complexity that a solo builder cannot finish (say what to cut from the first version).

Report at most 12 findings, most serious first, under 700 words in all. Each: the scenario step by step in one or two lines, what goes wrong, the smallest fix. Mark each as certain, likely or possible. No style comments.

## Report

Text review only: I read architecture.md, pipeline.md, parts of the research notes and requirements. Nothing was run.

**1. Shared logic is wrong, then locked** (certain)
What a call does is prose, so code cannot write the demo server's behaviour. Only 24 of 99 rules (9 of 105 in the other sample) have a testable formula. One worker writes `/shared`, "rule tests pass", it locks. A screen then hits a wrong rule, and no one may fix it. Fix: assign call behaviour explicitly, test each call, and allow serialized `/shared` fixes during phase 4.

**2. One shared fault is paid for once per screen** (certain; unbounded part likely)
A bad kit or demo call fails 20 screens. Each gets 3 tries plus a strong fixer, and phase 4 still passes with 20 placeholders. A changed error message is also a "new" fault. Fix: hard caps per screen (turns, checks, money); the same fault on 2 screens stops the line.

**3. A waiting screen has no way back** (likely)
Screen calls `request` and waits. No rule says who runs the kit change after lock, who resumes the screen, what happens on refusal, or whether its unpublished copy survives ("thrown away"). If the kit task needs a worker slot and waiting journeys hold them all, it deadlocks. Fix: v1 has no waiting: build a local component, log the request. Otherwise: reserved slot, timeout, one request per screen.

**4. Workers read stale kit** (certain as written)
A component is added. The shared block is frozen and the change is a "message", but each screen starts a fresh conversation, and the old work copy lacks the file. Workers re-request it or get "import does not exist". Fix: every screen message lists changes since phase start; refresh the copy before each screen and each change.

**5. Publish is not atomic** (certain)
Files move into the watched app one by one, then commit, then bundle. Metro sees half a change. A crash in between leaves uncommitted or broken files that a fresh copy does not have. Fix: commit and bundle in staging; the live tree only fast-forwards, and is reset to HEAD at start.

**6. Revert after a bad build** (likely)
Publish A adds something; B is checked on top; A's bundle fails and is reverted; B is now broken. With lazy routes, "build passed" may not even compile the new screen. Fix: hold the queue until that route is bundled, as in fix 5.

**7. "Done" is judged after the worker left** (likely)
Worker calls `done` and moves on; the conductor's check fails. "Tries 1 and 2 are the worker's", but its conversation is over, and the fixer has no write scope in the folder table. Meanwhile other publishes reload the app being checked. Fix: run screen checks inside `check`, before `done`, against a fixed snapshot.

**8. Some checks cannot work** (certain)
"Every button has an effect": buttons disabled until a form is filled, or shown only in a prose-defined mode, cannot be pressed by code. Good screens fail and burn tries, or get skipped and marked done. Jumps "land" on placeholders. Fix: per-button result "not checked", never counted as a try; recheck jumps in phase 5.

**9. Big changes do not fit the gate** (likely)
"Remove this screen": the gate lays the worker's files over the newest app, which cannot express deletions; the editor also touches generated files outside its folders. If it fails, the app model has already changed. Fix: publish a whole git diff, keep the app model in the same commit, undo only the latest version.

**10. Preview data cannot be carried over** (certain)
The user's actions are saved inside the app, in their browser or phone. The backend step runs on the harness machine; nothing exports them. Demo-server rules may also not fit real database transactions (possible). Fix: add an export action, or drop carry-over from v1; write rules as pure functions.

**11. The build is too big for one person** (likely)
The first slice already has generators, demo server, gate, conductor, three workers and a model port before anyone knows one screen comes out good.

Cut from v1:
- Parallel workers. Run one worker on one folder, with git commit on pass. This removes copies, staging, queue, kit requests and findings 3 to 7 almost entirely.
- The separate app model; read `records.json`.
- Fixer role, reviewer, journey cache blocks, transcript replay, backup models, progress page.
- Backend and chat edits until 20 real screens work.

Add copies and the gate only when measured build time hurts.

