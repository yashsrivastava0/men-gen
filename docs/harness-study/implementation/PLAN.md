# The plan for building the harness

Written 2026-12-27, before the first line of code. The code is in [`harness/`](../../../harness/). The design is in [`design/`](../design/README.md); [its decisions](../design/00-decisions.md) win over every chapter, and the answers in section 2 below win where the design left a gap.

## 1. What we build

One TypeScript project, `harness/`, that stands alone (own `package.json`, no import from the Python engines; its only input is agent 3's `records.json`). It has two halves:

| Half | What it is |
| --- | --- |
| `src/` | the harness: reads the book, writes the skeleton, runs the workers, checks, publishes, serves the page |
| `template/` | the fixed app every build starts from: folders, config, pinned libraries, runtime, demo server, ready component behaviour, test kit |

Practice mode is the default: a scripted model plays the workers, so the whole pipeline runs with no key and no cost. `LLM_MODE=live` is the one switch for real models.

## 2. Gaps in the design, settled

| # | Question | Answer |
| --- | --- | --- |
| 1 | Where do the ready components live, so the kit worker cannot overwrite them? | `frontend/base/`: ready **behaviour** (press, busy, focus, list, sheet, field, dialog, states). Nobody writes it in a build. `frontend/kit/<Name>.tsx`: the app's own components by their book names, styled by the kit worker, built from `base` |
| 2 | What is `@kit`? | `shared/generated/kit.ts`, made by code: exports `frontend/base` and every component of the model |
| 3 | Tabs with several roles | One `(main)` group with every main place of every role; the bar shows only the places of the person signed in. An app with no main places has no bar. Every other screen sits in the root stack. Nothing assumes a sign-in |
| 4 | Generated base and written demo data | base: `shared/generated/demo/`; the data worker writes `shared/demo/`, whose `index.ts` exports `extra: Record<DemoSetName, DemoRow[]>`; pictures in `shared/demo/pictures/` |
| 5 | Generated rule tests inside a writable folder | `tests/generated/rules/` and `tests/generated/kit/`; nobody writes them |
| 6 | Words | `shared/generated/words/<language>.json` |
| 7 | Signed-in user | A demo sign-in: the runtime keeps the user's ID and sends it with each call. Outputs of a sign-in call named like tokens are ignored by the client, never stored, never logged |
| 8 | A worker does not know the runtime's names | `template/runtime/api-sheet.txt` lists every public signature of `@runtime`, `@kit` (base part) and `@server`; it is part of the app text (block 2) |
| 9 | `look` needs state names a builder never gets | the sheet lists the state names (not their content); `look` and `try` accept a name and load it from live's tests |
| 10 | One `done` with several faults | each fault gets one try; the task's `done_failures` rises by one |
| 11 | `blocked` | keeps its folder copy, gives its lease back; the user's "try again" makes a new task that points to the old one (`retry_of`) |
| 12 | Which roles pass by the gate, and on what | see the table in section 5 |
| 13 | A server that dies | started again after 1 s, doubling to 60 s; after 5 failures in 10 minutes it stays down and a fault is opened |
| 14 | A reviewer that gives no verdict | `did-not-run`, so `blocked`, never a pass |
| 15 | Kit gallery | a generated route `/__kit`, only in preview and test builds |
| 16 | Where the build output goes | `.out/` inside each copy: `.out/web` (export), `.out/cache`. Never in git, never in a clone |

## 3. The harness: folders and owners

Every folder of `src/` is one part. It exports **one factory** from its `index.ts` (names in [`ports.ts`](../../../harness/src/contracts/ports.ts)), imports only `contracts` and `core`, and gets every other part as an argument. Only `compose` and `cli` see them all. `pnpm layers` proves it.

| Folder | Job | Exports | Design |
| --- | --- | --- | --- |
| `contracts` | the shared types, no logic | types | 00, 04.2, 05 |
| `core` | errors, IDs, clock, files, hashing, hiding secrets, paths, queues | helpers | 00 |
| `config` | reads `config/*.yaml` and `.env`, refuses wrong values | `loadConfig` | 06.11 |
| `state` | everything kept on disk, leases, ledger, logs, events | `createState` | 04.2, 04.10, 08 |
| `workspace` | git, copies, libraries, child processes, sandbox | `createWorkspace`, `createProcesses` | 04.9, 05.6 |
| `intake` | reads the book, phase 0 checks, first app model | `runIntake` | 02.1 to 02.4 |
| `app-model` | load, save, named operations, references, uses, impact, groups | `createAppModelStore`, `planGroups`, … | 02.5, 02.6, 02.11 |
| `generators` | everything code writes from the model | `createGenerators` | 02.7, 02.8 |
| `models` | the model port: vendors through Pi, limiter, retries, ledger, practice model | `createModelPort`, `createPracticeModel` | 06 |
| `runner` | one worker's loop on Pi's agent, limits, stuck, handover | `createRunner` | 05.5, 05.9 |
| `roles` | the 13 roles: tools, leases, what they may read | `roleOf` | 05.2 |
| `context` | the blocks a worker reads, sheets, notes | `createContext` | 06.1 to 06.6 |
| `skills` | finds and serves `skills/<name>/skill.md.txt` | `createSkills` | 05.7 |
| `tools` | the 18 tools | `createTools` | 05.3, 05.4 |
| `checks` | the quick check, house rules, typed browser checks, checklist, fault reports | `createChecks` | 07 |
| `trial` | builds and runs the app, tests, pictures, taps | `createTrials` | 07, 04.7 |
| `gate` | the one way into `live/`: batches, build, tests, preview, rollback | `createGate` | 04.12, 04.14 |
| `conductor` | decides what runs next, retries, recovery | `createConductor` | 04 |
| `changes` | shared requests while building, the user's wishes after | `createRequests`, `createChanges` | 04.11, 08 |
| `backend` | phase 7: schema, migrations, join | `createBackend` | 03.8, 03.9 |
| `phone` | phone build and phone tests, when the tools exist | `createPhone` | 03.10, 07 |
| `web` | the page: tiles, chat, preview, API, live events | `createWeb` | 08 |
| `compose` | puts the parts together | `composeHarness` | |
| `cli` | `harness check\|build\|resume\|status\|restore\|clean` | `main.ts` | 08 |

Other folders: `config/` (settings, models), `skills/`, `template/`, `scripts/`, `tests/unit/<part>/`, `tests/integration/`, `tests/fixtures/`.

## 4. The app: the fixed folder tree

```text
template/                       = live/ of every build at its start
  package.json app.config.ts tsconfig.json babel.config.js metro.config.js eslint.config.js
  jest.config.js playwright.config.ts global.css (generated)
  app/                          CODE   route files and layouts only
  frontend/
    base/                       FIXED  ready behaviour and layout pieces
    theme/index.ts              FIXED  reads values.ts, light and dark
    theme/values.ts             CODE   the look as numbers and colours
    kit/<Name>.tsx              AI     the app's own components
    screens/<SCR-ID>/Screen.tsx AI     one folder for each screen, parts beside it
  shared/
    model/                      CODE   app.json, screens/<SCR-ID>.json
    generated/                  CODE   types, schemas, calls, routes, words, ids, tables, demo, assets, kit.ts
    rules/                      AI     index.ts, <topic>.ts, gate.ts, state-keep.ts, examples.ts
    calls/<area>/<call>.ts      AI     one file for each call
    demo/index.ts               AI     more demo rows; pictures/
    changes/                    CODE   one file for each shared change or user wish
    upgrades/                   CODE+AI  one step for each new data shape
  runtime/
    contract.ts                 FIXED  the seam between generated code and the runtime
    api-sheet.txt               FIXED  every public signature, for the workers
    capabilities.json           FIXED  what the runtime can do
    app/                        FIXED  @runtime: calls, shared values, clock, words, phone, internet, messages
    shell/                      FIXED  @runtime/shell: root, bar, screen frame, error screen, demo panel
    server/                     FIXED  @server: call wrapper, stores, fakes, test switches, /debug
    testing/                    FIXED  what a test imports
  tests/<SCR-ID>/ calls/ rules/ journeys/   AI (test writer)     tests/generated/  CODE
  backend/                      phase 7: schema and migrations; README
  spec/                         CODE   the book, read only
```

`FIXED`: from the template, never written in a build. `CODE`: made again by code on every change of the model. `AI`: written by a worker, only inside its lease.

**Import names:** `@runtime`, `@runtime/shell` (route files only), `@kit`, `@theme`, `@rules`, `@generated/*`, `@server` (only in `shared/calls`), `@demo`.

### What `shared/generated/` exports (types in `runtime/contract.ts`)

| File | Exports |
| --- | --- |
| `app.ts` | `app: AppSpec` |
| `types/<Thing>.ts`, `types/index.ts` | one interface per thing, choices as unions, `ThingName`, `interface Tables { Task: Task … }` |
| `schemas/index.ts` (one file per thing and per area behind it) | `things`, `inputs`, `outputs`: records of Zod schemas by name |
| `calls/<area>.ts`, `calls/index.ts` | `calls: Record<CallName, CallSpec>`, `type CallName`, `interface CallTypes { addTask: { in: …; out: …; err: 'tasks_full' \| … } }` |
| `routes.ts` | `routes`, `type RouteName`, `interface RouteValues { task_show: { task_id: string } … }`, `navigation: NavigationSpec` |
| `shared-values.ts` | `sharedSpecs`, `type SharedName`, `interface SharedTypes` |
| `words/<lang>.json`, `words/index.ts` | `words`, `type WordKey`, `interface WordValues { 'home.hello': { name: string } }` (only keys with values) |
| `ids/<SCR-ID>.ts`, `ids/index.ts` | `ids`, `type ElementId` |
| `links.ts` | `messages`, `links` |
| `look.ts` | `look: LookSpec` |
| `tables.ts` | `tables`, `shapeVersion` |
| `demo/<Thing>.ts`, `demo/index.ts` | `demoSets` |
| `assets/index.ts`, `assets/catalogue.json` | `asset(id)`, `type AssetId` |
| `formulas.ts` | one pure function for each rule with a formula |
| `kit.ts` | `export * from '../../frontend/base'` and one line per component |
| `server/registry.ts` | `handlers: Record<CallName, () => Promise<{ default: Handler }>>` |
| `phone.json` | permission texts, read by `app.config.ts` |
| `uses.json`, `manifest.json` | for the impact report; path to sha256 |

A route file is three lines: `import { screenRoute } from '@runtime/shell'; import Screen from '…/frontend/screens/SCR-006/Screen'; export default screenRoute('task_show', Screen);`. A screen gets its values as props: `export default function Screen(values: RouteValues['task_show'])`.

## 5. When a task passes

| Role | Passes when |
| --- | --- |
| art-director | its operations apply, references resolve, the look passes the contrast check |
| rules, calls, data | no stub left in its area, `check` passes, generated rule tests and call tests in reach pass |
| kit | no stub left, every state of every component draws in the gallery with a clean console |
| example, screen | the gate: `check`, build, typed checks, necessary tests on the newest live |
| test-writer | tests compile, name their lines, and **fail** on the placeholder and on the shell |
| reviewer | gave one verdict for each question; no verdict is `did-not-run` |
| shared-fixer, fixer, editor | `check`, build, the checks of every screen it can reach |
| backend | the store contract and the same call tests on both stores |

## 6. Who builds what

Twenty-one builders at once, each with its own folders, then one join by the lead.

| # | Builder | Owns |
| --- | --- | --- |
| 1 | template config | `template/*` files, `template/tests/generated`, install |
| 2 | base components | `template/frontend/base`, `template/frontend/theme/index.ts` |
| 3 | runtime client | `template/runtime/app/{client,state,time,log}` and `runtime/app/index.ts` |
| 4 | runtime shell | `template/runtime/shell`, `template/runtime/app/{moving,words,phone,messages}`, `api-sheet.txt`, `capabilities.json` |
| 5 | runtime server | `template/runtime/server` without `store/pg` |
| 6 | database | `template/runtime/server/store/pg`, `template/backend`, `src/backend` |
| 7 | test kit and reference app | `template/runtime/testing`, `tests/fixtures/reference-app` |
| 8 | trials | `src/trial` |
| 9 | intake | `src/intake` |
| 10 | app model | `src/app-model` |
| 11 | generators, data side | `src/generators/data`, `src/generators/index.ts` |
| 12 | generators, app side | `src/generators/app` |
| 13 | state and workspace | `src/state`, `src/workspace`, `src/config` |
| 14 | conductor | `src/conductor` |
| 15 | gate | `src/gate` |
| 16 | models and runner | `src/models`, `src/runner` |
| 17 | context, roles, skills | `src/context`, `src/roles`, `src/skills`, `skills/` |
| 18 | tools | `src/tools` |
| 19 | checks | `src/checks` |
| 20 | changes and phone | `src/changes`, `src/phone` |
| 21 | page and commands | `src/web`, `src/cli` |
| lead | contracts, core, compose, integration tests, join, docs | the rest |

## 7. Proof, in order

1. `pnpm typecheck`, `pnpm layers`, `pnpm test`.
2. Phase 0 and 1 on both sample books: generate twice gives the same bytes; type check; web export; every route opens with a clean console.
3. The whole pipeline on "Box by Box" with the practice model: tests first, screens side by side, gate, preview, a shared request, a fault repaired, a crash and a restart.
4. What is **not** proven without a key or a phone SDK is listed in [STATUS.md](STATUS.md).
