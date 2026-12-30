# Chain run: practice flow, one app from Compass to records.json, harness check

Contents

1. Commands run
2. Stops and confusing steps
3. The one-app walk
4. Findings (block 40)
5. DID NOT RUN

Scope: offline only, `LLM_MODE` unset, no keys, no money. Scratch files live in
`/tmp/claude-0/s/215596029020/scratchpad/chain/`. Labels: SEEN, INFERRED, GUESS.

---

## 1. Commands run

| # | Command (cwd `/home/user/men-gen` unless noted) | Exit | Result |
|---|---|---|---|
| 1 | `env -u LLM_MODE uv run python scripts/flow.py --help` | 0 | Usage: `flow.py [-h] [--memory] [part ...]`, parts `compass research spec web`. |
| 2 | `env -u LLM_MODE uv run python scripts/flow.py compass research spec` (background, `timeout 900`) | running | Practice mode. Started at 23:29, stopped by PID at about 23:31 (not at the 15 min limit, see section 2). |
| 3 | `curl -s -o /dev/null -w %{http_code} http://127.0.0.1:8110/ui/` | 200 | Compass answers. |
| 4 | same, port 8120 and 8130 with `/ui/` | 404 | Wrong path for these two. Their root `/` answers 200 (section 2). |
| 5 | `env -u LLM_MODE SPEC_DATA_DIR=<scratch>/spec-data uv run python -m mde_spec_agent bench run --input docs/compass/outputs/stand-in-package-small-laundry-room.json --offline` | 0 | Run `run_01MB4MNGGMN29C0AS8XWMD1RMK`, status `approved`, pack hash `e292b3a3...5936`. |
| 6 | `env -u LLM_MODE uv run python -m mde_spec_agent book show <run>` | 0 | Summary: 12 screens (6 main), 8 paths, 30 rules, 12 sheets, 30 layouts, 3 looks, 7 things, 12 routes, 25 server calls, 5 decisions, 5 open points, 264 flagged. |
| 7 | `... book show <run> SCR-001` | 0 | The printed screen sheet (Layout A, B and so on). |
| 8 | `... book trace <run>` | 0 | Tree of 9+ calls: `spec.book.loosen`, `settle`, `things`, `ways`, `operations`. |
| 9 | `... book why <run> SCR-001` | 0 | Origin chain: made by `spec.book.loosen` (c0001), changed by `ways` (c0010), `screen_works` (c0037), `words` (c0071). |
| 10 | `cd harness && node src/cli/main.ts check <run>/book` | 2 | Blocked (exit 2 is the code for "blocked", see `check.ts`). Not a crash. Output saved to `chain/harness-check.out` (75 lines). |
| 11 | `curl ... :8120/` and `:8130/` | 200 | Both up at `/`. |
| 12 | `kill` on the flow PIDs, then `curl` on 8120 | 0 | Port 8120 still answered: a process reparented to PID 1 held it (section 2). Killed it by PID. Ports 8110, 8120, 8130 now give 000. |
| 13 | `rm -rf /home/user/men-gen/data` | 0 | Removed the `data/` folder that the flow run created at 23:29 (section 2). `git status` now shows only `docs/research/`. |

Shell and environment checks: `node --version` is v22.24.0 (`/usr/local/bin/node` links to `/opt/node22/bin/node`). No Node 24 is installed.

### First and last lines of the key outputs

Flow start (`flow.log`, first 10 lines, then the last 3):

```
warning: The `UV_NATIVE_TLS` environment variable is deprecated ...
Mode: practice (LLM_MODE is not 'live'). Stand-in answers: no network, no money.
Research is its offline test app: what it finds is made up, whatever your idea is.
Logs: /home/user/men-gen/.cache/flow. Model calls: just trace. Grades: just eval.

  ready  Compass (questions and Brief)            http://127.0.0.1:8110/ui/
  ready  Spec (the plan)                          http://127.0.0.1:8130/
  ready  Research                                 http://127.0.0.1:8120/

All up. Ctrl+C stops them.
```

Bench run (`bench-run.out`, first 3 lines, then the last 10 lines):

```
input: docs/compass/outputs/stand-in-package-small-laundry-room.json
research: none (no Research run: Spec runs with a thin research lane and says so)
mode: offline
...
run folder: /tmp/claude-0/s/215596029020/scratchpad/chain/spec-data/runs/run_01MB4MNGGMN29C0AS8XWMD1RMK
run id: run_01MB4MNGGMN29C0AS8XWMD1RMK
status: approved
gates: {'g2': 'approved (headless), look 2 taken as recommended'}
pack hash: e292b3a380864a1b84fd13228a3c20a0479d5831ab502a96cf42d717a8105936
```

The middle of that output is one `llm_call` log line per model call (about 60 lines). Each line says `mode=mock`, `cost_micros=0` and `model=gpt-6-luna`. The run took about 4 seconds (23:30:49 to 23:30:53, from the log timestamps). SEEN.

Harness check (`harness-check.out`, first 10 lines):

```
Checking Laundry Plan
Practice model: no real AI, no cost. Set LLM_MODE=live for real models.
Blocked: this book cannot be built yet.

Must be solved first
  M1  This Mac lacks a tool the harness needs.
      What to do: Install Node 24.3 or later and git.
      at Node 22.24.0
  M2  The libraries of the app template are not installed.
      What to do: Run pnpm install in harness/template.
```

Harness check, last 10 lines:

```
  listReports: area reports, only reads, a second send: none, waits 10 s
  getReport: area reports, only reads, a second send: none, waits 10 s
  listClosedDays: area closed_days, only reads, a second send: none, waits 10 s
  getClosedDay: area closed_days, only reads, a second send: none, waits 10 s
  blockMachine: area machines, writes, a second send: state, waits 10 s
  shared me: kept in memory, belongs to the user, emptied on sign_out, other_user, loaded again on nothing
  motion: confirm 240 ms ease-out, enter 180 ms ease-out, press 100 ms ease-out; press comes from the touch feedback
  navigation: a bar at the bottom; it stands on SCR-001 ... SCR-012 (where PlacesBar is used)

Estimate (a guess): USD 43.33, 117 minutes. A guess, not measured: ...
```

The `check` command writes to an `os.tmpdir()` folder and deletes it afterwards (`harness/src/cli/commands/check.ts:21-33`). It does not touch the repo.

---

## 2. Stops and confusing steps

| Step | Command | Message | What I expected |
|---|---|---|---|
| Flow stop | flow.py, I stopped it by PID after about 2 minutes | No error. All three services were up. | I had planned to run to 15 minutes. I stopped early because the rest needs a browser and the chain was done offline. |
| Port check | `curl .../ui/` on 8120 and 8130 | 404 | My own check used the wrong path. The flow prints `http://127.0.0.1:8130/` and `:8120/` (no `/ui/`), and both answer 200 at `/`. Only Compass has `/ui/`. |
| Orphan Research | kill of the flow.py process (PID 31409) | Port 8120 still answered 200 after all flow processes were gone. | The Research child should stop with the flow. A process `agents/research/tests/e2e/fake_app.py --port 8120 --data-dir .../data/practice/research` (PID 31413, parent PID 1) kept the port. |
| Repo `data/` | flow.py start | Flow created `data/practice/{spec,research}` in the repo at 23:29. | My brief said never create `data/` in the repo. `CLAUDE.md` says `data/` is runtime in the main checkout, so creation is expected. I removed it to keep the repo as the brief asked. It comes back on the next run. |
| Research practice | flow.py log | `TEST FAKE on http://127.0.0.1:8120/` | Practice Research returns made-up sources. The flow prints a warning about this, but a tester who reads only the port list may take it for real Research. |
| Headless gate | bench run | `gates: {'g2': 'approved (headless), look 2 taken as recommended'}` | Gate 2 is the user's yes. Here the bench approves it and picks look 2 itself. Fine for a test, but it hides the user step. |
| Mock model name | bench run logs | `mode=mock model=gpt-6-luna` | A stand-in name. Clear enough, but it looks like a vendor name in the logs. Not a leak: the mock is local. |
| Harness exit code | `node src/cli/main.ts check` | exit 2 with `Blocked:` | Expected: exit 2 means blocked. Not a crash. |

No crash, no traceback, no hand-over that failed with an error. The bench run and every bookcli call exited 0.

---

## 3. The one-app walk

App: the stand-in small laundry room (`docs/compass/outputs/stand-in-package-small-laundry-room.json`, top keys `export, session, brief, consumer_views, structure, brief_versions, interview, sources, contributors, change_sets, spend`). SEEN.

| Step | Output file | Hand-over right? |
|---|---|---|
| 1. Compass package (input) | `docs/compass/outputs/stand-in-package-small-laundry-room.json` | Yes, as input. The package has the user's lines. |
| 2. Spec bench run, offline, no Research | `<scratch>/spec-data/runs/run_01MB4MNGGMN29C0AS8XWMD1RMK/` with `input.json.gz`, `book/records.json`, `book/START.md`, `book/looks/*`, `book/works/*`, `book/build/plan.json`, `checkpoints/*.json` | Partly. The book exists and has 12 screens (SCR-001 to SCR-012), 8 paths, 30 rules, 7 things, 12 routes, 25 server calls. But 677 lines are in `records.json`. 264 are flagged as "in no record" (B-4001). |
| 3. `book show` / `trace` / `why` | stdout only | Yes. `why SCR-001` gives the full origin chain back to the bench calls. |
| 4. Verify | none | Not run: Spec does not import Verify and the flow does not start it (`scripts/flow.py:41`). |
| 5. Harness check | `chain/harness-check.out` | Blocked before any screen work. The check reads the book and reports 5 must-fix items (Node, template libraries, Chromium, sandbox) plus the open points from the 264 flags (B26). |

Facts from the book that are good:

- 0 of the 264 flagged lines carry the "The user said it." mark. SEEN. All 215 "said" lines in the book are used or in `not_needed`. So the user's own words are not dropped. INFERRED from `records.json` mark counts (`said` 215, `usual` 321, `guess` 130, `open` 11) and the flag text.
- `why` gives an exact origin for every line of `SCR-001`. SEEN.

---

## 4. Findings (block 40)

### B-4001 · 264 package lines flagged "in no record" and passed to the harness as open points

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every app | FIXED | M | SEEN |

- Missing: a rule that every package line is used, or listed in `not_needed` with a reason, before the book is written.
- Proof: `packages/spec-core/src/mde_spec_core/book/checks_base.py:85-106` (`every_line`, check 1). `FLG-001` to `FLG-264` in `chain/book-show.out` (SCR 63, FTR 196, LOOK 4, FLW 1). Harness `B26` lists the first five in `chain/harness-check.out`.
- Harm: on the laundry app, `FTR-001.done_when.1` says "Two phones of different flats show the same day with the same names, and a booking on one appears on the other within 10 seconds." The book does not use it, and the harness shows it as an undecided open point. Agent 5 can ask the user about something the user already said, or build without it.
- Filled by: agent 3 by code. The repair step (`step_connect.py:130-134`, `flag_holes`) should either use the line or move it to `not_needed` with the reason the check asks for.
- Simplest fix: in `every_line`, flag only lines whose mark is `open` or `guess`. For `usual` lines, send them back to repair asking for a `not_needed` reason. (GUESS that this covers all 264; check after the change.)
- Cost: no question to the user. Repair calls: about one extra call per flagged batch. Time: small.
- My decision: fix before the morning test. The number of lines left unused in a real run is unknown (GUESS), because this run used offline stand-ins.

### G-4001 · The chain has never been run with a real Research book

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 2 and 3 | every app | FIXED | S | SEEN |

- Missing: a test where Research output goes into Spec. This run used `research: none` (`bench run` without `--research`, thin lane) and the flow's Research is a test fake.
- Proof: `bench-run.out` line 2 (`research: none (...)`). `.cache/flow/research.log` (`TEST FAKE`). `agents/research/tests/e2e/fake_app.py`.
- Harm: Spec's Research lane is untested. The screens for a 60-screen app would have no research-backed sheets (`meta.research_sheets` is `{}`, SEEN), so the look and the words come only from Compass.
- Filled by: the morning test (section 09) runs `bench run --research <research.json>` with a real Research run. No new agent.
- Simplest fix: add a step to the morning test: run Research once on the laundry app, then Spec with `--research`, then compare `meta.research_sheets` and the number of flags.
- Cost: one real Research run (money, see 09) and about 10 minutes of time.
- My decision: run it in the morning test, not now.

### G-4002 · The harness check is blocked on this machine for five reasons

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 | every app | FIXED | S | SEEN |

- Missing: a single setup line for agent 5's tools. The check lists them one by one.
- Proof: `chain/harness-check.out` lines 4 to 19: M1 Node 22.24 (needs 24.3+), M2 template libraries not installed, M5 Chromium not installed, M6 not built, M7 the sandbox for agent commands does not work (`sandbox-exec` not found; the check's text says "This Mac", which is the wording of the check, not of this Linux box), and B24 font files missing.
- Harm: nothing is built yet. A first run on the Mac would stop at the same points.
- Filled by: the owner, with the commands the check prints. Not agents 1 to 4.
- Simplest fix: put the five commands in the morning-test note (`09-morning-test.md`, to be written by the lead).
- Cost: none for the code. Install time, disk, and Chromium download.
- My decision: install before the morning test. I did not install anything here.

### G-4003 · Harness cost estimate is 3x to 6x the live ceiling

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 5 | every app | AGENT 5 DECIDES | S | GUESS |

- Missing: a cap that agent 5 reads before it starts a build.
- Proof: `chain/harness-check.out`, last line: "Estimate (a guess): USD 43.33, 117 minutes" for 12 screens and 9 call areas. Ceiling: `CLAUDE.md` rule 3 (USD 8.00 total live spend; `LLM_BUDGET_USD` default 6.00).
- Harm: a live harness run on the laundry app would break the owner's ceiling: USD 43.33 is about 5.4 times USD 8.00. A 60-screen app would cost more still. This is agent 5's estimate, so it is a GUESS, but a large error would still leave it above the cap.
- Filled by: agent 5 (its own estimate). The money rule is the owner's.
- Simplest fix: do not run the harness live in the morning test. Run the check only (offline). Keep the estimate in the report, label it a guess.
- Cost: none.
- My decision: do not run the harness live. This is the most important money fact in this run.

### B-4002 · Headless bench picks Gate 2 and the look for the user

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app (test path only) | FIXED | S | SEEN |

- Missing: a marker that the test approval is not the user's approval, everywhere it shows.
- Proof: `chain/bench-run.out`, line `gates: {'g2': 'approved (headless), look 2 taken as recommended'}`; status `approved`.
- Harm: a tester reads "approved" and thinks the user approved the plan. In the product, Gate 2 is the user's yes (`CLAUDE.md` rule 6 for the Python engines).
- Filled by: agent 3 by text: change "approved" to "approved by the test" in the status line.
- Simplest fix: one string change in the bench output.
- Cost: none.
- My decision: fix the wording; do not change the gate.

### B-4003 · Killing the flow leaves the Research test fake on port 8120

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 to 4 (flow) | every test run | FIXED | S | SEEN |

- Missing: the flow stops every child process it started.
- Proof: process list after killing PID 31404, 31406, 31409, 31412, 31414: PID 31413 (`fake_app.py --port 8120`, parent PID 1) still listening. Port 8120 answered 200 until I killed 31413.
- Reproduce: `env -u LLM_MODE uv run python scripts/flow.py compass research spec`, note the PIDs with `ps -ef | grep flow`, kill the flow.py PID only, then `curl -s -o /dev/null -w %{http_code} http://127.0.0.1:8120/` gives 200.
- Harm: the next `just flow` gets a port clash or an old fake. A tester may think Research is up when it is an old fake.
- Filled by: the flow script (`scripts/flow.py`). Not an agent.
- Simplest fix: on exit, stop the Research child by its process group.
- Cost: none.
- My decision: fix before the morning test, because the test relies on a clean stop.

### Counts for this run

| Level | Count | IDs |
|---|---|---|
| MUST | 3 | B-4001, G-4001, G-4003 |
| WORTH IT | 4 | B-4002, B-4003, G-4002, P-4001 |
| IDEA | 1 | I-4001 |

### P-4001 · Check 1 repair asks for a line, not a reason

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app | FIXED | S | GUESS |

- Missing: the repair prompt does not say that an unused line needs a `not_needed` entry with a reason.
- Proof: `checks_base.py:94-104` gives the fix text "Use it, or say in one sentence why the app does not need it." The repair prompt itself was not read (DID NOT READ). GUESS that it asks for the line and not the reason.
- Harm: the same as B-4001.
- Filled by: agent 3, prompt change.
- Simplest fix: in the repair prompt, add: "For each line not used, add an entry in `not_needed` with a one-sentence reason."
- Cost: none in questions. Calls: the same repair call. Context: a few lines.
- My decision: test with the morning run. Do not change it yet.

### I-4001 · Print the count of unused lines in the bench summary

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | owner testing | SUGGESTION | S | SEEN |

- Missing: the bench output lists 264 flags only inside `book show`.
- Harm: the tester may not notice how many lines are unused.
- Filled by: the bench output, by code.
- Simplest fix: one line in `bench run` output: "N package lines unused (see book show)".
- Cost: none.
- My decision: not recommended now. Speculation.

---

## 5. DID NOT RUN

| What | Why |
|---|---|
| Compass conversation (questions, Brief) through `/ui/` | Needs a browser and a person. I checked only that `/ui/` answers 200. |
| Research as a real run | Practice Research is a test fake, and the bench run used `research: none`. |
| Web (`flow.py web`) | Needs pnpm install. The brief said it is optional. |
| Verify (agent 4) | Spec does not import it, and the flow does not start it (`scripts/flow.py:41`). |
| `pnpm install` in `harness/template`, Chromium, any harness build or phase after `check` | The check blocks on Node 22 and on missing tools. I did not install anything. |
| Any real model call, live mode, keys | Brief rule. `LLM_MODE` was unset for every command. `.env` was never opened. |
| Full test suites | The collectors ran them (see the notes folder). |
| `MDE_ENV_FILE` | Not needed. |
| `docs/` other than this note | Not changed. Only this note was written. |
