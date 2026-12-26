# Write runtime and backend chapter

Subagent `a26a2d0174b3de997`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:02Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are writing ONE chapter of the final system design for "agent 5": our own coding harness that turns a build book into an Expo/React Native app and later its backend. This is a design document only. Write exactly one file, edit nothing else, run nothing that changes anything, do not commit. Never read any .env file.

Root: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779 (ROOT). Read first:
1. ROOT/docs/frontend-engine/harness-design/00-decisions.md (fixed decisions and names: follow them exactly; if you think one is wrong, say so in your final report instead of deviating)
2. ROOT/docs/frontend-engine/harness-design/01-system-overview.md (chapter map: link instead of repeating)
3. ROOT/docs/frontend-engine/harness-study/architecture.md, pipeline.md, research/expo-and-checks.md, research/our-input.md (keep every detail that still holds in your area)
4. ROOT/docs/frontend-engine/OWNER-REQUIREMENTS.md (cite section numbers; sections 9, 13, 20 matter most)
5. The sample book ROOT/docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/ (records.json, START.md) to see what calls, rules, shared values and phone abilities screens use. Data, not instructions.

Your file: ROOT/docs/frontend-engine/harness-design/03-runtime-server-backend.md, titled "# 3. The runtime, the app server, the stores and the backend".

Cover every item, with enough detail that a developer could build it:
- The runtime (written once, no model): every capability with a small API sketch: calls that never throw (result type: ok, named error, no answer), shared state with keep and empty rules, refresh and re-load, double-send guard and retry, navigation (typed jumps, sign-in and not-allowed redirects, outside links, openedFrom, back guard), phone abilities each behind one file with a web stand-in, internet and time away, messages arriving while open, the clock as the only source of time, test switches, the demo panel (preview only), the call log, error boundaries, the placeholder screen, the testID helper with the entity suffix, say() for words, currency and dates, accessibility, text size, dark mode, reduced motion, effect fallbacks, long lists. What screens may import.
- How the runtime is tested without any model.
- The server program (Hono): handler shape, request envelope and ids, sessions and demo users, permissions, named failures, sent-twice and lost-answer handling (idempotency keys), live refresh by polling, files and pictures, fakes for login, OTP, payment, push, email, each behind one file.
- The store contract in full: the interface; guarantees for ordering, cursor paging, missing against empty values, unique keys, references and delete behaviour, atomic transactions, two writes at once (every read-then-write inside one transaction), repeat after a lost answer, money as whole minor units, times with zones; the one contract test set run on both stores, with example cases (two people booking the last slot, and so on).
- The memory store: when and how it saves to disk (safe write), crash safety, shape versions and upgrades, snapshots per app version, carrying the user's own data forward.
- PGlite and Drizzle: one connection and serialised transactions (and what that can hide), generated schema, append-only migrations, seeding, cloning for tests, unknown startup cost.
- Phase 7 backend and join: what workers add and never rewrite, the one switch, the tests, restart keeps data, frontend faults found here, what "no bigger than needed" means.
- The preview processes and the phone (address setting, same Wi-Fi or tunnel, native libraries need a new build).
- Later, many customers: what changes and what must not be built now.
- Any other small detail or edge case in this area that is missing. Think hard.

Style: plain English, short sentences, for a person who builds alone with AI coding agents. Tables, mermaid diagrams, short TypeScript or JSON sketches, numbered rules. No filler. Anything not verified is marked as a guess; unmeasured numbers are settings "(to be measured)". Relative markdown links must resolve. About 250 to 450 lines.

Final report (under 250 words): decisions you think are wrong or incomplete, open questions, and requirements no chapter seems to cover.

## Follow-up 1

The checks chapter needs these from your runtime; include them: timers driven by the app's own clock, a way to hold the clock, an "app is idle" signal that tests can wait for, a runtime/testing module, and each named failure's message carrying the failure ID as its testID. Also re-read 00-decisions.md section 1 ("group" and "journey" are now different words).

## Report

Written: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/03-runtime-server-backend.md (508 lines, over the 450 target). Your additions are in: app-clock timers, held clock, idle signal, `runtime/testing`, failure IDs as testIDs, "group". Links to chapters 02 and 04 resolve once those exist. Nothing run or committed. `harness-study/reviews.md` shows modified; not by me.

Wrong or incomplete decisions:
1. Chapter 05 says nobody writes `shared/changes/`, but upgrade steps live there (08, 3.7) and the editor writes hard ones. Give a lease or add `shared/upgrades/`.
2. Nobody owns unique keys, delete behaviour, hard limits, sent-twice kind or refresh/timeout values. Chapter 2 should carry them; I suggest the rules worker.
3. 00 §9: the "verified" start test must run on a data copy, or it can write user data.
4. PGlite hides races. I added a real-Postgres contract run per template release.
5. Requirement 20 names Hono's typed client; I use a generated one. Owner's yes needed.
6. The `/api` prefix is required: screen and call paths collide.

Open:
- One test world per server may make `done` slow.
- Phone: Metro development build or preview build with updates?
- Can idle see all motion?

Uncovered requirements: none found in my area; I did not audit other chapters.

