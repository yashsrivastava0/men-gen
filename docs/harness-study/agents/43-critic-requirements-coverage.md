# Critic: requirements coverage

Subagent `aaf53fa02e0889129`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T14:46Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are a critic. Your job is to find what is wrong or missing in a proposed design, not to praise it. Read only: do not edit or create any file. Finish within about 8 minutes of work.

Context: "agent 5" is a planned coding harness that turns a build book into an Expo/React Native app and then a backend. The owner is a solo builder who uses AI coding agents and wants plain, honest answers. Nothing is built yet.

Read all of these, under ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/ :
- OWNER-REQUIREMENTS.md (the requirements; this is the standard you judge against)
- harness-study/architecture.md and harness-study/pipeline.md (the proposal under attack)
- harness-study/research/lessons.md (only if useful)

Task: go through the requirements section by section, line by line. Report every requirement that the two proposal pages (a) do not cover, (b) contradict, or (c) cover only in name (no mechanism says how it happens). Also report anything the proposal adds that the requirements forbid or that the owner should be asked about because it changes what they said.

Report at most 15 findings, most serious first, under 700 words in all. Each finding: requirement section, what is missing or wrong, the smallest change to the proposal that fixes it. Say plainly if a section is fully covered. Do not invent requirements.

## Report

Verdict: the build-and-check machinery is well covered. What makes apps different, premium and usable on a phone is mostly missing.

1. **§8, different apps: no mechanism.** Nothing chooses navigation, layout, shapes, fonts or motion per app. Tabs are assumed ("tab bar and headers"; journeys split by bottom tab). Fix: an art-direction step that avoids earlier apps' choices, split by the book's journeys, and the three-app test.
2. **§1, §10, phone: absent.** No QR, Android preview build, iPhone preview app, real screenshots beside the web preview, Android/iOS bundle check, or §7 effect fallbacks. Fix: add a phone-preview part and these checks.
3. **§23, §19, §7, taste: dropped.** No look test before the harness. The reviewer gets no reference pictures or taste rules. Owner assets and the licence question have no place. Fix: look test as experiment 0; an inputs folder with a licence field, fed to reviewer and builders.
4. **§18, skills, MCP, plugins: absent** (MCP only listed as "later"). Fix: a skill loader (names first, content on demand), an MCP slot, and the 12 skills as work items.
5. **§11, changes after the backend: not covered.** No database migration or data survival. "Undo" reverses one change, not "go back to any version". Fix: versioned migrations and data snapshots; restore any version.
6. **§13, §5, source of truth: contradicted.** Backend input is the approved frontend code plus `/shared`; the proposal generates it from the new "app model" (from the book). That model is in no folder. Fix: keep it inside `/shared`, versioned; backend workers read the frontend.
7. **§5, §11: editor and fixer have no write rights** in the ownership table, while kit and rules are "locked". Theme or component changes cannot happen as written. Fix: add their rows and unlock rules.
8. **§12, endless loop possible.** A changed error message counts as a new fault with three new tries; "did-not-run" is uncapped. No after-three outcome for kit, rules or backend faults. Fix: a per-task cap, a did-not-run cap, and an outcome for each.
9. **§9, §13, fakes: missing.** No login, OTP, payment, push or email behind one swappable file each; no regular refreshing for live features. The demo-user switch is only a test switch. Fix: generate fake-service files, polling and a visible switcher.
10. **§15:** no request ID, activity table, `/debug` page, pino or React Native Grab, and no way for the frontend to write `app.jsonl`. Fix: add them.
11. **§7 checks have holes:** large screens, contrast, keyboard open, permission refused, loading state, motion (still pictures only), one special moment per journey. Name, icon, splash and locale are only listed as book gaps. Fix: add checks and name who makes each.
12. **§20:** no Uniwind unknown-class check; backend stack unnamed (including PGlite's one connection); Maestro silently replaced; "nothing installed during a build" leaves no new-library request. Fix: state each.
13. **Decisions to ask the owner about:**
    - Pi is already chosen, though §22 says compare the three and the owner chooses.
    - A fresh conversation per screen changes "one worker per journey".
    - The build now waits for a yes on the look.
    - The kit locks after the examples, not before.
    - The base library (HeroUI) is reopened.
    - Fixed books rerun with pass rates are evals, which §15 and §21 put off.
14. **§11, big new feature: name only.** "Goes back to agent 3", but there is no way to add a spec piece to read-only `/spec`, and a changed book marks tasks `blocked`. Fix: a spec-addendum format and merge step, listed as agent 3 work.
15. **§2, size:** no screen-limit setting. The shared block (18,000 to 21,000 tokens at 20 screens) carries all routes and calls, with no plan for 60 or 120. A tab with over 7 screens has no split rule. Fix: add the setting and split by area.

**Fully covered:** §4 (flow) and §14 (tests). §16 (models) is nearly complete; it only omits "pause if the backup also fails". §17 (tools) matches except that web search appears nowhere.

I read the four named files only, not `sweep/` or the other research pages, and edited nothing.

