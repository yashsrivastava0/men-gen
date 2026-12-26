# 9. One build walked through, and how it can fail

Names and fixed decisions: [00-decisions.md](00-decisions.md). Chapter map: [01](01-system-overview.md). **A proposal; nothing is built or run.** Every duration, size and amount of money here is a guess. The sample is the stand-in book [Box by Box](../../spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/START.md), not a real run of agent 3. As page 00 section 9 says, there is **no separate done build**: `done` runs `check`, then the screen is judged in the batched gate.

## 9.1 The sample

20 screens, 46 calls, 99 rules, 30 components, 14 journeys, 652 test lines. Code makes five groups ([2.11](02-book-app-model-generators.md)):

| Group | Screens |
| --- | --- |
| G1 getting in | SCR-001 Welcome, 002 The code, 003 No move yet, 004 New move, 005 Invitation |
| G2 tasks | SCR-006 Tasks, 007 Task, 008 Write a task, 009 Change our move |
| G3 boxes | SCR-010 Boxes, 011 Box, 012 Write a box |
| G4 children | SCR-013 Children, 014 Child, 015 Write a child |
| G5 the move and me | SCR-016 Our move, 017 Invite the other parent, 018 Me, 019 My name, 020 Delete my account |

Examples: SCR-006, 007, 008. Hard screen, built alone after your yes: SCR-005 (17 parts, 9 failures, 6 modes).

## 9.2 One build, phase by phase

```mermaid
gantt
  title Box by Box, 6 seats and 2 trial slots, all times are guesses
  dateFormat HH:mm
  axisFormat %H:%M
  section Shared
  phase 0 check                          :p0, 00:00, 2m
  phase 1 skeleton                       :p1, after p0, 3m
  art director                           :a, after p1, 10m
  rules worker                           :r, after p1, 15m
  kit and gallery                        :k, after r, 30m
  call areas four at a time              :c, after r, 20m
  demo data                              :d, after r, 12m
  tests of the example screens           :t0, after c, 8m
  examples 006 007 008                   :e, after k, 45m
  your yes, no model calls for screens   :crit, y, after e, 10m
  hard screen 005 alone                  :h, after y, 20m
  section Screens
  test writer stays ahead                :tw, after y, 75m
  G1 001 to 004                          :g1, after h, 70m
  G2 009                                 :g2, after h, 18m
  G3 010 011 012 with one repair         :g3, after h, 75m
  G4 013 014 015                         :g4, after h, 55m
  G5 016 to 020                          :g5, after h, 90m
  section Whole app
  journeys, review, repairs              :w, after g5, 60m
  first preview                          :milestone, after w, 0m
```

About 4.5 hours plus your own time. Model money about USD 25 to 50 ([6.13](06-context-cache-models.md)). Both could be double.

| Phase | Runs side by side | In each model's context at the start (tokens) | You see |
| --- | --- | --- | --- |
| 0 | code, tiny test calls | a test picture and one test tool | "Checking your plan and this computer." |
| 1 | code only | no model | "Setting up." Empty screens you can click through |
| 2a | art director; rules worker | art: audience, look wishes, your reference pictures and rules (15-25k). Rules: 99 rules, shapes, types (20-30k) | "Choosing the look and writing your rules." |
| 2b | kit worker; data worker; up to 4 call workers over the areas tasks, boxes, me, move, children, auth, invitations | kit: 30 components, look, library sheet (25-35k). Each call worker: its own area only (15-25k) | "Building the pieces every screen uses." |
| 3 | one test writer; one strong example worker, screens one after another | test writer: screen sheets, **no code** (25-35k). Example: screen block, G2 message, sheet (45-60k) | "Making 3 example screens", then "Your turn" |
| 4 | 5 screen workers (one per group) and 1 test writer | screen worker: below (50-65k) | "Building your screens: 8 of 20 done." A tile for each |
| 5 | code; reviewers; fixers | reviewer: pictures, journey goals, no code (15-25k). Fixer: fault report, sheet, diff (25-40k) | "Checking the whole app", then the preview and the honest list |

### Phase 0 on this book

- **Check B3 fails:** the files do not match the stored hash. A stand-in book passes only with `intake.allow_unverified_hash`. A real book stops here.
- Warnings: label STAND-IN; no Verify report; two server errors with no own text (`SCR-005.join not_allowed`, `SCR-015.add_second child_name_exists`); 13 flags, five of them failures with no words (for example `SCR-008.save_new.not_in_move`).
- The country is not in the book. You are asked once, at phase 0.

### What the SCR-012 worker holds

| Part | For SCR-012 | Same bytes for | Tokens |
| --- | --- | --- | --- |
| tools | `read, grep, glob, edit, write, check, try, look, request, find_image, done, cannot` | all screen workers | 3-5k |
| system | app facts, routes, call signatures, types, look, kit signatures, library sheet, approved examples; then role, house rules and skills | all screen workers | 28-33k |
| group message | the box journey FLW-009; purpose and links of 010, 011, 012; calls and rules used by two or more of them | G3 | 8-19k |
| task message | sheet of SCR-012 (4 inputs, 5 buttons, 8 failures, modes new, change and gone, the `box_draft` value); its one folder; notes left by 010 and 011; shared changes | nobody | 8-15k |
| turns | replies, tool results, notes. Only added to | nobody | grows |

It does not see other screens' code, the call handlers' insides, the tests or the starting states. It gets the book's lines, and the failure output when a test fails.

### One screen from task to live

1. The test writer turns the sheet into starting states and necessary tests. Each must fail on the placeholder. They are published first.
2. The worker gets a copy and the folder `frontend/screens/SCR-012/`. It reads, writes, runs `check`, then `try` and `look` in a trial slot.
3. `done` runs `check`. The task joins the gate queue and uses no model.
4. The gate takes up to 5 finished tasks, builds them **once** on the newest live, and runs each screen's checks and tests side by side.
5. Passing tasks go committed, activated, verified, recorded. A failing one goes back to its worker. It is built alone first if another task in the batch could have caused the failure.

## 9.3 A shared change in mid-build

Assume the SCR-012 worker finds that the kit's `FootPlace` has no place to say why "Save box" is grey ("Choose a room."). The book names `FootPlace` on 13 screens.

```mermaid
sequenceDiagram
  participant W as worker SCR-012
  participant C as conductor
  participant F as look fixer
  participant G as gate
  participant X as worker SCR-014
  W->>C: request, a reason line on FootPlace
  Note over W,C: task waits, its seat goes to another task
  C->>F: all waiting component requests
  X->>X: model is replying, written against the old kit
  F->>G: optional prop added, nothing removed
  G->>G: goes alone, new shared revision
  G-->>C: recorded
  C->>W: answer with the new signature, copy updated
  C->>X: after all its tool results, copy updated, then the note
  C->>C: build live once, rerun tests of finished screens that import FootPlace
```

- The late reply of the SCR-014 worker runs as normal. It cannot write kit files, so it cannot undo the change. The gate judges its screen on the newest live.
- Finished screens that import `FootPlace` turn **stale**. Code builds live once and runs their tests again. A failure becomes a new fix task.
- A change like this costs one fixer conversation, one publication alone, and one recheck of up to 13 screens. One such change is cheap. Ten are not (9.7).

## 9.4 One screen through its three tries

Book line `SCR-012.t25`: box 14 is in the kitchen. "Hall" was sent, the app said "Not saved yet.", and that try then arrives late. The user picks "Cellar" and touches "Save box" once. Required: **two calls**. The first carries the old `save_key` and changes nothing. The second carries the cellar with a new one. Then SCR-011 opens once.

| Try | What the worker built | What the gate sees | Then |
| --- | --- | --- | --- |
| 1 | a new `save_key` on every touch. `check` passes: types are fine | one call, with a new key; the old one is gone | try 1 of 3. Fault report; back to the same conversation |
| 2 | keeps the key, opens SCR-011 after the first yes | one call instead of two; "Hall" still shows | try 2 of 3. Code cannot sort it by itself; the strong fixer reads the book line and sorts it as **app** |
| 3 | strong fixer, new conversation, same folder: after the yes it reads the box, sends what differs with a new key, then jumps | passes | published |

- A neighbour line such as `SCR-012.t22` may fail from the same mistake. It is another test, so another fault with its own count; the cap on failed `done` for one task still holds.
- Had the sort said **test** or **starting state**, the test writer would correct it and the tries would be given back. **Book** would become one short question to you.
- If try 3 failed: SCR-012 becomes a placeholder with one plain sentence and "Go to Boxes". Journey tests through it are **blocked**, not failed. The preview list says so.
- On Claude, each return from the gate may pay to write the conversation into the cache again, because the turn cache lives 5 minutes. If gate waits are usually longer (to be measured), the last mark lasts 1 hour.

## 9.5 A crash and the resume

The computer loses power in phase 4.

| At the crash | At restart |
| --- | --- |
| SCR-010 in a batch: live moved and activated, not verified | the start test runs on a copy of the data, then recorded |
| SCR-014 waiting in the gate queue | queued again |
| SCR-013 worker waiting for a model reply | back to `pending`; a new conversation over its kept copy. The call may be billed twice |
| SCR-016 reply saved, tools not run | the same. Nothing is replayed |
| test writer in the middle of a file write | temporary file deleted; old file whole |
| behaviour fixer at work | it starts again over its own copy; who asked goes back to `pending` |

Order: the operating system has already dropped the build lock. Kill leftover process groups (same process ID **and** start time). Remove stale git locks. Delete copies and trials no task owns. Reset `staging/`. Finish half publications. Rebuild leases from the task records. The build comes back **paused**: "I stopped unexpectedly." Nothing is spent until you press resume. Then the caches are cold, so one worker goes first again.

## 9.6 Two wishes after the first preview

### Small: "call the button Save this box"

1. The editor finds that "Save box" is two button words (`box_write.save_new`, `save_change`) and is quoted inside three other sentences, such as "Not saved yet. Touch “Save box” again."
2. One question: "Only the button, or everywhere the app names it?" (recommended: everywhere).
3. Five `word.set_text` operations. Code regenerates the words. **No screen worker.**
4. The test writer updates the tests that assert the old words (12 book test lines and one journey quote them; only the necessary ones exist as tests). They must fail on v1.
5. Stale screens are rechecked. The change goes through the gate alone. **v2**, with before and after, and Undo.

A one-word wish still needs a question, five texts and new test lines.

### Wide: "let us say which child a box belongs to"

```mermaid
sequenceDiagram
  participant U as you
  participant E as editor
  participant T as test writer
  participant A as worker boxes
  participant B as worker children
  participant G as gate
  U->>E: which child does a box belong to
  E-->>U: a child is taken out, what happens to its boxes
  U->>E: the boxes stay, without a child
  E->>E: change copy, add the field, calls, draft, demo rows
  E->>T: new sheets
  T-->>E: tests that fail on v2
  par one screen at a time
    E->>A: SCR-012 then 011 then 010
  and
    E->>B: SCR-014
  end
  E->>G: the whole change, all or nothing
  G-->>U: v3, what changed, undo
```

- Not "big" by the rule of [8.5](08-user-experience-and-changes.md): no new screen, no new kind of data, no new user.
- Code, not the editor, lists what is touched. SCR-015 (takes a child out) is rechecked even though its code may not change. Journeys FLW-009 and FLW-010 run again.
- At publish, writes pause ("Updating"), the current data is copied and upgraded. The new field is optional, so old boxes have no child and going back stays possible.
- Inside the change, each screen's `done` is judged on a build of the change copy, in a trial slot. The gate sees the finished change once.

## 9.7 The same design at 60 and 120 screens

A book above 60 screens cannot be made today (agent 3's limit, and `intake.screens_max`). The 120 column is a thought experiment.

| | 20 | 60 | 120 |
| --- | --- | --- | --- |
| groups | 5 | about 12 | about 24 |
| `workers.max` (test writers and fixers included) | 6 | 12 | 15 |
| screens really being written at once | 4 to 5 | about 10 | about 12 |
| money, at the same rate as 20 (guess) | USD 25-50 | 75-150 | 150-300 |

So "10 to 15 generating" needs at least that many groups with work. 15 screens at once would need more than 15 seats, because test writers and fixers count too.

**Minutes each resource must work, divided by its width** (all guesses; retries beyond the gate's 1.5 passes and rechecks not counted):

| Resource | Assumed per screen | 20 | 60 | 120 |
| --- | --- | --- | --- | --- |
| worker seats | 12 min of seat time | the longest group decides, about 75 | 72 | 120 |
| trial slots (2) | 6 slot-minutes: state loading, `try`, `look` | 60 | 180 | 360 |
| trial slots (bigger machine: 4, 4, 6) | the same | 30 | 90 | 120 |
| `check` runner (`checks.max` 2) | 5 checks of 30, 45, 60 seconds | 25 | 112 | 300 |
| gate (one lane) | 1.5 passes; batches of 5 in 4 min (5 at 120); 0.15 shared changes, each alone | 36 | 108 | 270 |

**What saturates first** (guess):

1. **20 to 25 screens: the number of groups.** More workers buy nothing.
2. **60 on a 16 GB Mac: trial slots,** then the `check` runner and the gate, close together.
3. **120:** on a 16 GB Mac trial slots, `check` and the gate are all 4 to 6 hours. With more trial slots and check runners, **the gate** is left: one serial lane that now does all the judging. More hardware does not widen it.
4. **The `check` runner** is missing from the capacity formula of [4.7](04-conductor-and-parallel-work.md). The type check covers the whole app, so it grows with size.
5. **Model limits:** 15 workers are about 60 requests a minute. A low token-per-minute tier binds before the machine does ([6.6](06-context-cache-models.md)).

**What else changes**

| Thing | At 60 and 120 |
| --- | --- |
| system block | routes, call signatures, types and kit signatures grow with the app. A screen's first request may go from 50-65k to 85-100k at 120. Above a set size the shared block is cut by group, so phase 0 never fails on size. That loses some of the cache |
| rechecks | cost = shared changes times finished screens that use them. Ten broad changes over 60 finished screens at 20 s each is 200 browser-minutes |
| theme wish | no screen code changes, but every result is stale and everything is re-run |
| app model | one file for each screen, so a change rewrites one small file |
| copies | up to 30 at once; watch the disk floor |
| money | the default build budget of USD 60 pauses the build |

## 9.8 How it can fail

| What can go wrong | How it is noticed | What happens | You see | Still unsolved |
| --- | --- | --- | --- | --- |
| book broken, partial, or not the approved one | phase 0 | build refused | what to fix | the sample's hash mismatch has no known cause |
| book contradicts itself or is unclear | `cannot`, fault sorting | that task waits | one short question | a contradiction nobody hits stays in |
| machine or template not ready | M checks | refused before money is spent | what is missing | phone tools are only a warning |
| key, credit or billing | error names | build pauses once | "The AI service refused us." | needs the operator |
| vendor down or rate limited | errors, breaker | wait, halve workers, backup, pause | "not answering" | the backup may be worse at the job |
| cache silently missing | cache reads in the ledger | logged, build goes on | nothing, only a higher bill | no automatic fix |
| conversation too long | budget check | new conversation from a handover | nothing | the worker's reasoning is lost |
| worker loops or never says `done` | repeat and stall counts | code runs the checks itself | tile stays "building" | money spent for nothing |
| screen fakes its behaviour | changed data and second ID checks, lint | fails in the gate | nothing | a fake nobody thought of |
| test writer writes a wrong test | dispute, sorting before try 3; a second model reads the money, rights and saved-data tests | corrected, tries returned | maybe a question | any other wrong test that the screen **passes** is invisible |
| book line never tested | tagging | listed "not run" | the count in the list | most lines are not run |
| unsteady test | two answers on one fingerprint | blocks if money, rights or saved data | listed | a real race may look like noise |
| two screens do not fit | journey tests | one fixer for both | fewer failures, or blocked | seams with no journey |
| shared change breaks finished screens | stale fingerprints, rechecks | fix tasks | tiles go back to "checking" | behaviour that no test covers |
| two shared needs fight | content returns, repeat failures | part frozen, strong fixer, else you | "Two screens need opposite things." | you must choose |
| a shared request times out | timer | screen uses a substitute | "degraded" | it stays degraded until you ask |
| two tasks fail only together | batch split | the later one is charged | nothing | it may be the earlier one's fault |
| check or gate cannot run | did-not-run | 2 retries, then blocked | the task named | |
| three tries used | counter | placeholder, or stop for shared parts | placeholder sentence | |
| crash, sleep, power | restart | recovery, paused | "I stopped unexpectedly." | a call billed twice |
| damaged state file | read fails | stop, never overwrite | "Our builder broke. Your app is safe." | repair by hand |
| model code leaves its folder | live compared with the record at the gate | build stops | builder broke | **without a sandbox it can read `.env` and use the internet** |
| text in the book, a picture or demo data gives orders | not reliably noticed | tools and folder limit the harm | maybe nothing | a bad file in its own folder, or worse through `bash` |
| budget used up | reservation fails | pause, all kept | amounts | a half-built app until raised |
| data upgrade fails | rehearsal, start test | old version and data kept | change not published | a lossy rewrite that passes its checks |
| wish understood wrongly | your eye | Undo, ask again | a new version you did not want | one question cannot catch every case |
| change fails its tries | checks | held, not published | what failed, your choices | |
| web preview fine, phone differs | only a phone run | fix by hand | **nothing until you try it** | keyboard, gestures, glass, haptics |
| the app looks like a template | reviewer, you | at most 2 review rounds | your own judgment | code cannot measure this |

## 9.9 What this design cannot promise

- **A correct app.** It proves the necessary tests and the typed checks. Everything else is listed as not run.
- **A beautiful app.** Your yes on three screens is the strongest tool. It does not judge the other 17.
- **A phone app that works like the preview.** Until a phone run, nothing about the phone is proven.
- **The same app twice**, a finishing time, or a cost. No speed or cost has been measured.
- **Safety from its own code** without a sandbox or container. Not for customers.
- **A fix for a bad book.** It follows the book, gaps included.
- **Big new features** (agent 3 cannot add to an approved book), real login or payment, or more than 60 screens.

Where it differs from your [requirements](../requirements/OWNER-REQUIREMENTS.md):

| You said | The design does |
| --- | --- |
| section 5: `/shared` wins over the book | the book wins, unless you asked for the change |
| section 6: one worker for each journey | one for each group of screens; a journey may cross groups |
| section 20: Hono's typed client | a generated client of our own, so calls never throw and keep the book's names |

## 9.10 The order of building

**Before any harness code** ([experiments](../analysis/pipeline.md#10-experiments-before-the-harness)):

| Do | Done when | Gates |
| --- | --- | --- |
| look test on a phone (experiment 0) | you say the look is there | everything |
| **hand test (0.5):** one agent writes tests for three form-heavy screens, another builds them from the blocks the harness would send, once with a fresh conversation for each screen and once with one conversation for all three. A thin throwaway stand-in serves their calls and test clock (proposal) | the three pass within 3 tries, you would ship them, a broken one fails, cost per screen written down | everything. If not, change the design |
| trial builds (1), type check time (3) | time and memory measured | steps 6 and 7, `trials.max`, `checks.max` |
| two base libraries on web and phone (2), test drivers (5) | one library chosen | steps 0 and 6, phone work |

**Then one step at a time.** Each ends with a test that runs without luck.

| # | Build | Done when |
| --- | --- | --- |
| 0 | runtime and template, memory store, server, test kit; no model | a hand-made 3-screen app passes with two users, a held clock, full reset, and survives a kill during a save |
| 1 | book reader and phase 0 | both sample books load; known warnings appear; an unknown key is refused with its place |
| 2 | app model, generators, skeleton | same bytes twice; every route opens ([2.9](02-book-app-model-generators.md)) |
| 3 | state files and conductor with a fake model | a kill at any write restarts to the same end |
| 4 | model port with Pi, ledger, one build cap | two payloads share their front bytes; a planted quota error pauses once |
| 5 | file tools, guards, `check`, first house rules | every guard broken on purpose stops it; known-bad screens fail |
| 6 | trial slot, `try`, `look` | two slots run a hand-written screen without colliding |
| 7 | gate with batches of one, publication states | kill after each state gives the same end |
| 8 | test writer and **one** screen worker | a sample screen passes tests it did not write; a broken one fails. **End of the first slice** |
| 9 | art director, rules, kit, calls, data, example approval | gallery passes your eye; every call failure has a test |
| 10 | tries, fault report, fixer, placeholder | a planted fault is fixed; an impossible one becomes a placeholder |
| 11 | three workers, leases, batches, split (experiments 4, 6) | a bad task in a batch is found and the rest publish; screens fit together |
| 12 | `request`, shared fixers, revisions, rechecks | the race test of [4.11](04-conductor-and-parallel-work.md) |
| 13 | warm and fan out, rate limiter, 6 seats and more | second worker reads 80% of the shared block; one burst halves once |
| 14 | web page: progress, preview, pause, honest list | a reload and a restart show the same state |
| 15 | whole-app checks, journey tests, reviewer | a planted seam fault is caught |
| 16 | changes by chat | the five wishes of 9.11 |
| 17 | backend and join | one test set passes on both stores; data survives a restart |
| 18 | phone builds | a QR install works on one Android and one iPhone |

**Not needed for the first slice**

| Chapter | Leave out until later |
| --- | --- |
| [2](02-book-app-model-generators.md) | asset catalogue, `find_image`, Verify input, added pieces of spec, most named operations |
| [3](03-runtime-server-backend.md) | PGlite store, backend and join, payment, push and social fakes, unused phone abilities, phone preview |
| [4](04-conductor-and-parallel-work.md) | batching and split, shared fixers, priorities and back-pressure, fan-out, rate halving, parallel repair, oscillation, change copies |
| [5](05-workers-and-tools.md) | reviewer, editor, backend roles; `bash`, `tap`, `logs`, `ask_user`, `report`; MCP, plugins, ready packs |
| [6](06-context-cache-models.md) | handover (cap the task instead), backup vendor, cache tuning |
| [7](07-verification-and-repair.md) | journey tests, whole-app phase, reviewer, disputes, unsteady reruns, three-app comparison |
| [8](08-user-experience-and-changes.md) | the whole web page and chat; a command line and the log files are enough |

Never leave out, even in the first slice: the folder lease, "did not run is not a pass", tests by another writer that fail on the placeholder first, the money cap and the ledger.

## 9.11 "Version one is done when"

The checks are in [7.21](07-verification-and-repair.md). This is the evidence to keep. **None of it exists today,** and no real book does either: the samples are stand-ins.

| Your words (requirement 22) | Evidence | Who judges | It could look done while |
| --- | --- | --- | --- |
| a real book of 20 to 25 screens becomes an app | intake report with no override; `verification.jsonl` with fresh results only; 0 placeholders and 0 degraded screens on journeys | code | many book lines are not run |
| every journey works | every journey test green on the published version; reviewer finishes each task; your tap-through notes | code, then you | a journey step has no test |
| five different change wishes land correctly | for a text, a colour, a new field, a changed rule, a removed or added screen: the change record, tests that failed before, v-numbers, one restore | code, then you | the wish was understood differently |
| the backend keeps its data after a restart | contract test set on both stores; rows read back after a clean stop and after a kill | code | only demo rows were checked |
| three apps of one category look different | the model comparison and the side-by-side pictures of home, detail and form | you | they differ in colour only |
| you, phone in hand, call it premium | a phone build on your own phone, and your yes in writing | only you | you judged the web preview |
