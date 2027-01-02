# 4. The conductor and parallel work

Names and fixed decisions: [00-decisions.md](00-decisions.md). The whole system: [01-system-overview.md](01-system-overview.md). **A proposal; nothing is built.** Numbers marked "(to be measured)" and the defaults in 4.18 are guesses held in settings. A **group** is the 3 to 7 screens one screen worker takes; a **journey** is a path in the book and may cross groups. The first build is a smaller slice ([00-decisions.md](00-decisions.md), section 16): one screen at a time through the gate, then three workers; gate batches, back-pressure, two lanes, the oscillation detector and more than 6 workers come only when measured need says so.

## 4.1 The conductor

The conductor is plain code in the harness process. It decides who works, when, on which files, and when to stop.

| It does | It never does |
| --- | --- |
| creates tasks from the plan, requests, faults, preview errors and user wishes | write app code |
| grants leases, seats and trial slots; runs the queues | call a model itself |
| starts, stops and restarts workers | read a model's prose to decide an outcome (only typed tool arguments and check results count) |
| applies named model operations; runs the publish gate | change `live/` except through the gate |
| counts tries, money and time; pauses, resumes, recovers | wait for the web page before going on |
| saves state, then announces events | repeat a paid call, commit or install whose outcome is unknown: it looks first |

**One lock for each build.** `state/lock` is held with an operating-system file lock, which the kernel drops when the process dies. Node has none built in, so a small native module is needed (to be chosen; tested by killing the holder). A lock made of a folder, a process ID and an age is not used: a live owner can lose it. No lock, no start. Command-line actions (`status`, `pause`, `stop`) talk to the running conductor; they never write `state/`. A second, machine-wide lock allows one build at a time on a small computer (`machine.builds_max`, 1).

**Pure decisions from state.**

```mermaid
flowchart LR
  IN["inbox: results, user actions, ticks"] --> AP["apply: change state, save"]
  AP --> DE["decide from state and time"]
  DE --> AC[actions]
  AC --> EF["effects: workers, trials, gate, git"]
  EF --> IN
```

1. One inbox. One input is applied at a time, so no two state changes ever interleave.
2. `decide` reads no file, no clock and no random number. Time is passed in. So a fake model and a fake clock can test every race in this chapter for free.
3. State is saved before an effect starts and before an event is sent.
4. Every effect carries its task ID and **attempt number**. A result from an old attempt is logged and dropped.
5. Slow work (git, builds, hashing) runs outside the event loop, so timers keep firing.

## 4.2 The task record

One file, `state/tasks/<id>.json`, written as temp file, flush to disk, rename.

```json
{
  "id": "tsk_01JB4Q7Z", "build": "bld_01JB4M2A",
  "kind": "screen", "role": "screen", "phase": "4",
  "screen": "SCR-011", "group": "G3",
  "status": "running", "step": "editing", "attempt": 1,
  "priority": 3, "depends_on": ["tsk_01JB4Q1T"],
  "lease": ["frontend/screens/SCR-011/"],
  "copy": "work/tsk_01JB4Q7Z/",
  "files": ["frontend/screens/SCR-011/Screen.tsx"],
  "base_commit": "9f1c2ab", "base_revision": 12, "seen_revision": 14,
  "waiting_on": null,
  "conversations": ["cnv_01JB4QA1"],
  "tries": { "flt_01JB4QF3": 1 },
  "done_failures": 1, "restarts": 0,
  "used": { "turns": 14, "active_ms": 412000, "cost_micro_usd": 391000 },
  "degraded": [],
  "versions": { "harness": "0.3.0", "book": "sha256:77ae", "runtime": "7" },
  "outcome": null,
  "created": "2026-12-27T10:02:11Z", "updated": "2026-12-27T10:09:03Z"
}
```

`files` is the recorded list of what the task's own tools wrote or deleted, plus the pictures code saved for it. Only that list is ever published.

## 4.3 The state machine

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> running: scheduler starts it
  pending --> blocked: dependency or version
  running --> waiting: request or shared fault
  waiting --> running: answer arrived
  running --> publishing: check passed or placeholder written
  publishing --> running: the gate sends a failure back
  publishing --> done: recorded
  publishing --> placeholder: placeholder recorded
  publishing --> blocked: gate cannot run
  running --> needs_user: cannot or unclear book
  needs_user --> pending: answered
  needs_user --> publishing: skip this screen
  running --> pending: crash, stall or stop
  waiting --> pending: crash
  running --> failed: no stand-in possible
  running --> blocked: did not run or 5 restarts
  blocked --> pending: unblocked
  blocked --> publishing: user picks a placeholder
  pending --> cancelled
  running --> cancelled
  waiting --> cancelled
  publishing --> cancelled: before commit only
  needs_user --> cancelled
  blocked --> cancelled
  done --> [*]
  placeholder --> [*]
  failed --> [*]
  cancelled --> [*]
```

`done`, `placeholder`, `failed` and `cancelled` are final. Another go is a **new** task with `retry_of`; when the old one was blocked because something did not run, it goes on in the old copy. Every final state releases its lease, and so does `blocked`, which gets it again when it goes back to work.

| From | To | When | Caused by |
| --- | --- | --- | --- |
| none | pending | from the plan, a request, a failed recheck or journey test, an error from the preview, a user wish | conductor |
| pending | running | dependencies met; seat, lease and budget granted | scheduler |
| pending | blocked | a needed task failed; harness, book or runtime changed; an input is missing | conductor |
| running | waiting | `request`; or its check fails inside a shared file | worker's call, or conductor |
| waiting | running | change made, refused or timed out (a seat is needed only for the next model call) | conductor |
| running | publishing | `done`: `check` passed, so the task joins the gate queue. For a screen at a limit or stall without `done`, code runs `check` **once** and, if it passes, queues it as if `done` had been called. Kit, rules, calls and data tasks need no stub left and every listed item changed | code |
| running | publishing | tries used: code writes a placeholder screen with one plain sentence and its way-out buttons | conductor |
| publishing | done, placeholder | publication `recorded`; lease released | gate |
| publishing | running | a conflict, a check or test of this task failing in the gate (a try is counted), or a rollback; the same conversation gets it as the result of `done` | gate |
| publishing | blocked | a gate check did not run after 2 retries, or the machine failed three times in a row while publishing (a missing starting state goes back to the test writer instead) | gate |
| running | needs_user | `ask_user`; `cannot`; a safety refusal on the backup model too; the failure sorted as "book wrong or unclear" | worker or conductor |
| needs_user | pending | the user answered; a new conversation gets the answer | user |
| needs_user | publishing | the user says skip | user |
| running, waiting | pending | process crash, lost worker, a silent stream that would not recover (`restarts` rises), or the user's stop (it does not) | conductor |
| running | failed | tries used and nothing can stand in (kit, calls, rules, data, backend, a change) | conductor |
| running | blocked | a check did not run after 2 retries; a harness fault; 5 restarts with no progress | conductor |
| blocked | pending | the cause is removed, or the user says try again | user or conductor |
| blocked | publishing | the user says leave this screen as a placeholder | user |
| any non-final | cancelled | cancel by the user; a newer change replaces it; in `publishing` only before the commit | user or conductor |

A gap in the book is listed and never blocks. Every stop offers the user a way out: try again, leave this screen as a placeholder, or stop.

**A screen that opens is never thrown away for its own tests.** When its worker gives up or its tries are used up, and the checks and the start test pass: (1) work the gate has not seen goes there as it stands; (2) the failing tests go to the judge by themselves, once, with the worker's words; (3) a changed test is run over the same files without a model, otherwise one last strong try hears the answer; (4) then the best try so far is published if more than half of its tests pass. Those that fail are named in `status`, the report, the page and `eval`, never count as passed, and are taken up once more by the strong model in phase 5. If half or fewer pass, a person is asked. A placeholder is for a screen of which no try opened; `--answers yes` takes "Try again" once before it leaves one. A placeholder is tried once more when a screen it leads to has been published since.

A user's change that still fails after its tries is **not published**: the working version stays and the user is told in plain words. A working screen is never turned into a placeholder by a change ([chapter 8](08-user-experience-and-changes.md)).

The screen tile shows plain words ([requirement 6](../requirements/OWNER-REQUIREMENTS.md)): waiting, writing tests, building, checking, publishing, done, placeholder, needs you, blocked.

## 4.4 Queues, priorities, fairness, dependencies

All queues are views of the task table or of saved requests. None lives only in memory.

| Queue | Holds | Served by | Order | Cap |
| --- | --- | --- | --- | --- |
| screen | screen tasks, by group | a worker seat | priority, group turn, place in group | `workers.max`, `workers.lanes_per_group` |
| test writer | tests and starting states for one screen or call area | a seat | inherited priority; at most `tests.ahead` screens ahead in each group | `workers.max` |
| call | call areas, demo data, kit (phase 2b) | a seat | priority | `workers.max` |
| fixer | fault tasks, at most one open for each screen | a seat | shared first, then screens others wait for | `workers.max` |
| review | review tasks; at the end one look at all screens side by side | a seat | last | `workers.max` |
| check | `check` calls and every `bash` command (types, lint and builds cost memory) | check runner | shared fixer first, then arrival | `checks.max` |
| trial | `try`, `look`, rechecks, journey tests, and `done` inside a change (otherwise a screen's `done` uses the gate's build) | a trial slot | shared fixer, `done` inside a change, `try` and `look`, rechecks and journeys; a task's newer request replaces its queued one; cancelled tasks' requests are dropped | `trials.max` |
| model operations | `model_op` calls, and field and text requests | code, no model | arrival, one at a time | 1 |
| shared fixer, look | component requests, exceptions to look rules | that fixer | all waiting requests at once | 1 |
| shared fixer, behaviour | call, rule and demo data requests, exceptions to behaviour rules | that fixer | the same | 1 |
| gate | finished work: a screen's `done` is judged here | the one gate, a batch at a time | model and shared changes first, each alone; then arrival | `gate.batch_max` |
| phone | phone pictures | one simulator | arrival | 1 |

**Priority** (lower number first):

| Level | What |
| --- | --- |
| 0 | a shared fault |
| 1 | a request a worker waits on, a disputed test included |
| 2 | screens others wait for: example screens, the hard screen, the next screen of an idle group |
| 3 | other screens, call tasks, their fixers |
| 4 | tests |
| 5 | reviews |

1. **Resume before start.** A task that already holds a lease and needs a seat goes before any new task. This keeps work in progress low.
2. **Priority is inherited.** A test task gets the level of the screen that waits for it. Without this, level 4 tests would block level 2 screens.
3. **Groups take turns.** Among equal levels, the group that started a screen longest ago goes first. Between groups that have waited equally long (all of them at the start): screens that others wait for, then the main journey's group, then the book's order.
4. **Age raises priority** by one level for each `queue.age_step_min` of waiting. Nothing starves.

**Dependencies** (built by code, all pointing one way, so there is no cycle):

| Task | Waits for |
| --- | --- |
| art direction; rules (phase 2a) | the skeleton. They are two tasks side by side |
| kit; calls; demo data | art direction and rules; call workers also for their call tests, which are *waiting* (they neither pass nor block) until the code exists |
| example screens | kit, calls, data, their tests; the first one is made alone, the others read its file and may then be written side by side |
| hard screen: code picks the screen, outside the examples, with the most parts, buttons and calls | the user's yes on the examples; one run of the kit and the examples on a real phone (if that is not possible, the preview says "never run on a phone"); its tests |
| any other screen | the hard screen passed (if it cannot, the phase stops); its own tests published |
| journey test | every screen on that journey, in any group, published or placeholder. One journey of each group runs with motion on, and each special moment is recorded for the user |
| whole-app checks | every screen task final, gate queue empty, shared fixers idle |

A screen never waits for the screens it opens: every route exists from phase 1. Test tasks of the other screens run while the examples are made and while the user looks at them.

## 4.5 The scheduling algorithm

Runs after every input and once a second.

```text
decide(state, now):
  if build.stopping: return abort actions
  if build.paused:   return drain actions            # finish turns and the gate's batch, start nothing

  # 1. serial and scarce resources first
  if gate is idle and batch_ready(gate_queue, now): publish(next_batch(gate_queue))
      # ready: a full batch, a task that goes alone, or the oldest has waited gate.batch_wait_s
  apply_waiting_model_operations()                   # code, no model; each result goes to the gate alone
  for area in [behaviour, look]:
      if requests[area] and no fixer in area:
          start shared_fixer(area, ALL requests[area])        # leases what is free in its area (4.11)
  while checks_running < checks.max and check_queue:  run(pick(check_queue))    # check and bash
  while trials_running < trials.max and trial_queue and memory_ok(trial):
      run(pick(trial_queue))                         # try, look, rechecks, journeys, done in a change

  # 2. seats
  seats = workers.max - count(counted workers making model calls)
  for t in tasks with an answer or a gate failure to read, by priority:  resume(t) when a seat is free

  # 3. new tasks
  if phase gate is closed: return
  slow = len(trial_queue)     > backpressure.trial_queue
      or len(shared_requests) > backpressure.fixer_queue
      or len(gate_queue)      > backpressure.gate_queue
      or an open fault in a shared file seen on two screens
  for t in sort(pending, key = (effective_priority, group_turn, group_order, place, id)):
      if seats == 0 and t takes a seat: break
      answers = t answers a waiting task                      # test dispute and the like
      if not answers and open_tasks >= 2 * workers.max: continue    # needs_user not counted
      if t.kind == screen and (slow or (examples_not_approved and not t.example)): continue
      if not dependencies_met(t): continue
      if t.screen and group_running(t.group) >= workers.lanes_per_group: continue
      if not lease_free(t.lease): continue
      if not warm_allows(model_of(t)): continue
      if not limiter_has_room(model_of(t)): continue
      if not budget_can_reserve(first_request(t)):
          if money is held for calls in flight: continue      # wait for them to settle
          pause_build("budget"); break
      grant_lease(t); set running; save; start(t); if t takes a seat: seats -= 1
```

- **Who takes a seat.** Every worker that is calling a model counts against `workers.max`, except the shared fixers and the editor, so an answer can always start.
- **Waiting uses no seat.** A task waiting for `done`, the gate or an answer uses no model and does not count against `workers.max`. At most twice `workers.max` tasks are open; the queue limits give the back-pressure.
- **Machine.** Before a trial, check or shell command starts, the system's memory pressure is read. On macOS `os.freemem()` is not used: it counts little more than free pages (to be checked). Under warning pressure nothing new starts; under critical pressure the build pauses. Running work is not killed.
- **CPU.** Each bundler gets `maxWorkers = cores / (trials.max + 1)`. Worker shells and builds run at low priority (`taskpolicy -c utility` on macOS).
- **Model-written code never runs inside the harness process.** Unit tests in `check`, trials, the gate's start test, the preview server and shells are child processes inside the boundary of [decisions](00-decisions.md) section 11 ([chapter 5](05-workers-and-tools.md)).
- **Tool time limits are ours** (the loop library has none). Each tool runs against its own timer and its process group is killed. **The timer starts when the tool starts working**, not while it waits in a queue; otherwise a loaded machine makes false time-outs.

## 4.6 Groups, affinity and lanes

- One task for each screen. A group shares one group block ([chapter 6](06-context-cache-models.md)). Each screen is in exactly one group. A screen holds its group's lane until it is recorded or ends, though its seat is free while it waits in the gate.
- **One screen of a group at a time.** The next one gets the handover notes of the earlier ones. So: screen workers ≤ number of groups.
- A screen that is `needs_user`, `blocked` or a placeholder does not stop its group. The next screen starts and its note says what is missing.
- **Groups that write the same shared value** (the book's `shared.written_by`, for example the cart). The **first writer** of each value, in the planned build order, is built before the other writers start. Its note says how it writes. After that they may run side by side: the shape is generated and the runtime enforces when the value is kept and emptied. These edges only go from an earlier to a later place in one global order, which keeps each group's own order, so they cannot form a cycle. If the first writer is `needs_user`, `blocked` or a placeholder, the next writer takes its place. Values the runtime writes itself (who is signed in) are not counted.
- **Lanes.** 1 by default. A value of 2 would allow two screens of one group at once only if code shows that neither opens the other and neither reads what the other writes.

**The experiment that could allow two lanes.** Same book, same models, three runs each way.

| Measure | Allow 2 lanes only if |
| --- | --- |
| journey tests failing on first run | no higher than with 1 lane |
| consistency faults found by a person tapping through | no higher |
| duplicate or clashing `request`s | no higher by more than 10% |
| wall time of phase 4 | at least 25% lower, or it is not worth it |

## 4.7 Scaling: 6 workers, then 10 to 15

Sizes are those of [requirement 2](../requirements/OWNER-REQUIREMENTS.md). Groups average about 5 screens. A book above 60 screens cannot be made yet (agent 3's limit).

| Screens | Groups | Most screen workers (1 lane) | `workers.max` | `trials.max`, 16 GB Mac | `trials.max`, larger machine |
| --- | --- | --- | --- | --- | --- |
| 20 to 25 | 4 to 6 | 4 to 6 | 6 | 2 | 3 |
| 40 | about 8 | 8 | 10 | 2 | 4 |
| 60 | 10 to 14 | 10 to 14 | 12 | 2 | 4 to 6 |
| 120 | 20 to 28 | 15 (the cap) | 15 | 2 (poor) | 6 or more |

Plain fact: **10 to 15 screens are written at once only when the app has 10 to 15 groups.** Below that the other seats go to test writers (which run far ahead), call workers, reviewers and fixers.

### Capacity formula

```text
screens per hour = the smallest of
  seats:        screen seats / t_seat       screen seats = workers.max - seats used by other roles
  group lanes:  groups x lanes / t_screen
  trial slots:  trials.max / t_try                       (try and look; done uses no slot)
  gate:         screens per batch / t_batch              (at most gate.batch_max)
  model limit:  allowed tokens per minute / tokens per screen (the same for requests)
  shared fixer: batch size / (requests per screen x t_fix), for the busier area

phase 4 time = max( screens / throughput , longest group x t_screen )
```

| Guess (all to be measured; the same as [chapter 9](09-walkthrough-and-failures.md)) | Value |
| --- | --- |
| `t_seat`, the time a screen worker holds a seat (model calls, `check`, `try`) | 12 min |
| `t_screen`, one screen from start to recorded, gate wait included | 18 min |
| `t_try`, trial slot time for one screen (loading states, `try`, `look`) | 6 min |
| `t_batch`, one gate batch of 5: one build, then every screen's checks and tests side by side | 4 min |
| gate passes for each screen, retries included | 1.5 |
| model input for one screen (mostly cache reads); output | 0.6M tokens; 40k |
| shared requests per screen; `t_fix` for one fixer batch | 0.3; 3 min |

| Case | Seats give | Lanes give | Trials give | Gate gives, full batches | Screens per hour |
| --- | --- | --- | --- | --- | --- |
| 20 screens, 5 groups, 5 screen seats, 2 slots | 25 | 17 | 20 | 50 | about 17 |
| 60 screens, 12 groups, 5 screen seats, 2 slots | 25 | 40 | 20 | 50 | about 20 |
| 60 screens, 12 groups, 10 screen seats, 2 slots | 50 | 40 | 20 | 50 | **about 20** |
| 60 screens, 12 groups, 10 screen seats, 4 slots | 50 | 40 | 40 | 50 | **about 40** |
| for comparison: a gate that took one screen at a time (3 min) | | | | 13 | the gate would limit |

So, on these guesses, at 20 to 25 screens the number of groups limits, and at 60 on a 16 GB Mac the two trial slots do: more seats buy nothing until there are more slots. The gate keeps up only while it batches. Measure one gate batch and one `try` before more than 6 workers are promised.

### Memory, disk, ports

| On a 16 GB Mac (all to be measured) | GB |
| --- | --- |
| macOS and the user's own programs | 5 |
| harness with 15 conversations | 1 |
| preview and its server | 1 |
| **the gate's build, start test and screen tests, always kept free** | 2 |
| headless browser (one, with a context for each trial) | 1 |
| 2 trials at 2 each, 2 checks at 1 each | 6 |
| iOS simulator, if open (then `trials.max` and `checks.max` are 1) | 3 |

- **Disk.** A copy is a shallow clone (source and demo pictures, tens of MB) plus its build (about 50 MB). Libraries are linked, not copied. At most 2 × `workers.max` copies of open tasks exist. Below `disk.free_min_gb` no new copy is made.
- **Ports.** A trial server binds port 0 and reads the port back; never "find a free one, then bind". The preview has one fixed port from the settings. Port 5432 and this repository's Postgres are never used.
- **File handles.** Phase 0 checks the open-file limit (`ulimit -n`) and stops with a message if it is low.

### When something is full

| Full | Sign | Response |
| --- | --- | --- |
| groups | free seats, no ready screen | seats go to tests, reviews, fixers |
| trial slots | wait longer than one build | stop new screens; `try` reuses a build whose files did not change; one build for many rechecks; lower `workers.max` |
| gate | queue past `backpressure.gate_queue` | look at why batches split or go alone and which tests are slow; raise `gate.batch_max` |
| shared fixer | requests over the limit | stop new screens; batch; if one component is asked for again and again, the kit goes back to the gallery step |
| model limit | "too many requests" | halve the cap (4.8); stagger starts; a second model or vendor for test writers |
| memory, CPU | pressure, slow builds | fewer trials and checks first; never kill a publish |
| disk | under the floor | clean finished copies, shots and old builds; then pause |
| money | a reservation fails | pause once, keep everything |

### Example: 20 screens

Durations are invented to show the shape. The groups are those of the sample book: 5, 4, 3, 3 and 5 screens, of which 3 are the examples.

```mermaid
gantt
  title 20 screens with 6 seats and 2 trial slots
  dateFormat HH:mm
  axisFormat %H:%M
  section Shared
  skeleton by code                    :s1, 00:00, 2m
  art direction, rules side by side   :s2, after s1, 10m
  kit and calls and data side by side :s3, after s2, 20m
  3 example screens one worker        :s4, after s3, 40m
  your yes with no model calls        :crit, s5, after s4, 10m
  hard screen alone                   :s6, after s5, 15m
  section Screens
  tests one or two screens ahead      :t, after s4, 72m
  group A 4 screens left              :a, after s6, 72m
  group B 1 screen left               :b, after s6, 18m
  group C 3 screens                   :c, after s6, 54m
  group D 3 screens                   :d, after s6, 54m
  group E 5 screens                   :e, after s6, 90m
  section Whole app
  whole-app checks and repair         :w, after e, 45m
  first preview                       :milestone, after w, 0m
```

### Example: 60 screens

Twelve groups of 5. Twelve seats: about 10 screen workers and 2 test writers. A screen waiting for the gate gives its seat to another group. The two trial slots still set the pace: about 3 hours. Durations are invented from the guesses above.

```mermaid
gantt
  title 60 screens with 12 seats and 2 trial slots
  dateFormat HH:mm
  axisFormat %H:%M
  section Shared
  skeleton and art and rules          :p1, 00:00, 15m
  kit and 6 to 8 call areas           :p2, after p1, 40m
  examples and your yes               :p3, after p2, 50m
  hard screen alone                   :p4, after p3, 15m
  section Screens
  tests run ahead                     :t, after p3, 150m
  12 groups, screens 1 and 2          :a, after p4, 70m
  12 groups, screens 3 and 4          :b, after a, 70m
  12 groups, last screens             :c, after b, 40m
  section Limits
  both trial slots busy               :crit, l1, after p4, 180m
  rechecks after shared changes       :r, after c, 20m
  section Whole app
  whole-app checks and repair         :w, after r, 90m
  first preview                       :milestone, after w, 0m
```

## 4.8 Warm, fan out, and the rate limiter

**Warm, then fan out.** For each pair of model and front (a tool list with its system block):

| State | Rule | Leaves when |
| --- | --- | --- |
| cold | one worker starts alone | its request is sent |
| warming | others on this model wait | Claude: first words of the answer. Others and unknown vendors: first answer complete. Or `fanout.warm_timeout_s` |
| warm | start the rest, `fanout.stagger_s` apart | the cache lifetime passes with no request: cold again |

- Cold again after a pause, a long wait for the user's yes, a new phase (the shared block is rebuilt), or a switch to the backup model.
- A second worker that reads zero cached tokens logs a cache fault. The build goes on.
- One hard screen runs alone before phase 4 fans out. If it cannot pass, the model, context or kit is changed first.
- Cache rules by vendor: [chapter 6](06-context-cache-models.md). OpenAI keys with a rate get `ceil(requests per minute / 15)` keys, split by group.

**Session IDs with many workers** ([decisions](00-decisions.md), section 14). The library turns Claude's server-side message threads on by default and keeps their state by session ID. Our wrapper turns them off (`disableContinuation: true`) and gives each Claude conversation its own session ID. For OpenAI the session ID **is** the cache key, so parallel conversations share it. So nothing in the harness is keyed by session ID; the key is always `cnv_`.

**One limiter for each vendor and model.** It admits single requests, not tasks.

```text
acquire(request):  wait until in_flight < cap and now >= blocked_until,
                   token headroom (from headers, else counted) and money reserved
                   (held by calls in flight: wait for them to settle)
                   order: priority, then arrival; old waiters rise
on rate error:     blocked_until = now + retry-after, else backoff with jitter
                   if request.sent_at > last_halved_at:        # once per burst
                       cap = max(1, cap / 2); last_halved_at = now
on key, money or quota code:  use the job's backup if it is another vendor;
                              else pause the whole build ONCE
every rate.calm_s with no rate error:  cap = min(workers.max, cap + 1)
```

- "Once per burst": 12 requests in flight may all be refused together. Without this rule the cap falls straight to 1.
- A lower cap never aborts a running request.
- Errors are read by the vendor's code, not the HTTP status alone: some vendors send billing problems as 429.
- One layer retries, ours. It removes the failed reply from history first. The library retries nothing by default.
- **Circuit breaker:** 5 connection or server errors in a row across all workers opens it. Workers wait together; one probe request closes it. After `outage.max_min` the backup model is used, then pause.

## 4.9 Copies, libraries, cleanup

A copy is its own local clone with its own `.git`, so nothing run there can touch live's history.

| Step | How |
| --- | --- |
| make | `git clone --depth 1 file://<live> work/<task>`, then remove `origin`, so the copy holds no path back to live. A `file://` address gives a small clone that hard-links nothing into live, so a shell cannot damage shared objects. It is taken at the last `recorded` commit (no clone runs while a publish is between `committed` and `recorded`). A screen worker's copy is checked out **without `tests/`** |
| libraries | `node_modules` is a link to one read-only install. The bundler config lists the real folder in `watchFolders` and `nodeModulesPaths` |
| caches | one transform cache for the build (if concurrent writes prove unsafe, one for each slot); a temp folder for each slot |
| bring up to date | the harness writes every path **outside the lease**, as the last recorded live has it, into the copy, deletes what live deleted, and sets `base_commit`. Leased files are not touched; a screen copy still gets no tests |
| take for publishing | only the files **on the task's recorded list** (what its own tools wrote or deleted; after each `bash` command, the leased files that command changed) and the pictures code saved for it. Never a comparison of folders, and never a fetch from the copy |
| delete | after `recorded` or `cancelled`, and only after its processes have really ended |

- **Only code runs git, in copies too.** A worker has no git tool and cannot reach `.git`: the file tools refuse it and the sandbox denies it to shells. Without a sandbox a shell could edit it (config, hooks, filters), so code writes a copy's git settings afresh before each command there and ignores global settings.
- All git commands run from **one serial queue**, with hooks, filters, file watchers and automatic cleanup off. So no two commands fight for git's lock files.
- `work/`, `staging/` and `trial/` sit beside `live/`, never inside it, so no bundler or test runner sees two files with one name.

**Leftovers, at every start** (after the lock is held):

1. Kill recorded process groups that still run. Match process ID **and** start time, so a reused ID is not killed.
2. Remove a stale `index.lock` in `live/` and `staging/` (only our harness runs git there, and it holds the build lock).
3. If a publish was running, restore `live/` to its recorded commit before anything else.
4. Delete `work/` and `trial/` folders that no open task owns.
5. Reset and clean `staging/`, keeping the library link (`git clean -fdx -e node_modules`).
6. Finish half publications (4.14). Rebuild `leases.json` from the records of the tasks that hold a lease.

While running: close browser contexts and stop trial servers after each use; drop a finished conversation from memory (it stays on disk); cap shots for each task; keep the diff and fault report of a failed task, not its whole copy.

## 4.10 Leases

| Role | May write (its lease) |
| --- | --- |
| art-director | no files: the look part of the app model, by `model_op` |
| rules | `shared/rules/` |
| calls | `shared/calls/<its area>/` |
| data | `shared/demo/` |
| kit | `frontend/kit/` |
| example, screen | `frontend/screens/<its ID>/` |
| test-writer | `tests/<screen ID>/`, or `tests/calls/`, `tests/rules/`, `tests/journeys/` for its own area |
| reviewer | nothing |
| shared-fixer, look | `frontend/kit/`, `frontend/theme/` |
| shared-fixer, behaviour | `shared/calls/`, `shared/rules/`, `shared/demo/` |
| fixer | exactly the paths its task names |
| editor | `shared/` except `generated/`, `model/` and `changes/`, `frontend/`, `backend/`; the model by `model_op`; never the tests |
| backend | `backend/<its area>/` |
| no worker | `shared/model/**`, `shared/generated/`, `shared/changes/`, `app/`, `global.css`, `frontend/theme/values.ts` (generated), `runtime/`, `spec/`, tool config |

```text
norm(path):     real path (links followed); one Unicode form; lower case (the Mac disk
                ignores case); folders end with "/"
overlap(a, b):  any x in a, y in b where x == y, or one is a folder that starts the other
```

1. Only the conductor grants. A task gets **all** its paths at once, or none.
2. A running task **never waits for more paths**. It asks, or says `cannot`, and a new task is made.
3. The write tool checks lease and attempt number at the moment of writing, not only at the start, and adds the path to the task's recorded list. A generated file is refused even inside a lease.
4. Leases never expire by time. **Every final state releases its lease:** done (once `recorded`), placeholder, failed, blocked, cancelled. `waiting`, `publishing` and `needs_user` keep it. A restart keeps them.
5. After a crash they are rebuilt from the task records; the records are the truth.
6. No screen lease overlaps a shared lease, so screens and shared fixers never block each other.

**Phase 6 changes.** Inside a change the **change copy takes live's place**: workers clone it and sync from it, `done` is judged on a build of it, and tests come from it. The editor works in it, edits up to `change.editor_screens` screens itself and hands more to screen workers, giving up those screens. The test writer commits the change's new tests into the change copy first; they are published with the change. A screen's `done` runs `check`, then code builds the change copy with that task's recorded files **in a trial slot**, runs the screen's checks and tests there, and on a pass commits them into the change copy, one commit for each task, never into live. A request made inside a change goes to the **editor**, into the change copy, never to a shared fixer. The finished change then passes the real gate **once**, alone. One change runs at a time; further wishes are queued ([chapter 8](08-user-experience-and-changes.md)).

## 4.11 Shared changes while screens are built

**A request, step by step** (kinds: [chapter 5](05-workers-and-tools.md)). Inside a change every request goes to the editor instead (4.10).

1. A worker calls `request`, with all its needs in one call. If its copy is behind live, it is brought up to date and told what changed: often the need is already met, and nobody else is called.
2. The request is saved. The task goes to `waiting` and frees its seat.
3. By kind: a field or a text is a **named operation** that code checks and applies; no model is called. A component goes to the **look** fixer. A call gets its signature by operation and its handler from the **behaviour** fixer. A wrong rule goes to the behaviour fixer. An exception to a house rule goes to the shared fixer of that area and is listed in the preview report. A wrong test goes to a strong worker that did not write the screen. A library goes to the operator, never to the app's user.
4. A fixer takes all waiting requests of its area. Two workers asking the same thing get one change. It commits **one change for each request** and drops the one that fails, so one bad component does not sink the others. Its time limit grows with the number of requests. It has no `request` tool: what it needs from the app model it does with `model_op`.
5. A request that needs both areas is done in one copy, in a fixed order (operations, behaviour, look), and published once. No fixer ever waits for another.
6. A shared fixer leases its area **less the folders other tasks hold** (in phase 2b, the call workers' and the kit worker's). A request that needs a held folder is **answered at once**: "owned by another task; go on with what exists and note it", and a follow-up task runs later. No request ever waits on a lease.
7. The fixer's changes pass the gate alone. Code refuses one that removes or renames an export, a model ID or an existing demo set while screens are being built.
8. The requester is told what to use instead and marked `degraded` when the change is refused, fails the gate 3 times, or takes longer than `request.timeout_min` (15), **counted from the moment the request is made**. A screen task has at most `request.max` requests.

**The model is never merged as files** (`app.json` and one file for each screen). A change keeps its list of operations. They are applied in its copy to build against, and applied **again** on the newest model in `staging/`. An operation already true does nothing; a clash (same name, another type) is refused to the requester.

**Revision and note.** The gate gives the next number when it commits, so numbers follow commit order. One line in `state/revisions.jsonl`, one file in `shared/changes/` with `kind: shared_note` (a `user_wish` file outranks the book; a note does not). **Workers are told only about commits that reached `recorded`.**

```json
{ "kind": "shared_note", "revision": 14, "change": "chg_01JB4R", "commit": "b41d9e0", "area": "look",
  "files": ["frontend/kit/Stepper.tsx"],
  "what": "Stepper added.", "replaces": "Do not build your own counter.",
  "how": "<Stepper value onChange min testID />", "requests": ["SCR-011", "SCR-014"] }
```

| Who | How it learns |
| --- | --- |
| running worker | **in `finishTurn`**, after every tool result of the last reply: the wrapper brings the copy up to date, then hands every pending note of a recorded revision to the loop with `steer()` (`steeringMode: "all"`), so they arrive before the next request |
| waiting worker | the same, with the answer to its request |
| worker refused by the gate | the notes come with the refusal, in the same conversation |
| new worker | clones the last recorded live; its first message lists every note since the shared block was built |
| finished screens | code rechecks every screen whose shared inputs changed (its route, layout and guard files count): **one** build of live in a trial slot, then those screens' tests side by side. Several changes close together share one recheck. A failure is a new task |

A note is a system message only where the model's capability record says so, else a user message: the library would otherwise fold it into the system prompt and lose the cache. A note is handed over only when the copy already matches it. While a task waits in the gate nothing is steered; if the gate sends it back, the notes come after the failures.

**The race: a reply made against the old version.**

```mermaid
sequenceDiagram
  participant W as screen worker
  participant M as model
  participant C as conductor
  participant G as gate
  W->>M: request, sees revision 13
  G-->>C: revision 14 recorded
  M-->>W: edits and done, written for 13
  W->>W: tools run, the copy stays at 13, check passes
  W->>C: done waits, no model
  C->>G: queue the task
  G->>G: newest live plus the recorded files, one build, tests from live
  alt fails
    G-->>W: the failures as the result of done, then copy to 14 and the note
  else passes
    G-->>W: done returns pass, after the publish
  end
```

Why it is safe:

- The worker cannot write a shared file, so its late edit cannot undo the change.
- The copy never changes while a tool runs, `done` included. It does not matter: what is built is the **newest live plus the task's recorded files**, with tests, starting states and tool settings from live.
- The gate is serial and applies on the newest live. Nothing can change while it checks.

What the gate does **not** catch: behaviour that no test covers, and a screen that keeps an old way that still works (its own counter beside the new Stepper). The first is listed as not run; the second is a lint and review question.

**The experiment that proves it** (fake model, no cost, part of the harness tests):

| Step | Must happen |
| --- | --- |
| hold worker A's reply; publish a change that adds a prop and corrects a rule | A's copy is unchanged |
| release the reply: an edit and `done` that follow the old rule | `check` on A's old copy passes; the gate builds on the new revision and fails on the rule's test; `done` returns the failure, then A's copy is updated and A gets the note |
| publish a second change while A waits in the gate queue | A's batch is built on the newest live, with that change |
| crash between moving live and writing `committed` | live is restored to its recorded commit and the batch queued again; no worker was told of that revision; no try is counted |
| break the copy update on purpose | the tests above fail |

One live run then counts how often a real model acts on the note.

## 4.12 The publish gate

One gate, one **batch** at a time. A screen's `done` has no build of its own: this is where it is judged, and `done` returns when the gate has judged that screen. (Inside a change, 4.10, a trial build of the change copy judges it instead.)

**Forming a batch.**

1. The gate takes finished tasks in queue order, up to `gate.batch_max`, whose leases do not overlap. An idle gate waits up to `gate.batch_wait_s` to fill a batch; no screen waits longer than `gate.max_wait_s`.
2. A task that changes the app model or a shared part goes **alone**. Add-only pictures do not count as a shared change. A change (phase 6) goes alone and is never split.
3. A screen and a change to that screen's tests are never in one batch: the test goes first.

**What passing means.** The gate blocks only on failures that **plain live does not have**. A test for something not built yet is *waiting*: it neither passes nor blocks. A test-writer task passes when its tests compile and **fail** on the placeholder and on the shell (every part drawn, nothing working), after a second model has compared its money, permission and saved-data tests with their book lines.

| # | Step | If it fails |
| --- | --- | --- |
| 1 | Check: lock held; live's head and files equal the record; for each task: attempt current, lease held, every file on its recorded list inside the lease (pictures saved by code excepted) | live changed by someone else: stop the build and say so. A file outside the lease: harness fault, that task `blocked` |
| 2 | Reset and clean `staging/` to the live commit | retry, then `blocked` |
| 3 | For each task: apply its recorded files (adds, changes, deletes, renames), or its model operations; make **one commit of its own** with `Task-ID`, the screen ID, attempt and revision. Refuse if live changed those paths since `base_commit` | that task only: copy brought up to date, back to the worker, no try counted |
| 4 | If the model changed, run the generators. Generated files are never merged, always made again | back to the task that changed the model |
| 5 | **Once for the batch:** types, rule and call tests, web build, start test (each tab's first route and every route that imports a changed file) | the batch does not build or start: split (below) |
| 6 | **Every screen in the batch:** its checks and necessary tests, side by side on the one staging build. A failing test is first **run again on the same build** and the unsteady rule applied | that screen only leaves the batch |
| 7 | If a task left, make `staging/` again without it (steps 2 to 6; a result with an unchanged fingerprint is reused). Move live once. Record **committed** with every `Task-ID` | nothing moved: redo from step 1 |
| 8 | Switch the preview to the new build in one rename and restart its app server. If the data's shape changed: pause writes ("Updating"), copy the data, upgrade the copy, switch; writes stay paused until `verified`. Record **activated** | `rolled_back` |
| 9 | Start test on the running preview, which must report this commit, on a **copy** of the saved data. Record **verified** | `rolled_back` |
| 10 | Each task `done`; leases released; copies deleted; rechecks queued; workers told. Record **recorded** | recovery finishes it |

**Rollback.** `rolled_back` is written down **before** it is done. Then live moves back (a revert commit), with the old build and old data; the tasks return to the queue and the batch is split, or a lone task goes back to its worker.

**Failures and splitting.**

```text
publish(batch):
  run steps 1 to 5
  if the batch does not build or start:
      if plain live does not either:   charge nobody; open a shared fault; hold these screens
      elif len(batch) == 1:            that task's fault: its worker gets the output; a try is counted
      else:  a, b = halves of batch, order kept;  publish(a);  publish(b)
      return
  run step 6
  for each screen that failed (and plain live does not):
      if another task of the batch could have caused it (a jump, a shared file, the build):
          build that screen alone first; it passes: queue it again, no try
      send the failure back to its worker; a try is counted
  publish the ones that pass (steps 7 to 10)
```

`publish(b)` runs on the live that already holds `a`. So two tasks that together break the build are found, and the later one is charged. A test that fails and then passes on the same build is unsteady: it blocks if it guards money, permissions, saved data or duplicates ([chapter 7](07-verification-and-repair.md)). A check that **did not run** is not a pass, not a try and no reason to split: 2 retries, then `blocked`; a missing starting state goes back to the test writer.

**Conflicts** are nearly impossible by design: screen folders have one owner, the two fixer areas are disjoint, the model changes by operations, generated files are made again, and each change-log entry is its own file.

**Throughput.** A guess: about 4 min for a batch of 5 with every screen's tests (to be measured). With each screen passing about 1.5 times, full batches give about 50 screens an hour, one screen at a time about 13. Order: model and shared changes first, because workers wait on them; a screen that has waited `gate.max_wait_s` goes in the next batch, so a stream of changes cannot starve screens.

## 4.13 The parallel repair loop

Faults arrive from the gate (every `done` is judged there), rechecks, journey tests, whole-app checks, reviewers, the user and the running preview: **an error in `logs/app.jsonl` from the preview opens a fault** ([requirement 12](../requirements/OWNER-REQUIREMENTS.md)). Fault reports and sorting: [chapter 7](07-verification-and-repair.md).

```mermaid
flowchart TD
  F[failed checks] --> N["one record each: screen, check, file, symbol, code"]
  N --> D["drop repeats and group by code, file, symbol"]
  D --> S{"whose fault?"}
  S -->|test or starting state| T["test writer corrects it, tries given back"]
  S -->|book| U[needs_user]
  S -->|app| SH{"in a shared file, seen on 2 screens?"}
  SH -->|yes| SF[shared fixer of that area, first]
  SF --> RE["publish, then recheck all affected screens"]
  RE --> N
  SH -->|no| PF["fixers side by side, one lease for each screen"]
  PF --> V[check, then the gate]
  V -->|pass| OK[fault closed]
  V -->|fail| C{"tries or group attempts left?"}
  C -->|yes| PF
  C -->|no| P{"can something stand in?"}
  P -->|screen| PH["placeholder, or keep the last good version"]
  P -->|shared part or change| ST["stop the phase, tell the user"]
```

**Order when many faults arrive at once** (phase 5 after a bad change):

1. Collect the whole run first. Do not start a fixer for each line of output.
2. First what stops everything (will not build, will not start), then shared faults, then screen faults, journey faults, review findings.
3. While a shared fault is open, no fixer starts for a screen fault that touches that file. After the fix, checks run again and most of those vanish: their tasks are cancelled, no try spent.
4. One fixer for each screen takes **all** of that screen's faults. Later faults of that screen join the same task. A journey fault across screens gets one fixer with those screens' leases together, whatever their groups.
5. Fixers run side by side up to the free seats; one shared fixer for each area. Their fixes publish in batches.

**Limits.** All counts are saved before the attempt.

| Limit | Setting | Effect when reached |
| --- | --- | --- |
| failed `done` for one fault | `tries.per_fault` 3 (try 3: the same task, copy and lease; a new conversation with a strong model) | placeholder, or stop |
| repair attempts for one fault group, all tasks of a phase | `repairs.per_group` 5 | the group is closed as unfixed; its screens follow the same rule |
| failed `done` for one task, whatever the faults | `tries.per_task` 6 | stops a screen that makes a new fault each time |
| turns and cost (**per role**), active minutes; no progress; 2 replies in a row cut at the length limit | `task.turns_max`, `task.cost_max`, `task.minutes_max` | a screen: code runs `check` **once**; a pass queues it for the gate, else tries are used. Kit, rules, calls and data: done only when no stub is left and every listed item changed |
| test disputes of one task | `task.disputes_max` | the test stands |
| placeholders in a phase | `repair.placeholders_max` | stop and tell the user |
| money of a phase or the build | `budget.phase`, `budget.build` | pause |
| review rounds | `review.rounds` | keep the better version |

Not counted: cancels, provider outages, `cannot`, harness faults, checks that did not run, faults that also fail on plain live, crashes, waiting tests, tests or starting states proven wrong. A crash or harness fault never costs a try.

**Oscillation.** Detected by code: a shared file returns to the content it had at an earlier revision, or a screen fails again after passing twice, both times because of shared changes. Then:

1. The part is **frozen**: new requests for it are refused, naming what to use.
2. The tasks holding the affected screens are stopped, their changes saved and leases released. Otherwise the next step would wait on tasks that wait on it.
3. One strong fixer takes the shared part and all affected screens at once.
4. If it fails, the last revision that passed is restored and the user is told.

**How the loop ends.** Every pass either closes faults or spends a counted attempt, and there are limits for each fault, group, task, phase and build. A stream of new kinds of fault cannot escape the last three. It ends with: passed, placeholder, failed and shown, or waiting for the user. Never silently.

## 4.14 Pause, stop, cancel, resume, crash

| Action | Model calls | Trials and gate | Tasks | After |
| --- | --- | --- | --- | --- |
| **pause** | each worker finishes its current turn, then stops | gate finishes its batch; no new starts | stay; their clocks stop | `resume` warms the caches again |
| **stop** | streams aborted | current gate step finished or undone; process groups killed | running and waiting go to `pending`, copies and leases kept; a running **change** is thrown away | start again from what is published |
| **cancel a task** | aborted | its trials dropped; no commit | `cancelled`; lease released; dependents `blocked` | a new task |
| **cancel a change** | aborted | change copy thrown away | live untouched | the wish again |
| **go back to a version** | none of its own | runs after them | first cancels, or waits for, every task that holds a lease | a new version with the old code |

The pause flag is saved, so a restart stays paused. A build stopped at screen 40 goes on from there ([requirement 6](../requirements/OWNER-REQUIREMENTS.md)). While a build runs on a Mac, sleep is held off (`caffeinate -i -w <pid>`). After a sleep or a clock jump all timers restart; nothing expires in one rush.

**Crash at every point.** After a crash the build comes back **paused**. Recovery restores `live/` to its recorded commit if a publish was running, finishes half publications and kills leftovers, which costs no model money. No model call starts before `resume`. Then screen and other fresh roles start a new conversation over their files; fixer and editor replay their saved transcript with the same system prompt and tools. A crash never costs a try.

| Crash | Found at restart | Done about it |
| --- | --- | --- |
| task saved, copy not made | `running`, no folder | `pending` |
| while making a copy | half folder | delete, clone again |
| during a model request | no saved reply | `pending`; may be billed twice; the money reservation counts as spent |
| reply saved, tools not run | unanswered calls | the saved conversation goes on: each call answered "interrupted" |
| during a file write | temp file, old file whole | delete the temp file |
| during a shell command | process may live | killed by recorded ID and start time |
| during a trial or verification | slot dirty | clear the slot; verify again |
| shared fixer at work | requests saved, its copy kept | requesters `pending`; the fixer starts again over its copy |
| gate, before live moved | `staging/` may hold some of the batch's commits | reset `staging/`; queue every task again |
| live moved, `committed` not written | `live/` is not at its recorded commit | restore it to that commit; queue every task of the batch again |
| `rolled_back` written, live not moved back | publication `rolled_back` | move live back; the tasks return |
| between the halves of a split | first half recorded | the rest are still `publishing`: queue them again |
| committed, not activated | publication `committed` | activate |
| activated, not verified | `activated` | verify |
| verified, not recorded | `verified` | finish each task of the batch |
| while writing a state file | old file whole | nothing |
| while appending a `.jsonl` line | torn last line | drop **only** a torn last line |

**Publication states:** `committed` (in git) → `activated` (the preview serves it) → `verified` (start test passed on the running preview, on a copy of the saved data) → `recorded` (tasks finished), or `rolled_back` when activating or verifying fails: live moves back and the task returns. Recovery reads the last one reached. A revert is a new commit.

- **Damaged state file:** stop. Never overwrite what could not be read. Say which file. Publications can be checked against the commit messages.
- **Changed harness, book or runtime:** open tasks go to `blocked`. The user keeps the published app, or the operator moves the build over and the tasks start with new conversations. Moving over (`resume --move-over`) first takes the newer template's own files into the published app as one version, checked like any other, and writes again what the newer generators write; the app's code and its data stay. It may be asked for at any time: a repaired template file stops no build, and comes in only this way. If that cannot be done, nothing changes and the pause stays. A new book version is a change (phase 6), not a resume.
- **Five restarts with no progress:** that task is `blocked`, so one poisonous task cannot loop the build.

## 4.15 Phases, the user, and money

A phase closes only when every task of it is final, the gate queue is empty, shared fixers are idle, no result is stale or still waiting, and its own exit check passes ([chapter 1](01-system-overview.md), section 1.3). A task left `needs_user` or `blocked` holds the phase: the user is told why and may answer, try again, leave the screen as a placeholder, or stop. The next phase then rebuilds the shared block.

**Waiting for the user** (the examples, a preview, `needs_user`): no model calls for what waits, trials stopped if nothing else runs, clocks stopped, nothing times out. Independent work goes on. Questions are gathered into one list. Each user action has its own ID, so a double click acts once. `approve` and `resume` are different actions.

| Level | Limits | Checked | At the limit |
| --- | --- | --- | --- |
| task | turns and cost per role, active minutes (queue, gate, waiting and user time not counted), `request.max` | before each model request | screens: `check` once, then the gate; others: the stub test (4.13) |
| phase | `budget.phase` | before each model request | pause |
| build | `budget.build`, with a part kept back for whole-app repair | before each model request | pause |

Money is reserved **before** a request (worst case: the input plus the full output cap) and settled after, in `state/ledger.jsonl`, in whole micro-dollars. Without this, 15 requests in flight could all pass the same check and overshoot. When the money held for calls in flight leaves no room, a new task **waits for them to settle**; the build pauses only if it still does not fit. The first slice has one build cap; reservations come later. Our price table is the authority, not the library's. A task with no progress for `task.stall_s` (no words from the model, no tool output; a large file arriving in pieces is progress) is aborted and retried. `task.stall_s` is always above the longest silence limit, and does not run while a tool waits for an answer or the gate.

## 4.16 Events

Each line of `state/events.jsonl`: `seq, at` (UTC), `build, type`, plus the fields below. The web page is fed from these; it gets a snapshot, then whole objects ([chapter 8](08-user-experience-and-changes.md)). A slow or hidden page never blocks the build. No transcripts and no pictures in events.

| Type | Fields |
| --- | --- |
| `build.started`, `.paused`, `.resumed`, `.stopped`, `.finished` | reason, by, versions |
| `phase.started`, `.passed`, `.stopped` | phase, counts |
| `task.created`, `task.status` | task, kind, screen, group, from, to, reason, attempt |
| `conversation.started` | task, conversation, role, model, level, why (new, handover, backup) |
| `lease.granted`, `.released`, `.refused` | task, paths, holder |
| `trial.queued`, `.started`, `.ended` | task, slot, purpose, result, ms |
| `verify.result` | task, where (gate, recheck, journey, change), result (pass, fail, did-not-run), faults, revision, fingerprint |
| `fault.opened`, `.counted`, `.closed`, `.frozen` | fault, group, task, source (gate, journey, review, preview log, user), try, attempts |
| `request.opened`, `.answered` | task, area, result, revision |
| `shared.revision`, `shared.notified` | revision, change, files; task, up to |
| `publish.committed`, `.activated`, `.verified`, `.recorded`, `.rolled_back`, `.split`, `.refused` | head commit, tasks, revision, reason |
| `limiter.backoff`, `.recover`; `cache.miss` | vendor, model, cap, until; task, tokens |
| `budget.warning`, `budget.stop` | level, spent, cap |
| `user.needed`, `user.answered` | task, question, action ID |
| `process.started`, `.exited` | role, pid, start time, port, code |
| `harness.fault` | where, detail |

## 4.17 Races, deadlocks, starvation, leaks

| # | Danger | Prevented by |
| --- | --- | --- |
| 1 | workers wait on the shared fixer while it needs a trial slot | a slot is held for one run only, never across a model turn or a wait; the fixer is first in the queue; each run has a time limit |
| 2 | the gate cannot build because trials use all memory | the gate's memory is always kept free |
| 3 | two call workers ask for each other's folders, or a requester's own lease blocks the fixer it waits for | the fixer leases only what is free; never wait on a held path (4.11, step 6) |
| 4 | two fixers wait on each other, or both need the model | fixed order in one change copy; the model is held by nobody |
| 5 | the open-task cap is full of waiters, so the answer cannot start | tasks that answer a waiter ignore the open cap |
| 6 | the open-task cap is full of `needs_user` | they are not counted |
| 7 | the oscillation fixer waits on screens that wait on it | stop and release them first |
| 8 | two tasks each hold half of a lease | all or nothing; never ask for more while running |
| 9 | everyone waits for a warm-up that failed | time limit on warming |
| 10 | one burst of refusals drops the cap to 1 | halve once per burst |
| 11 | many requests overshoot the budget | reserve before sending |
| 12 | an old attempt writes or reports after a restart | attempt number on every write and result; process group killed; folder reused only after it ended |
| 13 | a shared change lands during a tool or a reply | update and steer in `finishTurn` only; the gate judges and publishes on newest |
| 14 | two publishes, or two git commands, interleave | one gate, one git queue |
| 15 | commit made, record lost | live restored to its recorded commit; the batch queued again |
| 16 | a bad task hides in a batch | every screen tested in its batch; a batch that does not build or start is split; plain live as the baseline |
| 17 | a screen and a change to its tests publish together | never one batch |
| 18 | tests starve behind the screens they block | inherited priority |
| 19 | a group or a screen never gets a seat or the gate | turns, age, `gate.max_wait_s` |
| 20 | one stuck screen freezes its group | the next screen starts anyway |
| 21 | a shared change quietly breaks finished screens | fingerprints, rechecks; stale is never shown as passed |
| 22 | a phase closes while a change is still in flight | exit needs idle fixers and an empty gate |
| 23 | a broken live app is blamed on the next task | run the failing check on plain live first |
| 24 | a shell damages live through its copy | own clone, no hard links, no `origin`, git settings written afresh before harness git; live compared with the record at the gate |
| 25 | two harnesses on one build, or two builds on one small machine | build lock, machine lock |
| 26 | every worker retries a dead vendor or a billing error | shared breaker; a backup of another vendor, else pause once |
| 27 | parallel conversations share server-side state | Claude threads off; nothing keyed by session ID |
| 28 | a hung tool holds a seat for ever; queue waits look like hangs | our own timer, started when work starts; kill the group |
| 29 | two fix tasks fight over one screen | one open fix task for each screen |
| 30 | leaked processes, ports, copies, browser contexts, memory, disk | recorded and killed, port 0, cleared at start, closed after use, floors and caps |
| 31 | a flaky double-payment test passes in both halves of a split | run again on the same build and apply the unsteady rule first |
| 32 | a copy that is behind deletes newer files | only the recorded list is published |

Not solved: without an operating-system sandbox, a shell can still write to `live/` by its full path. The gate notices, it does not prevent ([chapter 5](05-workers-and-tools.md)).

## 4.18 Settings and what must be run first

| Setting | Proposed default (to be measured) |
| --- | --- |
| `workers.max`, `workers.lanes_per_group` | 6, 1 |
| `trials.max`, `checks.max`, `tests.ahead` | 2, 2, 2 |
| `gate.batch_max`, `gate.batch_wait_s`, `gate.max_wait_s` | 5, 30, 300 |
| `backpressure.trial_queue`, `.fixer_queue`, `.gate_queue` | 4, 4, 10 |
| `tries.per_fault`, `repairs.per_group`, `tries.per_task`, `repair.placeholders_max` | 3, 5, 6, 3 or 10% of screens |
| `task.turns_max`, `task.cost_max` | per role ([chapter 5](05-workers-and-tools.md)); a screen: 40 and USD 2 |
| `task.minutes_max`, `task.stall_s`, `task.disputes_max` | 30, 360, 2 |
| `request.max`, `request.timeout_min`, `review.rounds` | 5, 15, 2 |
| `change.editor_screens` | 2 |
| `budget.build`, `budget.phase` | set by the owner before a run |
| `queue.age_step_min` | 15 |
| `fanout.warm_timeout_s`, `fanout.stagger_s`, `rate.calm_s`, `outage.max_min` | 90, 3, 120, 10 |
| `disk.free_min_gb`, `machine.builds_max` | 10, 1 |

| Run before trusting this chapter | Decides |
| --- | --- |
| 2 and 4 trial builds at once on the Mac, with a shared cache | `trials.max` |
| a gate batch of 1 and of 5 screens, with every screen's tests | `t_batch`, `gate.batch_max`, whether 10 workers make sense |
| whole-app type check at 25 and 120 screens | `checks.max` |
| fake model: every row of 4.14 and 4.17, batch split included | the harness is safe to restart |
| the shared-change race test (4.11) | shared changes during parallel work |
| 3 workers against 1 on one 20-screen book | do screens built side by side fit |
| 6 against 12 seats on a 60-screen book | where the real limit is |
| 1 against 2 lanes | lanes in a group |

What each worker may do with its tools: [chapter 5](05-workers-and-tools.md). One build walked through, with its failures: [chapter 9](09-walkthrough-and-failures.md).
