# Current state (read this first)

Written 2026-11-11 (evening) on branch `feat/research-yield`; updated 2026-11-13 and 2026-11-14 (see the banners just below). Keep it current: when the branch, the focus or what is open changes, update this page in the same commit (CLAUDE.md, resume protocol). Everything here was checked against the repository on that date; where something was **not** checked it says so. `git log -1` tells you how far the branch has moved since.

> **2026-12-24 (latest): what agents 1 to 4 must hand to agent 5 is mapped item by item, for small and medium apps, and tried once.** Read `docs/frontend-engine/CONTEXT-MAP.md`: four layers (global, shared by a few, one screen, ideas), what is missing today and from whom, what to stop sending, the order of work. Nine test builds are in `docs/status/context-audit-2026-12-22/build-test-2026-12-24.md`: with today's text the screens look finished, but the booking cannot be completed because the screens do not agree on a name. New findings SPC-22 to 29, PCK-14 to 17, RES-13, DSG-12, VER-01 to 04 in `findings.md`; decisions D-269 to D-272 are a direction, **no code is changed yet**. Next: step 1 of the map's section 14 (the ready-made sign-in, code, profile and settings screens), plain code and data, no credits needed; it waits for the owner's go. Safe point `pre/context-map-20261224`.

> **2026-12-23 (night): the website, version 5, is finished for this round** in `apps/web/app` on `feat/combined-work` (not merged into `main`; safe point `pre/web-studio-finish-20261223-2109`; decisions D-260 to D-267). Homepage, sign-in (an example, no accounts), projects, settings, the five steps of a project, everything that can go wrong (`/dev/situations`), and the connection to Compass, Spec and Research in the dev server. An own idea was walked with the real Compass and Spec in practice mode to an approved plan. The build step is a labelled example, because the coding engine does not exist yet. Look at it: `cd apps/web/app && pnpm dev`, http://127.0.0.1:5180; with the agents: `docs/api/website-connection.md`. What is open is listed in `PROGRESS.md`, "Website version 5". Nothing live was run and nothing was spent. **Not online:** that needs a sign-in provider, a domain and a server in place of the dev server's proxy.

> **2026-12-23 (afternoon): the `.claude/` folder is gone and every tool cache lives in `.cache/`** (D-258, D-259; safe point `pre/cleanup-20261223-1539`). The roster, procedures, path rules and chat history are plain documents in `docs/ai/` (start at `docs/ai/README.md`); `just clean` (or `uv run python scripts/clean.py`) removes caches and build output and nothing else. Branches are unchanged: `main` and `feat/combined-work`.

> **2026-12-23 (earlier): there are two branches, `main` and `feat/combined-work`, and all work is on `feat/combined-work`** (pushed, not merged into `main`; D-256). It now also holds `feat/frontend-engine-inputs` (the front-end engine examples), `feat/web-studio` (website V5; its handoff in `docs/frontend/handoff-2026-12-23/` goes on here, not on `feat/web-studio`) and `main` at 17d42bf. Every other branch and worktree was deleted after checking its tip is in this branch; all tags are kept; safe point `pre/combine-all-20261223-1441`. From now on no AI creates a branch on its own: work on the checked-out branch; a new branch only for a complete overhaul, with the owner's yes (D-257, `CLAUDE.md` "Commit checkpoints"). The banners below describe the parts; where they name another branch, that work is now in `feat/combined-work`.

> **2026-12-23 (front-end engine input): what agent 5 will receive is written down on branch `feat/frontend-engine-inputs`, not merged into `main`.** Start with `docs/frontend-engine/README.md`: three complete example packs (16, 58 and 134 screens), one page on what each agent gives to the next, one page on the whole project. The packs come from the real engines offline, with answers written by coding-assistant subagents (label STAND-IN, D-242); nothing live, nothing spent. Main finding: the reading limit of 28,000 tokens per task is too small for the medium and the big app, and Spec then makes no pack (D-244). Engine defects found on the way are open (D-246). Agent 5 itself is neither designed nor built: the owner draws its architecture. Next decision number: D-248 (D-247 is used by commit f4e13ac of another session; its entry is not in the log yet).

> **2026-12-23 (earlier): all of the day's work is combined on branch `feat/combined-work` (pushed, not merged into `main`).** It holds `main` at `afadda1` and the five branches `feat/compass-context`, `feat/compass-context-fixes`, `feat/research-improve`, `feat/spec-improve` and `feat/web-app` (D-239; safe point `pre/combine-branches-20261223-1003`). The banners below describe the parts. Decision numbers changed on this branch only: the website's D-235 and D-236 (were D-207 and D-208), the design assets' D-237 (was D-206). Offline checks on the combined tree: full offline suite 13,093 passed, 1 failed, 8 skipped, 47 xfailed (the one failure was a stale check for `apps/web/app/.gitkeep`, fixed in ad30fae; the web console tests then pass, 199 of 199); ruff, format, import layers and docs check pass. Not run here: integration, end-to-end, pyright, the website's own tests (its files are identical to `feat/web-app`), anything live. The "Parallel agent sessions" section of `CLAUDE.md` names branches that were never created; it waits for the owner (D-239).

> **2026-12-23 (Website, later): the background is now ChatGPT's V3 "Living Meadow" on its exact photographs, merged into `feat/combined-work`** (D-238). The owner's V1 to V3 files came on `main` (afadda1, D-237); V3's motion is ported line by line to TypeScript in `apps/web/app/app/scene/living/` (day and night, the sun/moon and pause buttons, V3's glass and type tokens), the drawn Three.js meadow and the importer are removed (tag `pre/v3-reference-20261223-1019`). Checked against V3's own page with the interface hidden: night pixel-identical, day 0.3/255 mean difference. The pages themselves now follow V3 too (homepage first screen on V3's own geometry, workspace, sign-in; `PROGRESS.md`, website section).

> **2026-12-23 (Website): the website, version 4, is built on branch `feat/web-app` (not in `main`).** React 19 and TypeScript in `apps/web/app/` (ADR 0019 stack): homepage with a living Three.js meadow in four lights, the typing transition (box left, phone right, as in Emergent, Lovable and Replit), sign-in, projects and the workspace through both approvals to the hand-off, all as a front-end demo with example data. Start with `docs/frontend/WEBSITE-V4.md` (brief, screens, quality bar), then `apps/web/app/README.md` (run it). Decision D-235 explains the place and the layout side; ChatGPT's files were not on the Mac, so the meadow is drawn in code. Run: `cd apps/web/app && pnpm install && pnpm build && pnpm preview` (http://127.0.0.1:5190). Merging into `main` waits for the owner.

> **2026-12-23 (Research): Research improvements on branch `feat/research-improve`, not merged into `main`** (D-206 to D-211, safe point `pre/research-improve-20261223-0209`). Offline only, no key: robots.txt by our own RFC 9309 matcher (the D-200 failures are gone), store purchase rules only for digital goods, the extractor told the app kind (`rsch.extract.*` v3), Brief conflicts only from facts about this app, `not_measured` lane score, `evidence_basis` on every item, and the extraction retry fixed. Read `docs/research-agent/improvements-2026-12-23.md`. Open: a live run to measure the prompt change, and the owner's yes to merge. Other sessions work on Compass (prompt 13) and Spec (`feat/spec-improve`) at the same time; decision numbers are split D-206 to D-214 Research, D-215 to D-224 Compass, D-225 to D-234 Spec. This Mac's disk was full on 2026-12-23: run one test suite at a time.

> **2026-12-23 (Compass): prompt 13 and a second wave are done on branch `feat/compass-context-fixes` (pushed, not merged into `main`).** Six context fixes (CMP-01, 02, 04, 05, 08, 09, 14), Compass's live entry points follow `MODEL_ROUTES` for any vendor, the repairable halves of BUG-21 and BUG-23, structure problems in plain words, and the Compass type check green (0 errors). Everything is proven offline only: the live checks to run when credits return are in `docs/runbooks/compass.md`, "First live checks after prompt 13". What changed and the numbers: `docs/packages/compass.md`, "Context fixes"; progress: `PROGRESS.md`, "Compass context fixes"; decisions D-215 to D-224 (Research took D-206 to D-214 and Spec D-225 to D-234, agreed between the sessions). Warning for every session: `scripts/dev_db.py` starts a Docker container whenever the Docker daemon answers, which contradicts CLAUDE.md's "never touch Docker Desktop state"; on 2026-12-23 it did so once during a test run, and the container, network, volume and the image it pulled were removed right after.

> **2026-12-23 (Spec): the Spec agent's context repairs are on branch `feat/spec-improve`, not merged into `main`** (owner's overnight request; D-225 to D-230; safe point `pre/spec-improve-20261223-0220`). Start with `docs/spec-agent/improvements-2026-12-23.md` (before and after numbers, what is still open). Spec now reads Research's typed data and partial runs, writes a correct and safe API contract with sign-in operations, puts real screens before template ones and follows the person's own "day one" and "can wait" words, builds sign-in in every app, and ships personas, journeys, the platform versions and one chosen design direction. Offline only: no live run judged it. The Compass session's `feat/compass-context-fixes` and the Research session's `feat/research-improve` were worked on the same night; all three branches need the owner's yes to reach `main`. Run test suites one at a time on this Mac (D-230: the disk filled when several ran at once).

> **2026-12-22: `main` holds every branch and its offline, integration and end-to-end tests pass on Windows** (D-203; numbers and what was not checked: `PROGRESS.md`, "`main` verified on Windows"). Two Windows bugs were fixed: Spec pack files lost their hashes to CRLF, and the Research data folder was not locked. The next decision is D-206. **Website work (2026-12-23): start with `docs/frontend/CLAUDE-FRONTEND-HANDOFF.md`**; the stack is ADR 0019 (D-204), version 4 goes in `data/design-references/Claude Frontend/04 Claude/` (D-205), and nothing is built yet. This Windows laptop has no installed PostgreSQL; point `MDE_PG_BIN` at the binaries of the `pgserver` wheel (Python 3.12, `docs/runbooks/troubleshooting.md` section 1).

> **2026-12-22 (later): the context the three agents give a code generator was audited. The answer is "not enough yet", and the research is saved so that nobody repeats it.** Before changing Compass, Research or Spec, read `docs/status/context-audit-2026-12-22/README.md` (the answer in plain words), then `findings.md` beside it (78 open findings, each with its place in the code, the change and the proof), `context-contract.md` (what each agent must hand over) and `recheck.md` (measure again in seconds). When a finding is fixed, mark it there in the same commit. Nothing is fixed yet. The proposed first step is plain code in the Spec contract and the Research reader, without live cost; it and the separate Design step wait for the owner's yes.

> **2026-12-22: state check after a month's pause. Read `docs/status/project-status-2026-12-22.html` first (open it in a browser).** `main` equals `origin/main` (the status page commit on top of `bd2dbb9`): `feat/spec-finish` was merged into `main` on 2026-11-20 (owner approved), so Compass, Research and Spec are all in `main` and every "active branch" line below is history. The Spec agent's newest state is in `docs/spec-agent/README.md` and `BUILD-PLAN.md` (9 live runs, USD 1.68 booked on the other laptop; edge suite green; Bench browser check passed); decisions run to D-202 (next is D-203). This Mac has **no `.env` and no model or search key** (D-191: it is a fresh clone; the `.env` stayed on the other laptop), no `data/` and no `agents/research/.runtime/`, and `just` is not installed (use the `uv run` lines in `justfile`). The workspace folder was renamed from `untitled folder` to `Men-Gen Workspace`; the six worktree links and the `.venv` script paths were repaired locally on 2026-12-22 (not in git). Later the same day the owner said "make sure main is up to date and we will be working on it": the 2 commits that were only on `origin/feat/spec-agent` (session-export refresh and the `CLAUDE.md` line loading `.claude/sessions/REFERENCE.md`) were merged with `--no-ff` (safe point `pre/main-sync-20261222-1035`), so every branch on `origin` is contained in `main` and the work continues from `main` (D-202). The branch and commit rules in `GLOBAL_RULES.md` are unchanged.

> **2026-11-14 (later): the active branch is `feat/spec-agent`.** The Spec agent is built offline through S6b and the live proof has started: eight single live runs are saved, none of them scored, and the spend record reads USD 1.26 of the USD 5.00 cap. Section 2 is the current focus; the Research agent is in section 2b. Decisions D-174 to D-188. Start with `docs/spec-agent/README.md`, then `docs/spec-agent/BUILD-PLAN.md`.

> **2026-11-14: `main` is up to date.** The owner asked for everything to be pushed to `main` and for at most 3 branches to remain (D-173). `feat/llm-providers` was merged into `main` with `--no-ff`; the merged side branches were deleted (their tips are listed in D-173, restore with `git branch <name> <hash>`). Branches now: `main`, `feat/llm-providers` (still the branch for ongoing work, same content as `main` at the merge) and `backup/compass-v2-20261110-0036` (the Compass v2 checkpoint). The old `main` is tagged `pre/main-sync-20261114`. Everywhere below that says "never merged into `main`" or "`origin/main` holds the older tip" describes the state before this date.

> **2026-11-13 (later): the active branch is `feat/llm-providers`** (cut from `feat/research-depth` at tag `pre/llm-providers-20261113-2128`). The owner asked that every agent and engine be independent of the model vendor (CLAUDE.md rule 14, D-171) and that the Research agent be tested on Claude while the OpenAI account has no credits. Done: a second provider and a per-call router in the gateway, the vendor on every price row, `MODEL_ROUTES` as the switch (`MODEL_ROUTES=claude-haiku-5-5` for Claude, `MODEL_ROUTES=gpt-6-luna` for OpenAI, in the launch environment, never `.env`), and live runs on Small, Medium, Big and Porto. **Start with `docs/research-agent/claude-provider-test-report-2026-11-13.md`**; the saved outputs are in `docs/research-agent/outputs/claude-2026-11-13/`. Findings that shape the next work (D-172): Claude needs the lowest thinking level raised to medium (`effort_floor` on its price row) or it over-fills fields; two schemas needed provider-side handling for Claude's structured-output limits; the Sonnet checker failed the planted-error bar. The Research period was restarted on 2026-11-13 with a USD 4.95 total (USD 4.66 booked, tripwire reached): **restart the budget on the Budget page before any new run**. Saved search provider is Tavily again. Open: a cross-vendor test when OpenAI credits return, Medium and Big on Tavily, the Spec engine must treat statements without a Research id as assumptions (consumer probe), and Compass still names the OpenAI model.

> **2026-11-13: the active branch is `feat/research-depth`** (cut from tag `pre/research-depth-20261112-2220` after the owner approved the Research overhaul, D-156). Work list: `PROGRESS.md`, "Research depth". **Start with `docs/research-agent/depth-overhaul-as-built-2026-11-13.md`** (what changed, the live runs, the target table, what is not proven). Money rule D-157, credits D-158 and D-164, provider choice and what stopped the live proof D-170: **the OpenAI account has no credits left (HTTP 429), so no live call works until the owner adds credits**; the Medium run on the final code, the consumer probe and the Porto run are still to do (about USD 1.7 of model and search cost). The Research app is stopped; start it with `RESEARCH_LIVE_BUDGET_USD=5.50 RESEARCH_TRIPWIRE_USD=5.00 uv run python scripts/research_app.py start` (4.68 of that is booked). Everything below that says `feat/research-yield` is the state at the start of this task.

If you are a fresh AI session with no memory of this project: this page, then the reading order in section 7, is all you need. Nothing important lives only in someone's private notes.

## 1. What this repository is

**Mobigen**, an enterprise AI mobile-app builder. This repo is its front half, the **Context Engine**: a user talks to it, it interviews them, writes a plain-language Brief (Gate 1), researches the web, writes one detailed `APP_SPEC.md` (Gate 2) and hands it to a frontend engine built elsewhere. We stop at the hand-off. One-page picture: `docs/architecture/overview.md`; rules: `CLAUDE.md`.

Three things live side by side here:

| Part | Where | State |
| --- | --- | --- |
| **Context Engine** (the original six-step pipeline: discovery, flow with two gates, spec builder, spec loader, gateway) | `packages/`, `apps/context-api`, `apps/llm-gateway-api`, `apps/cli` | built end to end and verified offline in mock mode (snapshot of 2026-11-08, the `init` commit). Live batches L0, L1, L2 were run; L3 and L4 were not (`PROGRESS.md` Phase 4) |
| **Compass** (the Discover agent: AI-planned interview, Brief with structure, tiers, test UI) | `agents/compass/`, `apps/web/` | built through v2 and the size-aware Brief (ADR 0016, 0017; PROGRESS sections "Compass ..."). Phase S8 (prefetch) was deliberately not built. Never merged into `main` |
| **Spec agent** (`mde_spec_agent`: turns an approved Compass Brief and Research into the Spec Pack) | `agents/spec/`, `packages/spec-core/`, `packages/compass-intake/`, `agents/verify/`, `apps/spec-bench/`, `evals/spec/` | **the active work** (section 2). Built offline; live proof under way, none of it scored |
| **Research agent** (`mde_research_agent`: plan, search, read pages, code-verified quotes, second-model check, `research.json`) | `agents/research/`, `apps/research-console/`, `scripts/research_app.py` | previous focus (section 2b). Offline-complete; live-tested on the Small example only |

## 2. What we are working on right now: the Spec agent

Spec turns an approved Compass Brief plus Research into one static folder of files (the Spec Pack). It tells the front-end engine what the app is and does, never how it looks. Packages: `agents/spec/` (`mde_spec_agent`), `packages/spec-core/`, `packages/compass-intake/`, `agents/verify/` (the Verify agent for deep packs, injected through a port), `apps/spec-bench/` (the front end) and `evals/spec/` (the proof tools). Read in this order: `docs/spec-agent/README.md`; `docs/spec-agent/BUILD-PLAN.md` (phases, exit checks, proof-gate status); the design in `docs/architecture-v3/19-spec-big-apps-bench-and-result-first.md`, then 18, 17, 16, 15; the HTTP contract in `docs/api/spec-agent.md`. Decisions D-174 to D-188 are in `DECISIONS.md`; progress lines are in `PROGRESS.md`, section "Spec agent".

**Where it stands (2026-11-14).** The build is in git through S6b, offline. The edge-case suite (`tests/edge`, 200 fixture cases) is built; on the working tree that day it gave 208 passed, 68 xfailed and 1 failed. The live proof has started: eight single live runs are saved in `docs/spec-agent/outputs/live-2026-11-14/` (six Quick, one Standard, one Thorough with Verify). None is a scored proof gate. Spend: USD 1.26 by the spend record, against the USD 5.00 cap (tripwire 4.50), read by `scripts/spec_spend_check.py` on 2026-11-14.

**How to run it (Mac, zsh).** The live-mode setting and the money cap come from the launch environment, never from `.env`. Live runs are started by the owner or the lead (CLAUDE.md rules 3 and 13): `LLM_MODE=live` is the only way to go live; the cap is `SPEC_LIVE_BUDGET_USD` (5.00 when unset, as the spend check reads it) and the tripwire is `SPEC_TRIPWIRE_USD`.

```
just spec-test                                                  # Spec and Verify offline suites (mock, no money)
just spec-bench-test                                            # the Bench front end's tests
uv run pytest tests/edge -m "not live and not integration" -q   # the 200-case edge suite (offline)
uv run python -m mde_spec_agent bench auto                      # list the Compass and Research pairs it would propose
uv run python scripts/spec_app.py start                         # the Bench, detached: http://127.0.0.1:8130/
uv run python scripts/spec_app.py status                        # also: logs, stop, restart
just spec-dev                                                   # the same app in the foreground, port 8130
uv run python -m mde_spec_agent bench run --input <id> --offline   # one run, no model, no money
uv run python scripts/spec_spend_check.py                       # spend record and period ledgers (read-only)
just spec-fake                                                  # TEST FAKE app on port 8150 (mock, no key)
```

`bench run --input` takes a path, an id or `synth:<name>`. Without `--offline` the run is live and needs `LLM_MODE=live`.

**Open, in the order that matters:**

1. The proof gates. PS-0 to PS-2 have no saved report. PS-3, PS-5 and PS-12b each have a live run that was not scored. PS-4, PS-6 to PS-8, PS-10, PS-11, PS-12a and PS-12c are not run. The list is in `BUILD-PLAN.md`, "Proof gates".
2. The edge suite is not green. `tests/edge/test_fn_more_cases.py::test_fn_31_…` expects two calls to the integrations lane (one re-ask) and gets one. The working tree also has four uncommitted files that are not part of this page (`orchestrator.py`, `steps_code.py`, one test, `form_words.yaml`). The failure has not been checked on a clean HEAD.
3. The Bench was never opened in a real browser. `agents/spec/tests/e2e/browser_check.py` exists; it needs Playwright and a browser, and no result is saved.
4. Screen lacks doc 15 section 5.7a type-specific fields.
5. G1.5 "change" moves are recorded but not applied. Verify runs the final stage in the service and class A patches only.
6. The Thorough report `run_01M7CQCXT7XKPQKGVVT7JGYTQH.report.json` is in the outputs folder but not in git yet.
7. The report (`docs/spec-agent/REPORT-<date>.md`) is not written. `docs/api/spec-agent.md` exists.
8. Tags: only the safe point `pre/spec-agent-20261114-0258` (on `main` 4f16ded). No phase tags are set.
9. Branches: `feat/spec-agent` is a fourth branch next to `main`, `feat/llm-providers` and `backup/compass-v2-20261110-0036`; D-173 asked for at most three. Nothing is merged into `main` without the owner's yes.

## 2b. Previous focus: the Research agent

A standalone app (live models and the live web only). It reads an approved Compass export, plans research topics, searches (Tavily primary, Serper failover and bounded second opinion), reads pages with our own fetcher, extracts facts whose **quotes are verified by code**, has a second model check every fact, and writes `research.json` (`research.v5`) plus an evidence file and a Markdown report. Package README: `agents/research/README.md` (read it; it has the layout table). Design: `docs/architecture-v3/13-research-agent-design.md` and `14-research-proof-plan.md`. ADR 0018. HTTP contract: `docs/api/research-agent.md`. Runbook (how the owner tests it): `docs/runbooks/research-agent.md`.

How it got here, in order (decisions in `DECISIONS.md`, progress in `PROGRESS.md`):

1. **Build** (prompt 05, `docs/build-prompts/05-...`): D-125..D-131, branch `feat/research-agent`.
2. **v5 standalone live-only app** (prompt 06): D-132..D-139, branch `feat/research-agent-v5`. D-140/D-141 made live mode a single `LLM_MODE=live` setting (CLAUDE.md rule 13).
3. **First live run** (owner, Small example, yoga studio in Bengaluru): 2 of 11 required slots filled, USD 0.25, 95 s; 5 of 8 acceptance rows failed.
4. **Yield and cost work** (this branch, `feat/research-yield`, D-142..D-153; owner's plain-words report: `docs/research-agent/yield-and-cost-report-2026-11-11.md`, the second opinion it answers: `docs/research-agent/second-opinion-cost-and-yield.md`). Fixed: a page ceiling that starved topics, double-encoded page text that made rupee prices fail the number check, the city on every query, quoted searches sent as one phrase. After the fixes the Small run fills 6 to 8 of 10 required slots with Tavily (about USD 0.30 a run).
5. **Provider decision (D-152):** Tavily stays primary. Serper is 4 to 8 times cheaper but its yield was lower (2 to 8 slots, fetch timeouts). The owner's rule: adopt a cheaper provider only if it fills at least as many slots. `settings.json` holds `tavily`; a change applies only after `uv run python scripts/research_app.py restart`.

**Open, in the order that matters:**

- Medium and Big live runs with the new code (the owner runs live tests from the app's own front end; their ceilings already satisfy the new page rule). A Serper run needs a time check on Medium.
- The quality gate (`python -m mde_research_agent.compare OLD NEW`) cannot judge one run against one run (D-143); it needs several runs per side. Do not tune code to make one comparison pass.
- Left on purpose (D-153): the run's own cost is 1 to 6% under the ledger when a model call fails or is repaired; RV-17 flags an event whose label equals a quote over 30 characters; the checker said "not supported" on under 1% of items in every run, which is **unproven, not healthy**; the cost estimate is still a table overridden by measured medians.
- Front end stage 2 (results, spot-check, tools) is unticked in `PROGRESS.md`, but `apps/research-console/tests/browser/browser_check_stage2.py` exists. Check what is built before assuming either way.
- Not done: the build prompt's final report, the live bake-off (B1) and the B2 iteration runs (`PROGRESS.md`, "Research agent" section).

**Money.** The Research app's own budget is USD 5.00 in total (tripwire 4.50), kept in its own spend record. As of 2026-11-11, USD 1.10 of it was booked. That record is under `agents/research/.runtime/` which is **not in git**, so a clone starts with an empty record; treat the 1.10 as history, not state. The repo-wide ceiling on live spend is USD 8.00 (D-125); the cap in force is `LLM_BUDGET_USD` (default 6.00); the app raises the gateway cap to 6.50 by itself. Live mode is `LLM_MODE=live` and nothing else (rule 13).

## 3. Branches and the remote

`origin` is the GitHub remote. All branches are on **one line of history**: every other branch is an ancestor of `feat/research-yield`, so nothing diverges and there is nothing to reconcile. **Work on `feat/research-yield`** (or a branch cut from it).

| Branch | Tip (what it adds on top of the one above) |
| --- | --- |
| **`feat/spec-agent`** | the Spec agent build (D-174 to D-188), cut from `main` 4f16ded; the tip is the newest commit on the branch (`git log -1`) |
| `main` (`7dd4cb6`) | the Context Engine plus the first Compass; **no `agents/` directory at all**. Deliberately not advanced: nothing is merged into `main` without the owner's yes (`GLOBAL_RULES.md`, last entry) |
| `feat/compass-fix-pipeline`, `feat/compass-fix-facts`, `feat/compass-v2-calls`, `feat/compass-v2-web`, `feat/compass-v2-brief` | the Compass v2 pieces, kept for history |
| `feat/compass-ai-interview` = `backup/compass-v2-20261110-0036` (`51e0c60`) | Compass v2 complete offline (the checkpoint taken before the speed work) |
| `feat/compass-speed-v3` (`bb39f2c`) | Compass size-aware Brief, speed work, and the three approved Compass runs that feed the research agent |
| `feat/research-agent` (`adac885`) | the Research agent build (prompt 05) |
| `review/research-cost-and-console` (`b26dd55`) | an outside review of cost and the console, with front-end requests |
| `feat/research-agent-v5` (`3888a01`) | standalone live-only app, rule 13 |
| **`feat/research-yield`** | **the tip: yield and cost work, this page, the commit-checkpoint policy** |

Tags: `pre/<task>-<yyyymmdd-hhmm>` are safe points taken before risky work (go back with `git switch -c recover/<name> <tag>`); `compass/*` and `research/*` mark finished phases; `checkpoint/*` are named restore points. `git tag -n1` prints each tag's description.

## 4. Things in older docs that are no longer true (do not be misled)

- **The Phase 0 to 5 boxes and the Definition of Done in `PROGRESS.md` are stale.** Phase 3, 5 and the Definition of Done are mostly unticked although `HANDOFF.md` (2026-11-08) says the engine was built end to end. Do **not** "continue from the first unchecked item" of those old sections. Continue from the unchecked items of the section for the active work (section 2: "Research yield and cost", then "Research agent" and "Research v5").
- **`HANDOFF.md` is history** (the Context Engine on 2026-11-08). Its commit hashes (`6c23e1b`, `3f6aa12`, ...) and its tag `contracts-v1` **do not exist in this repository**: the history was squashed to one `init` commit (`fe4da88`, 2026-11-08) when it was put under this remote. `packages/contracts` is unchanged since `init`, so treat `init` as the contracts-v1 baseline. Hashes from 2026-11-09 onward are real. Nobody has created a `contracts-v1` tag; that is the owner's or the lead's call (`GLOBAL_RULES.md`: never move or add tags casually).
- Several `PROGRESS.md` headings say "no push". The owner has since asked for everything to be pushed (`GLOBAL_RULES.md`, last entry, D-154, D-155); branches and tags are on `origin`.
- `CLAUDE.md` still has a "Windows notes" section: the project was built on Windows, the current machine is a Mac (section 5).

## 5. Run it, and what is verified

Mac (zsh). `uv` and `just` are installed; the environment is already synced. Commands are in `CLAUDE.md`; the ones for this work:

```
uv run pytest agents/research -m "not integration and not live" -q    # Research offline suite
uv run pytest apps/research-console -q                                 # its helper and static tests
uv run python scripts/research_app.py start | status | logs | stop | restart   # http://127.0.0.1:8120/
just ci-fast                                                           # lint, typecheck, layers, unit
```

- The Research app uses a **file store** by default (`agents/research/.runtime/`); no database is needed for it. The Context API, `just test-int` and `just test-e2e` need the private Postgres; on this Mac that is `MDE_PG_BIN` pointing at the `pgserver` wheel's binaries (`docs/runbooks/compass.md`, section 1; D-084). Never use port 5432 (other projects).
- Keys live in `.env` (git-ignored, never committed, never read or printed: rule 1). The Research app needs `TAVILY_API_KEY` and `SERPER_API_KEY` as well as the OpenAI key; `uv run mde doctor` says which are present without showing values. A new machine needs the owner to supply them.
- **Not in git, so absent from a clone:** `.env`, `data/` (ledger, private Postgres), `agents/research/.runtime/` (run folders, cassettes, spend record), and any assistant's private memory. The three approved Compass inputs the research agent reads **are** in git: `docs/compass/research-inputs/` (quick: yoga studio Bengaluru; standard: produce marketplace Nashik; thorough: freight fleet India). The live runs' results are summarised in `docs/research-agent/*.md`, but the raw run folders are not preserved.

**Verification record, 2026-11-11 (offline, on this Mac, tree = `10ec543` plus docs only):**

- `ruff check` passes, `ruff format --check` passes (1,223 files), `lint-imports` passes (8 contracts kept, 0 broken), `docs_check` 0 problems.
- **`just typecheck` (bare `pyright`) FAILS: 486 errors, so `just ci-fast` is red** (CLAUDE.md says to keep it green; it is not). 473 are in `agents/compass` (almost all in its tests), 5 in `agents/research`, 4 in `packages/core` (the Windows-only `msvcrt` in a file-lock test), 2 in `scripts/compass_latency_report.py`, 2 in `apps/research-console` (`playwright` is not installed). Not checked: whether `main` is red too. Nobody has fixed these yet; it is its own task (a large one, mostly test typing).
- **The full unit suite (`just test`, offline, excludes integration, e2e and live) passes: 9,694 passed, 6 skipped, 8 xfailed, 0 failed, in 418 s.** The 8 xfails are documented Compass bugs and gaps (BUG-21, BUG-23, GAP-2, GAP-3, GAP-7 and others, named in the test reasons). Integration, end-to-end and the secret-scan suite were not run.
- No live call was made and no key was read while writing this page.

## 6. Rules that bite (the short list; `CLAUDE.md` has all of them)

- Never read, print or commit `.env` or any key. Only `mde_llm_gateway` imports `openai`. No agent frameworks, no agent loops. Web and search content is untrusted: no tools in calls that read it.
- Every LLM call: gateway, versioned call spec, mock handler, deterministic fallback. Money is `Decimal` or integer micro-dollars, never float. No SQLite. No markdown outside `README.md`, `CLAUDE.md`, `AGENTS.md` and `docs/**`.
- **Commit checkpoints** (CLAUDE.md, section of that name; `GLOBAL_RULES.md` section A): before a medium or major task, commit what is pending and tag a `pre/...` safe point; small tasks need nothing extra; a complete overhaul gets a new branch only after the owner's approval. This is only a git safety net; it does not restrict how you work.
- Log non-trivial decisions in `DECISIONS.md` (next number is **D-189**), tick `PROGRESS.md`, update `docs/` with every behavior change (the docs check enforces the index).
- Plain-words reports to the owner: say what is verified and what is not; do not tune code to make a number pass.

## 7. Reading order for a fresh session

1. `CLAUDE.md` (rules, commands, commit checkpoints), then this page. For the current focus, the Spec agent, continue with `docs/spec-agent/README.md` and `docs/spec-agent/BUILD-PLAN.md`.
2. `docs/research-agent/yield-and-cost-report-2026-11-11.md` (the latest work, in plain words), then `agents/research/README.md`.
3. `docs/implementation/DECISIONS.md` from D-125 to the end, and the "Research ..." sections at the bottom of `PROGRESS.md`.
4. `docs/runbooks/research-agent.md` (how the owner runs and reads a run), `docs/api/research-agent.md`, ADR 0018.
5. Background, as needed: `docs/product/context-engine-spec.md` (what), `docs/implementation/BRIEF.md` (how), `docs/architecture/overview.md`, `docs/README.md` (the index of everything), `docs/implementation/AGENT_PROTOCOL.md` (subagents and worktrees), `docs/ai/agents/` (the roster), `docs/ai/rules/` (path rules).
6. `git log --oneline -20`, `git status`, `git tag -n1 | tail -20`.
