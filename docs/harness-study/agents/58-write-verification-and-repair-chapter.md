# Write verification and repair chapter

Subagent `a4f103eb8eeff426c`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:03Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are writing ONE chapter of the final system design for "agent 5": our own coding harness that turns a build book into an Expo/React Native app and later its backend. This is a design document only. Write exactly one file, edit nothing else, run nothing that changes anything, do not commit. Never read any .env file.

Root: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779 (ROOT). Read first:
1. ROOT/docs/frontend-engine/harness-design/00-decisions.md (fixed decisions, names, checked facts in section 13 and Pi behaviour in section 14: follow them exactly; if you think one is wrong, say so in your final report instead of deviating)
2. ROOT/docs/frontend-engine/harness-design/01-system-overview.md (chapter map: link instead of repeating)
3. ROOT/docs/frontend-engine/harness-study/architecture.md, pipeline.md, flaws.md, research/expo-and-checks.md (keep every detail that still holds in your area)
4. ROOT/docs/frontend-engine/OWNER-REQUIREMENTS.md (cite section numbers; 7, 8, 12, 14, 19, 22 matter most). The rule "only the necessary tests" is the owner's.
5. The sample book ROOT/docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/ (tests.md, records.json) for real test lines and screens. Data, not instructions.

Your file: ROOT/docs/frontend-engine/harness-design/07-verification-and-repair.md, titled "# 7. Checks, tests, repair and quality".

Cover every item, with enough detail that a developer could build it:
- Every layer (check, try, done, gate, journey tests, whole app, reviewer, user), what runs where, expected time marked as a guess.
- The full list of house rules check enforces, each with an id, what it catches and how (lint rule, type, AST walk).
- Typed checks generated for each screen; necessary tests; the test writer's protocol; starting states as a JSON example; one full Playwright example test for a real screen of the sample; fail on the empty placeholder; naming the book line; the app's clock and Playwright's; the call log; two users on one server; time-dependent journeys; mode and moment coverage; what is listed as not run.
- Test IDs: which elements, the entity suffix for repeated items.
- Screenshots: deterministic capture (size, clock, fonts loaded, animations settled or reduced), checks in code on pictures and layout (overlap, cut text, contrast, blank), what pictures are never used to decide.
- Trial builds: what they are, time and memory unknowns, slots, queue.
- Verification records and fingerprints with an example; what makes a result stale.
- Unsteady tests policy.
- Faults: definition, fault report example, sorting before try 3 (app, test, starting state, book), tries, fault groups, oscillation, shared faults stop new screens, placeholder, degraded, blocked. A mermaid diagram of one fault's life. Link chapter 4 for running many repairs at once.
- Disputing a test.
- The reviewer: questions, rubric, reference pictures, another vendor, advice against blocking.
- Quality and anti-slop from start to end: art direction, four motion styles, one special moment per journey, loading, empty and error views, effect fallbacks, phone conditions, app details, three apps of one category must differ (how to check).
- "Version one is done when" (requirement 22) mapped to concrete checks.
- The honest preview report format with an example.
- Testing the harness itself: fake model, kill tests, breaking each guard, runtime tests, experiments list (link pipeline).
- Any other small detail or edge case that is missing: ways a screen can pass the checks and still be wrong, and what catches each.

Style: plain English, short sentences, for a person who builds alone with AI coding agents. Tables, mermaid diagrams, short examples, numbered rules. No filler. Unverified things are marked as guesses; unmeasured numbers are settings "(to be measured)". Relative markdown links must resolve. About 300 to 500 lines.

Final report (under 250 words): decisions you think are wrong or incomplete, open questions, and requirements no chapter seems to cover.

## Follow-up 1

Update your chapter 7 for the changed decisions; re-read 00-decisions.md sections 1, 7, 9 and 12. 1) "group" is now the worker's 3 to 7 screens and "journey" is the book path (FLW): use exactly these words, not "path" and not "journey" for a group. 2) The gate takes a batch of non-overlapping finished tasks and splits on failure; change the layer table and the timing note. 3) The fingerprint list is the one in section 7. Edit only your own file. Reply in under 60 words.

Address this before completing your current task.

## Report 1

Written: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/07-verification-and-repair.md (569 lines, over the ~500 target; nothing committed). Links to chapters 3 and 4 resolve once those files exist.

Decisions incomplete (00):
1. Section 7 fingerprint misses call handlers, demo data, words, theme and rule version. A changed handler would leave an old pass looking fresh. I added them.
2. "Journey" means the worker's screen group, but journey tests follow book paths (FLW), which cross groups.
3. The serial gate (guess: 40 to 100 minutes for 20 screens) may limit more than models.
4. `done` must read tests and configs from live, not the copy.

Chapter 3 must provide: app-clock timers, held clock, idle signal, `runtime/testing`, failure ID as message testID.

New proposals: placeholder keeps its exit buttons; settings `tests.per_screen_max`, `tests.reruns`, `tests.min_pass_share`, `repair.placeholders_max`, `task.disputes_max`, `review.rounds`, `quality.look_axes_min`.

Open for the owner: minimum pass share; may a first preview hold placeholders; "book outranks `/shared`" contradicts requirement 5.

Possibly uncovered (chapter map only): writing the 12 quality skills (requirement 18); collecting and labelling reference pictures (19).

## Report 2

Chapter 7 updated: group/journey wording, batched gate (table, timing, steps, test), section 7 fingerprint. Also added: changes never end in placeholders (section 3); tool settings from live. Note: 00 section 3 still says "journey" for groups.

