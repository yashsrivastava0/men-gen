# Find cross-chapter contradictions

Subagent `af58426f910376f85`, general-purpose, model claude-sonnet-5-6, started 2026-12-26T19:22Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are checking that a multi-chapter system design agrees with itself. Read only: edit nothing, never read any .env file.

Folder: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/. 00-decisions.md is authoritative and was changed several times AFTER some chapters were written. Read it fully, carefully, then every chapter 01 to 08.

Find every place where a chapter disagrees with 00 or with another chapter in a way a developer would build wrongly. Check especially: group versus journey; copies are local clones; two shared fixers and app-model operations through the model_op tool (some chapters may say request); done is judged in the batched gate with NO separate done build (section 9; several chapters still describe a done build); test sources from live; publication states including rolled_back; fingerprint contents; tool lists and leases per role; folder and state file names; setting names (list any used in a chapter but absent from 00, or spelled two ways); timings and numbers; JSON field names that two chapters give differently; the app model as a folder of files; the OpenAI and Claude cache rules; silence limits; links to files or anchors that do not exist.

Report one line per problem: file, section or line number, what it says, what it must say. Group by file so one editor can apply them. No prose, no praise. Under 1,200 words; if there are more, keep the ones that would cause wrong code.

## Follow-up 1

Your role changes: you are now the editor of 04-conductor-and-parallel-work.md, 05-workers-and-tools.md and 06-context-cache-models.md (edit only these three; no commits, no other files). Re-read 00-decisions.md sections 5, 9 and 14 to 17: they now settle your findings and add rules A1-A14 and B1-B12. Apply to your three files every item of your list, every A and B rule that touches them, and keep each chapter consistent from top to bottom (tables, diagrams, pseudo-code, settings, the race experiment, capacity figures: done is now check plus the batched gate, so recompute them and say they are guesses). Fix text in place; do not add "changes" sections. Report under 150 words: what you could not apply.

Address this before completing your current task.

## Follow-up 2

00-decisions.md has a new section 18 (putting requirements back). Apply what touches 04, 05, 06: one app text block for every worker with role text after it (chapter 6); backup tried on key errors if another vendor (6.12); preview errors open faults (chapter 4); commits carry the screen ID; no token or session system in tools or roles.

## Follow-up 3

00-decisions.md section 19 settles more gaps; apply what touches 04, 05, 06 (when done returns; done inside a change; the hard screen and order between groups; long gate waits and the cache mark; shared block cut by group). Also 05 must say try 3 keeps the same copy.

## Report 1

Checked 00 to 08 in `~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/`; nothing edited. L = line number. All anchors resolve; only chapter 9 is a missing file.

**00-decisions.md (disagrees with itself or is silent)**
- L88: at a limit, checks run "on the copy" and the task is done → `check`, then the gate queue (§9).
- L121: gate re-tests only screens whose shared inputs changed → every screen task in the batch gets checks and tests (L119); splitting is for batch-wide failures only.
- L195: sequential list lacks `model_op, ask_user, report` → add.
- L147: tree shows only `app.json` → name the per-screen model files (§1).
- L163: no `state/blocks/` (06 L138 uses it) → add.
- §9: does not say how the gate judges a test-writer task → pass means red on the placeholder.
- §9: "trial slots only for try and look", but rechecks and journey tests also use trial builds (04 L493, 07 L32) → say so.
- L173: add or drop these, used but absent: `intake.screens_max, intake.file_max, intake.ready_ttl, intake.allow_unverified_hash, tests.ahead, machine.builds_max, queue.age_step_min, disk.free_min_gb, fanout.warm_timeout_s, fanout.stagger_s, rate.calm_s, outage.max_min, backpressure.gate_queue, tries.per_task, task.stall_s, request.timeout_min, pictures.max, write.max_bytes, stream.first_event_s, stream.silence_s, stream.silence_s_high_effort, context.margin, context.handovers_per_task, pictures.max_side_px, cache.life_front, cache.life_turns, cache.anchor_picture, retry.per_request, retry.first_wait_s, retry.max_wait_s, budget.warn_at, preview.wait_for_examples, change.editor_screens`.

**01-system-overview.md**
- L96: separate clean build and tests, then publish → `done` = `check` + queue; gate builds once, tests, returns failures.
- L59 (also 04 L772): links `09-walkthrough-and-failures.md`, which does not exist → write it or remove links and "9" references.

**02-book-app-model-generators.md**
- §2.5, L11, L288: one `app.json` holding `screens` → `shared/model/`: `app.json` plus one file per screen; write ban on `shared/model/**`.
- L288: operations travel inside `request` → `model_op` (art director, rules, shared fixers, editor); others use `request`.
- L296-297: validates a batch of operations together; `model_op` submits one → define batching, else `screen.add` plus its way in cannot pass.
- L304-316 "Who": "editor, fixer" → "editor, shared-fixer" (fixer has no `model_op`).

**03-runtime-server-backend.md**
- L427: upgrade step beside the change record → `shared/upgrades/`.

**04-conductor-and-parallel-work.md**
- L130, L207, L750: `workers.lanes_per_journey` → `lanes_per_group`.
- L731, L752: `gate.max_wait_s`; 00 has `gate.batch_wait_s` → one name, one meaning.
- L106, L497-531: separate `done` verification build → `check` on copy, queue; gate tests newest live plus changed files; failures return as `done`'s result. Rewrite the race experiment too.
- L136, L268-280, L303: `done` uses trial slots → remove; redo capacity figures.
- L216: a task being verified keeps its seat → frees it.
- L192: shared fixers outside `workers.max`; 06 L405 says it caps all → pick one.
- L446: `shared/model/app.json` → `shared/model/**`.
- L472, L715: request about a held folder refused at once → waits for that task, with a time limit (exempt the requester's own folder).
- L554, L563-569: tests only if shared inputs changed, any failure splits → test every screen task, publish passes, return failures, rebuild alone before counting a try if another task could be the cause.
- L557: start test on the running preview → on a copy of saved data.
- L556, L666, L702: no `rolled_back` → add state, event and recovery row.
- L575: a new picture makes a screen go alone → add-only pictures are not shared changes.
- L415: no git in a worker's copy, but L461 commits into the change copy and 05 L385 runs git there → one rule.
- L461: editor hands all listed screens to workers; 08 L244 has it edit 1-2 itself → align. Also state what judges each screen's `done` inside a change, since the gate only sees the whole change.
- L614 (try 3: same task and lease) against 05 L526 (new task, new copy) → pick one.

**05-workers-and-tools.md**
- L121, L122, L130, L132, L163-183, L338: no `model_op` → add to those four roles, tool table, sequential list.
- L287, L292: `request` kind `model`; "operations travel through request" → delete; `model_op`.
- L135: → `shared/model/**`. L132: editor leases all `shared/` → except `generated/, model/, changes/`.
- L67, L178, L235: `done` builds and judges the copy, 900 s → `check`, then gate; tests from live; gate wait not timed.
- L74: single 90 s silence limit → by reasoning level.
- L176: request wait 900 s; 04 `request.timeout_min` is 10 → one value.
- L235 with 07 L69: exceptions need an approved `request`, but no `exception` kind exists (L283-290) → add it and name the approver.

**06-context-cache-models.md**
- L376: shared-fixer `parallel: 3` → 2, one per area.
- L388, L391: rename `lanes_per_journey`, `max_wait_s` as above.
- L401 vs L386: `stall_s` 180 is under the 300 s high-effort silence limit → must exceed it.
- L380 `backend ... pictures: no`, but 05 gives backend `look` → align.
- L479 (also 08 L364): `"phase":4` → string, as 04 L44 (phases 2a, 2b).
- L512: restart always starts a new conversation; 04 L652 replays fixer and editor → one rule.

**07-verification-and-repair.md**
- L30, L133: done = clean trial of own copy → judged in the gate on newest live plus changed files.
- L41: "journey worker" → "screen worker".
- L320, L323: `done` builds and is queued in trials → delete.
- L329: gate as 04 L554 → fix the same way; add `rolled_back`.
- L336: `"layer":"done"` → `"gate"`.

**08-user-experience-and-changes.md**
- L53: pause lets "running screens finish" → each worker finishes its turn; gate finishes its batch.
- L234: `{"op":"add_field",…,"optional":true}` → 02's `field.add` with `field:{name,type,required}` and `why`.
- L252-258: a change's new tests are unpublished, but 00 says tests come from live → for changes, take the test writer's commit in the change copy and publish it with the change.
- L286: → `shared/upgrades/`.
- L296: `shared/changes/` holds user wishes that outrank the book; 04 L478-484 puts shared-fixer notes there with other fields → separate folders, or a `kind` field so only wishes outrank.
- L336-341: screen workers send to the gate → to the change copy.
- L361: `did_not_run` → `did-not-run`.

No conflicts found in the OpenAI and Claude cache rules.

## Report 2

Applied your list, A1-A14, B1-B12 and sections 17-19 in ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-design/: 04-conductor-and-parallel-work.md, 05-workers-and-tools.md, 06-context-cache-models.md. No commits. Links and table shapes check out.

Not settled:
- Section 17's `workers.max` list omits art-director, rules, data and backend workers. Chapter 4 repeats it, so whether they count is open.

Confirm these judgment calls:
- Claude's first cache mark moved from the tool list to the end of the app block; section 14 only mentions adding a fourth. Without the move, roles don't share the app block.
- Capacity now uses chapter 9's guesses: two trial slots limit a 60-screen build (about 20 screens an hour).
- Added a `test-compare` job to settings.yaml for B9.

