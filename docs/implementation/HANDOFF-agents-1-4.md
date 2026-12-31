# Handoff: agents 1 to 4 (2026-12-31)

For the next chat. It writes the implementation prompt, and builds when the owner says so. Read this page, then
[AGENTS-CHECKLIST.md](AGENTS-CHECKLIST.md), which holds every task with its ID. This page holds the context and the
reasoning. **Nothing on the checklist is built yet.**

## 1. Where the files are

- The main folder is on `feat/combined-work`, **far behind** `origin/main`. Do not build on it as it is.
- Build on `origin/main` (`5be05056` when this was written) plus the three documentation commits made after it
  (D-457, D-458, D-459). They were made in the worktree
  `.claude/worktrees/agent-5-harness-requirements-924779` and were **not pushed**. Ask the owner before pushing.
- Never create a branch without the owner's yes (`GLOBAL_RULES.md`). Never force-push or delete.

## 2. The owner and how to work with them

- One person, building with AI coding agents. Short, plain words, the verdict first, honest. Say when an idea is weak.
- The two failures they named: **over-complicating and over-simplifying.** Build what works normally and realistically.
- Ask before a big decision. Inside agents 1 to 4 they have handed over the detail decisions.
- For a big task, say a finish time and deliver a lean complete result first.
- A status question gets quick checks. Ask before a long test run.
- **No privacy, security or safety items** in product findings, reports or questions. The repository's own rules about
  keys and `.env` still apply.

## 3. The product and the flow

Each agent runs after the one before, and each step waits for the person's yes.

`Compass → yes → Research → yes → Spec → Verify → yes → Harness (builds the app)`

| Agent | Folder | Own page (`just flow`) | Takes | Gives |
| --- | --- | --- | --- | --- |
| 1 Compass | `agents/compass` | port 8110, `/ui/` | the idea and the answers | the package (14 parts, every line marked) |
| 2 Research | `agents/research` | port 8120 | the approved package | the research book |
| 3 Spec | `agents/spec` | port 8130 | package and research | the build book; `records.json` is the hand-over |
| 4 Verify | `agents/verify` | none, runs inside Spec | the build book | gaps found and fixed |
| 5 Harness | `harness` (TypeScript) | its own studio | a book folder | an Expo app: Android, iPhone, web |

The website is on port 5180. Gaps in the flow today: no yes is asked after Research; a book run never calls Verify;
and the website flow ends at an approved plan, so the harness is started by hand (`build <book folder>`).

## 4. What was decided

**For every agent**

1. Assume what a normal app would do, show it, and let the person change it at approval. Ask only when a wrong guess
   would change which screens get built.
2. What the person said or chose is used and not changed, unless it cannot work as said; then they are told.
3. The app must be logically right and look premium, never generic or "AI slop". Effects, animation, motion,
   transitions, layout, fonts and images are compulsory, and consistent across all screens.
4. The harness gets more than enough context **and stays free on design.** Suggestions, never hard-coded looks: the
   product makes any kind of app.
5. Up to 60 screens now. 120 and more later. Screen 60 is as deep as screen 1. The first screen is the best one.
6. English first, Hindi later.

**Models and budget** (the owner's words: Sonnet only in Spec and only where it matters; Haiku otherwise; the model or
vendor must be changeable later)

- Claude Haiku 5.5 (`claude-haiku-5-5`) for Compass, Research, Verify and Spec's lighter calls.
- Claude Sonnet 5.6 (`claude-sonnet-5-6`) only for Spec's `deep` calls: `look`, `look_ideas`, `screen_layouts`,
  `screen_works`, `operations`, `patterns`, `settle`, `things`, `ways`. The other eleven are `standard`.
- Engines name a route (`fast`, `standard`, `deep`), never a model. The setting is per process: Spec gets
  `fast=claude-haiku-5-5,standard=claude-haiku-5-5,deep=claude-sonnet-5-6`; Compass and Research get
  `claude-haiku-5-5`. `scripts/flow.py` hands every agent the same environment, so start them one at a time with their
  own `MODEL_ROUTES`, or add a per-agent setting there.
- **Sonnet 5.6 has no row in `pricing.yaml`, so every call to it is refused today.** Add the row first.
- Prices per million tokens: Haiku 0.10 in, 0.50 out (five times that above 100,000 prompt tokens); Sonnet 2 and 10.
- **USD 7 in all** for testing these changes. Each agent keeps its own cap and spend record, and nothing adds them up:
  set each cap, and sum them after every run. Spec is the only costly one. Check `just budget` before the first run.
  Spec's own record showed nothing spent. The project ceiling is USD 8 (D-125).
- Live needs `LLM_MODE=live`, set in the launch shell with the caps. No other switch.
- `.env` in the main folder's root has the Anthropic, Keenable and Tavily keys (presence checked only; never read or
  print it). A worktree has none: point `MDE_ENV_FILE` at the main folder's.

**Per agent** (tasks: checklists A to D)

- **Compass:** still at most 8 questions, plus the look pictures. Two new questions: how money is paid (only when money
  is involved) and Android, iPhone or both. Necessary features come pre-ticked, marked "added by us". Admin side when
  someone must run the app. A failed writing step is never silent.
- **Research:** reads the whole package, shows a cost estimate, searches only with a key, gets a `large` size, writes a
  full sheet for every working screen.
- **Spec:** every screen deep and consistent; everything said is placed; signed-in and signed-out rules; a checklist for
  every list and form; one hand-over file.
- **Verify:** the owner wants it to **fix and add, not only report**, and to do nothing when nothing is wrong. It is the
  last source of context. It defines shared parts once, deepens thin screens, gives design and picture suggestions and
  protects the person's choices. It does not split context or write `task.md`.

## 5. How context reaches each harness worker

The owner thinks about this a lot. Read from code; no real-model run has shown it.

- **Shared by all, cached:** app facts, look, routes, the shared parts (kit, base, runtime) and up to two approved
  example screens.
- **Shared by a group:** the data and rules that group uses.
- **Own task:** that screen's content, actions, recommended layout and states, and notes about shared changes.
- Order: the main role's first screen, one detail screen and one form; the person approves the look; the hardest screen
  alone; then the rest by group, the writers of shared data first. At most 6 workers at once.
- The shared cached text stays the same within a step. It does not grow with each screen; that is what makes it cheap.
- Workers see the two examples, not every earlier screen. Keep it so.

## 6. Facts read in the code

| Fact | Where |
| --- | --- |
| Compass starts all writing calls at once with no cap; a failed one gets basic text and the person is not told | `agents/compass/.../engine/package_write.py` |
| Compass already offers 4 styles, 4 palettes and 2 or 3 layouts, and asks no platform question | `calls/propose_look/`, `catalog/slots.yaml` |
| Every record of two hand-written sample packages reaches Research's model calls; raw sentences are left out on purpose | `agents/research/.../intake/pack.py` |
| A large app gets the medium research limits; a missing or refused Keenable key falls back to keyless without stopping; no estimate in book mode | `book/limits.py`, `compose.py`, `adapters/search/keenable.py` |
| Gateway lifts Haiku to `medium`: at `low`, 33% of extracted items needed a second look, 12% one level up | `packages/llm-gateway/.../pricing.yaml` |
| Spec writes "inside the app", the harness accepts "in the app", so such a book is refused | `lanes/book/side_messages.py:30`, `harness/template/runtime/capabilities.json` |
| Report's figure, not rechecked: Spec's size limit counts prose only, so a main screen file was 68,340 characters against 26,000 | report item B-1201 |
| Report's figure, not rechecked: on a sample, 264 of 677 lines sit in no screen or rule and reach the harness as "undecided", some of them things the user said | report item B-4001 |
| The harness can change the chosen colours; the hand-over does not mark which the user chose | `harness/src/context/prompts/art-director.txt`, `intake/book-schema.ts` |
| Each worker reads the look's `must hold` list | `harness/src/context/app-block.ts` |
| The harness has Lucide icons, Pexels photos, motion, gradient, Lottie and Skia; blur and glass on iPhone only (from the harness notes) | `harness/template/package.json`, `src/tools/pictures.ts` |

**Settled or corrected, so do not bring them back:** the report's "book fingerprint mismatch" and "sample world dropped"
claims are false. Social sign-in needs no harness change, because the button only moves on. Verify using Sonnet was
proposed and dropped by the owner's model rule.

## 7. Order of work

1. **Step one, enough for one real 10-screen run:** Sonnet price row and model settings (C1, C2); the channel name (C5);
   search only with a key (B3); cost estimates (B2, C15); nothing said is lost (C3); Verify reads the book, is called and
   runs its free checks (D1 to D3); a failed Compass step is shown (A13). Rough guess: 2 to 4 hours of agent time.
2. **Quality:** Compass's assumptions and questions (A1 to A12, A14 to A19), Research's depth (B1, B4 to B8, B10),
   Spec's lists, forms, data and design (C6 to C13), Verify D4 to D11.
3. **Cleanup and size:** cuts (A20, C14), small items, then runs at 20, 40 and 60 screens.

**Splitting the work** (`AGENT_PROTOCOL.md`): one lead and at most four helpers, one per agent folder, each editing only
its own. The lead owns the shared places (gateway, `pricing.yaml`, `spec-core`, `compass-intake`, `flow.py`, contracts)
and settles **new package fields first**, because Compass writes them and the others read them. Helpers that only search
or check run on Sonnet (the owner's standing rule for coding sessions; it is not about the product's models).

## 8. Testing

1. **Baseline first.** The last recorded state (`CURRENT_STATE.md`) had `just typecheck` red with 486 errors and 9,694
   unit tests passing. It was not run again after the 2026-12-31 merge. Record today's before changing anything.
2. Offline and free: the agents' tests, then a practice run of the flow (Research's practice findings are made up).
3. The harness `check` needs its packages installed; the worktree's install is stale.
4. Live with Haiku and Sonnet as above: 10 screens first. Read the estimates before any larger run.
5. Look at: sensible assumptions; money and platform asked only when they should be; nothing basic without a warning;
   choices unchanged; full sheets; consistent shared parts; estimate close to real cost.

## 9. Not proven, and open

- Most of the report's 218 findings are unchecked (`docs/research/context-readiness/`; its files still hold privacy
  items, which the owner does not want raised).
- No real model has yet run the chain from the new package to a built app. The harness practice build stops at the
  shared parts.
- The harness (agent 5) is **not to be changed now**; parked items are on the checklist.
- The owner mentioned "talks.md" for later; its purpose is unknown.
