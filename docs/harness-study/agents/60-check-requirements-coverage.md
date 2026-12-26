# Check requirements coverage

Subagent `a4153072d6238d59d`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:22Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are checking a system design against its requirements. Read only: edit nothing, never read any .env file.

Root: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/
Requirements: OWNER-REQUIREMENTS.md (all sections). Design: harness-design/00 to 08 (00-decisions.md wins over chapters).

Go through the requirements line by line, section by section, every bullet and table row. For each, decide: covered (where), partly, missing, or contradicted. Report ONLY partly, missing and contradicted, plus a list of every place where the design deliberately differs from the requirements (items marked (P) are proposals; the others are the owner's own words and matter most), each in one line with the chapter section and the smallest fix. Also list anything the design adds that the requirements rule out ("not now") or that looks larger than needed for one person building with AI agents.

Under 900 words, plain English, most important first.

## Report

**Verdict:** most of the page is covered. The main problems are a backend built earlier than you described, far more machinery than "only necessary" and "not now" allow, and a few real gaps. Read only, nothing edited. Root: `~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/`. 00-decisions.md changed while I was reading (00:53).

**A. Against the owner's own words**
1. §4, §5, §13: the API is written before the first preview, in `shared/calls`; `/backend` gets only database extras (00 §2, §12; 3.9). Fix: get an explicit yes, or move handlers to phase 7.
2. §20: the demo database is PGlite; the design adds a second, hand-made memory store, a store contract and a data move (3.6-3.9). Fix: PGlite from the start.
3. §9, §20: login is "pick a demo user, send its ID"; the design has tokens, refresh and sessions (3.2, 3.5). Fix: send the ID only.
4. §14 "only necessary": 17 typed checks per screen, a test writer, red-first, reruns (7.5-7.16). Fix: types, lint, opens with data/empty/error, buttons and links, journeys; written tests only for money and saved data.
5. §21 security and cost are "not now": money reservations, cost approvals, sandbox, tokens, Origin checks (4.15, 5.6, 6.13, 8.1). Fix: one build cap, no keys in child processes or logs.
6. §6 global context "every worker, word for word": only the same within one role (6.2-6.3). Fix: one common app text for all, or ask to mean screen workers.
7. §7 "only kit components": nothing stops a screen making its own from View/Text (5.8, 7.4). Fix: lint rule.
8. §7 motion on every screen, and transitions: only other animation is banned (HR-23); transitions are not designed. Fix: the kit's screen frame applies both.
9. §22 "the owner chooses" the harness to learn from: Pi is simply taken (00 §2). Fix: put the choice to the owner.
10. §20 stack missing: React Compiler, Bun/pnpm, EAS, Expo UI, Reacticx, charts (Victory pin), sonner-native, TrueSheet, keyboard-controller. Fix: a pinned template list.

**B. Other partly or missing**
- §12 "running": errors in the live preview never start a repair (4.13). Fix: open faults from `app.jsonl`.
- §10, §12: no step builds the Android preview APK or repairs a failed native build (3.10, 8.4).
- §15: app-side log lines have no way to reach the server (3.5); commits lack the screen ID (4.12).
- §7: only one layout per screen is kept, not "2 or 3" (2.5). Fix: keep all.
- §19: nothing can read screen recordings; the data worker cannot read `inputs/`, so real menus and prices never arrive (2.1 vs 5.2); component links are never copied into the kit; sounds need an audio library.
- §7: no step makes the icon and splash image files (2.12). Fix: code draws them.
- §23: the look test and build order are only in `harness-study/pipeline.md`.
- §5: Verify's report is not placed in `/spec`.

**C. Deliberate differences from proposals**
(`pipeline.md` §12 lists some for your yes; the design folder does not.)
- §6: one worker per journey becomes link-based groups with a fresh conversation per screen (2.11, 00 §6). This weakens your "different hands" reason. Fix: test one conversation per group.
- §6: kit and example workers differ; calls and data run beside the kit (5.2).
- §5: the book beats `/shared` (00 §2). Fix: what you approved wins.
- §6: the build waits for your yes on examples (8.3).
- §6: an extra "hard screen alone" step (4.4).
- §6: cache policy is decided now, not later (ch 6).
- §18: skills load in full, not by name (5.7).
- §11: a low-risk unclear wish is guessed, not asked (8.5).
- §11: offers a "small version" of a big feature without a spec (8.5). Fix: drop it.
- §12: too many placeholders stops the phase (4.13).
- §12: a failed change keeps the old version (8.5). Fine.
- §16: key or billing errors pause without trying the backup (6.12). Fix: try it if it is another vendor.
- §20: react-native-reusables is a fallback, not a gap filler (00 §2).
- §20: own client instead of Hono's (3.2); Playwright added (7.5).

**D. Larger than one person needs at first**
120-screen capacity (4.7), batch splitting and oscillation freezing (4.12-4.13), stale-result fingerprints (7.15), the reconnect protocol (8.1), and the contract tests for two stores (3.6). Fix: build only the runtime, one worker, then three (`pipeline.md` §11), and mark the rest "later". I did not count 15 workers as excess: the task background suggests you asked for 10 to 15, but the requirements still say 4 to 6.

**Also seen**
- Chapter 9 is linked (1.2, 4.18) but the file does not exist.
- 00 says `done` is judged in the gate; 5.3 and 7.2 still give it its own trial build.

