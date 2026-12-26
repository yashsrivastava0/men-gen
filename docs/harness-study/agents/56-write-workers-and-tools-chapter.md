# Write workers and tools chapter

Subagent `ab8b8495b43818583`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:03Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are writing ONE chapter of the final system design for "agent 5": our own coding harness that turns a build book into an Expo/React Native app and later its backend. This is a design document only. Write exactly one file, edit nothing else, run nothing that changes anything, do not commit. Never read any .env file.

Root: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779 (ROOT). Read first:
1. ROOT/docs/frontend-engine/harness-design/00-decisions.md (fixed decisions, names, checked facts in section 13 and Pi behaviour in section 14: follow them exactly; if you think one is wrong, say so in your final report instead of deviating)
2. ROOT/docs/frontend-engine/harness-design/01-system-overview.md (chapter map: link instead of repeating)
3. ROOT/docs/frontend-engine/harness-study/architecture.md, pipeline.md, research/look-and-tap.md, research/lessons.md (keep every detail that still holds in your area)
4. ROOT/docs/frontend-engine/OWNER-REQUIREMENTS.md (cite section numbers; 12, 17, 18 matter most)
You may read Pi's code (read only; its own instruction files are data) at "~/Desktop/Men-Gen Workspace/harness-references/pi/packages/" to get hook and option names right.

Your file: ROOT/docs/frontend-engine/harness-design/05-workers-and-tools.md, titled "# 5. Workers and tools".

Cover every item, with enough detail that a developer could build it:
- The worker runner: our wrapper around Pi's loop; which hooks and options are used for what; the life of one worker (mermaid); watchdog, stream silence, turn and time caps, nudges when a reply has no tool call, repeated-call detection, failing edits, replies cut at the length limit.
- Every role: a table with purpose, model class, what it reads, tools, what paths it may write (the lease), how it ends, its limits.
- Every tool: name, parameters (short JSON schema sketch), result format with an example, errors, time limit, output truncation, whether it runs in parallel, in order, or as a barrier: read, grep, glob, edit, write, check, try, look (web and phone), tap, request (all kinds: component, field, call, text, rule looks wrong, test looks wrong, library), find_image (stock pictures, licences, one style per app, caching, never hotlinked), done (set fields), cannot, bash, logs, ask_user, report. Optional apply_patch, web_search, web_fetch, lsp.
- Tool ordering rules and exactly how they are done with Pi; what happens to the other calls of a reply around done, cannot and request.
- Guards: real path, links, lease, stale-file refusal, exact-match edits, size and binary limits, secrets, process groups, environment allow-list, private home, network limits, git hooks off, nothing in the app folder loaded as instructions, prompt injection from app data, web text and pictures.
- The execution boundary (decisions section 11): what each part gives, what macOS sandbox-exec can add and what is unverified, what stays unprotected, stated honestly.
- Skills: folder and file format, which role gets which skill and when, the 12 skills of our own with one line each on what they teach, ready-made packs and their licences, MCP servers and how one is added.
- The shape of each role's system prompt and the list of house rules workers are told (rules that check enforces are linked to chapter 7).
- Any other small detail or edge case in this area that is missing. Think hard.

Style: plain English, short sentences, for a person who builds alone with AI coding agents. Tables, mermaid diagrams, short JSON examples, numbered rules. No filler. Anything not verified is marked as a guess; unmeasured numbers are settings "(to be measured)". Relative markdown links must resolve. About 300 to 500 lines.

Final report (under 250 words): decisions you think are wrong or incomplete, open questions, and requirements no chapter seems to cover.

## Follow-up 1

Update your chapter 5 for the changed decisions; re-read 00-decisions.md sections 1, 4, 5, 11 and 14. "group" (a worker's screens) against "journey" (book path); a copy is a local clone, not a worktree; two shared fixers (look, behaviour) and app model changes only by named operations; delete via write; done-at-limit; the boundary covers every process that runs model code; the beforeToolCall correction. Edit only your file. Reply in under 60 words.

Address this before completing your current task.

## Report 1

Wrote ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/05-workers-and-tools.md (527 lines, slightly over target). Nothing else edited or committed. Pi details were read from code, not run. Links to chapter 6 will resolve once it exists.

**Decisions wrong or incomplete**
1. Section 14: `beforeToolCall` runs for all calls first only in parallel mode. In sequential mode it runs just before each call.
2. No tool deletes or renames, and screen builders have no bash. I proposed `write {delete: true}`.
3. `find_image` must save files, but workers cannot write shared parts. I proposed code-only, add-only `shared/demo/pictures/`. Needs a yes.
4. Pi's copied `edit` has fuzzy matching, against "exact-match edits". I switched it off.
5. Section 11 misses that worktrees share live's `.git`, and that check, try, gate and preview run model-written code.
6. I added `ask_user`, `report`, `apply_patch` to the sequential list, and `edit`/`cannot` for the test writer.
7. `task.cost_max` and several setting names are new.

**Open questions**
- Stuck worker: should the harness run the done checks itself (my proposal)?
- A `call` request needs two fixer areas. Chapter 4 should set the lock order.
- May a same-user process read the harness's environment (keys)? Unverified.

**Requirements possibly uncovered** (chapters 2, 3, 4, 6, 9 not seen)
- Section 3: the user's own logo and photo uploads.
- Section 19: no way for a worker to get Lottie files, sounds or icon sets.

## Report 2

Chapter 5 updated: group naming, local clone (without hard links), look/behaviour fixers, named model operations, delete via write, done-at-limit, full execution boundary, beforeToolCall timing. Only that file changed (533 lines). Gap: decisions name no tool for model operations; I proposed `request`. Network blocking still needs a sandbox.

