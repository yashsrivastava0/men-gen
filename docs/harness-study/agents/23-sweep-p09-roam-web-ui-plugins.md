# Sweep P09: Roam web UI plugins

Subagent `ad6801ae4f1de44ea`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P09 = Pi Roam's web-facing plugins and docs (transcript, chrome, layout, things, radius, host-bridge, canvas, html-widgets, home, auth, sign-in, onboarding, mentions, commands and the rest) plus the small desktop wrappers.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P09.tsv
Earlier chapters: pi-server.md. Our product is a web app where a person who is not technical watches screens get built, previews the app and asks for changes. Mine this slice for that: progress display, live transcript, questions to the user, previews of built things, undo, diffs.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P09.md and P09.tsv

## Report

P09 done. 854 files: 67 R, 47 S, 740 N (judged from name and head comment). No code run, no commits.
Files, in ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/: P09.md (111 lines), P09.tsv. Source paths below are under pi/apps/roam/plugins/.
Top findings:
1. The preview frame reports its own runtime errors, and they enter the model's prompt as untrusted data (html-widgets/frame.ts:36-40, worker.ts:348-383). Neither the earlier chapter nor the blueprint has this.
2. "Point and comment" (canvas/sends.ts:137, markdown-documents/sends.ts:205): the selection plus a note becomes an escaped, deduplicated user message. This is our change-by-chat on a screen element.
3. Progress: a run is one rolling line with step and failure counts, and calls have states "parked" and "interrupted" (transcript/cards.ts:77-92). blueprint.md:58 lacks both.
4. Questions come in two kinds: non-blocking with 2-10 choices or free text, and a blocking gate that survives restart (docs/recipes/rc-approvals/worker.ts:121-127).
5. Trap: a Stop arriving just after a run ended stops the next one (docs/sessions.md:158-159), so our Pause must be saved state. The slice has no diff view and no user-facing version list.
git status also shows an untracked harness-study/research/ folder, which is not mine; I left it alone.

