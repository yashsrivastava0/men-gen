# 1. The system from end to end

Names and fixed decisions: [00-decisions.md](00-decisions.md). **A proposal; nothing is built.**

## 1.1 What agent 5 does

It takes the build book of one app and produces a working app for iPhone and Android, then a backend for it, and then changes both when the user asks. A person who cannot program watches, looks, and says what to change.

```mermaid
flowchart LR
  U([user]) --- A1[agent 1 Compass] --> A2[agent 2 research] --> A3[agent 3 spec] --> BOOK[(build book)]
  A4[agent 4 Verify] -.-> BOOK
  BOOK --> H[[agent 5: the harness]]
  U <-->|preview, wishes, yes| H
  H --> APP[app: frontend and backend]
```

## 1.2 The parts

```mermaid
flowchart TB
  subgraph H[harness process]
    CON[conductor] --> RUN[worker runner x N]
    CON --> GATE[publish gate]
    CON --> CHK[checkers]
    RUN --> PORT[model port: Pi model library]
    RUN --> TOOLS[tools]
    CON --> ST[(state, ledger, logs)]
    WEB[web layer] --- CON
    PM[process manager] --- CON
  end
  subgraph BUILD[build folder]
    LIVE[live app, git]
    COPIES[copies, one per task]
    STAGE[staging]
  end
  subgraph PROC[processes]
    SLOT[trial slots: bundler + app server]
    PREV[preview + app server]
    BR[headless browser]
    PHONE[simulator or phone]
  end
  TOOLS --> COPIES --> SLOT --> BR
  GATE --> STAGE --> LIVE --> PREV --> PHONE
  STAGE --> BR
  PM --> PROC
  PORT --> M[(model vendors)]
  WEB <--> USER([user])
```

| Part | Job | Detail in |
| --- | --- | --- |
| intake, app model, generators | turn the book into files that follow from it mechanically | [2](02-book-app-model-generators.md) |
| runtime, app server, stores, backend | what every app shares, and the second phase | [3](03-runtime-server-backend.md) |
| conductor, scheduler, gate, processes, state | who works, when, and how work reaches live | [4](04-conductor-and-parallel-work.md) |
| worker runner and tools | one model conversation and what it may do | [5](05-workers-and-tools.md) |
| context, cache, models | what a worker reads and which model reads it | [6](06-context-cache-models.md) |
| checks, tests, repair, quality | how work is judged and fixed | [7](07-verification-and-repair.md) |
| web layer, preview, changes, observability | what the user sees and does | [8](08-user-experience-and-changes.md) |
| one build walked through, and how it can fail | the whole design under load | [9](09-walkthrough-and-failures.md) |

## 1.3 The phases

| # | Phase | Who | It ends when |
| --- | --- | --- | --- |
| 0 | Check | code | the book is complete, every model answers, the machine is ready |
| 1 | Skeleton | code | the empty app builds and every route opens |
| 2a | Art direction; rules (two tasks side by side) | 2 strong workers | the rule tests pass |
| 2b | Kit and frame; calls; demo data | 3 to 8 workers, separate areas | the gallery passes review; each call passes its tests; no stub is left |
| 3 | Example screens | 1 strong worker | their checks and tests pass, they have run on one real phone (or the preview says "never run on a phone"), **and the user says yes** |
| 4 | Tests, then screens: first one hard screen alone | test writers; screen workers, up to the cap | every screen is done or a placeholder |
| 5 | Whole app | code, reviewers, fixers | journey tests pass, or each gap is named; one review has seen all screens side by side |
| — | **First preview** | user | the user approves |
| 6 | Changes | editor, with screen workers for wide changes | each change passes the same checks |
| 7 | Backend and join | backend workers | the same journeys pass on the database, also after a restart |
| — | **Second preview** | user | changes stay possible (phase 6 again) |

**The first slice** ([decisions](00-decisions.md), sections 16 and 18). The design is complete; the first build is not all of it. First the runtime, then one screen at a time through the gate, then three workers, under one build cap. Gate batches, back-pressure, two lanes, the oscillation detector, more than 6 workers, MCP and plugins, a backup vendor, the web page and the backend come later, and only when measured need says so. So do money reservations and the web page's request checks.

## 1.4 One screen, from task to live

```mermaid
sequenceDiagram
  participant C as conductor
  participant T as test writer
  participant W as screen worker
  participant S as trial slot
  participant G as gate
  participant L as live
  C->>T: screen sheet (no code)
  T->>G: starting states, necessary tests
  G->>L: publish them (they compile, and fail on the placeholder and on a shell)
  C->>W: new copy (no tests in it) + lease + context
  loop until done or limits
    W->>W: read, edit, check
    W->>S: try / look
    S-->>W: errors, picture
  end
  W->>G: done: check passed, join the queue (summary, decisions, assumptions)
  G->>G: apply on newest, one build for the batch, this screen's checks and tests
  alt fails
    G-->>W: the failing checks (a try is counted)
  else passes
    G->>L: commit, activate, verify
    G-->>C: recorded
    G-->>W: done returns
  end
```

There is no separate build for `done`: it is `check`, then the gate, which builds the batch once. `done` returns when the gate has judged the screen, and the waiting worker uses no model. A screen that failed is built alone before a try is counted, when another task in the batch could have caused it. A crash or a harness fault never costs a try. A shell is the screen with every part drawn and nothing working.

## 1.5 One wish from the user

```mermaid
sequenceDiagram
  participant U as user
  participant C as conductor
  participant E as editor
  participant T as test writer
  participant W as screen workers
  participant G as gate
  U->>C: "make the order button bigger and add a tip"
  C->>E: the wish
  E-->>U: one short question, only if unclear
  E->>E: change the app model (model_op) and shared parts in a change copy
  C->>E: impact report (code): the screens to update
  C->>T: the new screen sheets
  T->>E: new and changed tests, into the change copy
  C->>W: one task per screen, parallel, leases
  W-->>C: done, each judged on a build of the change copy
  C->>G: the whole change as one version, all or nothing
  G-->>U: new preview version, with what changed and how to go back
```

Inside a change the change copy takes live's place: workers sync from it, `done` is judged on a build of it in a trial slot, and tests come from it. A request from a change's worker goes to the editor, never to a shared fixer. A change of only a few screens the editor makes itself.

## 1.6 Where each of your requirements is handled

Numbers are the sections of the [requirements](../requirements/OWNER-REQUIREMENTS.md).

| Requirement | Chapter |
| --- | --- |
| 1 product, 2 size (limit is a setting) | 4 (scale), 2 |
| 3 input is `records.json` | 2 |
| 4 whole flow with two previews | 1, 8 |
| 5 folders and `/shared` against the book | 2, 3 (difference noted in 9) |
| 6 order of building, context, cache, shared needs, pause, progress | 4, 6, 8 |
| 7 quality, anti-slop, motion, phone conditions, app details | 7, 3 |
| 8 nothing hard-coded, apps differ | 7, 2 |
| 9 demo data and fakes | 3 |
| 10 preview, browser and phone | 8 |
| 11 changes | 8 |
| 12 repair, 3 tries | 7 |
| 13 backend | 3 |
| 14 only necessary tests | 7 |
| 15 observability | 8 |
| 16 models and providers | 6 |
| 17 tools and freedom | 5 |
| 18 skills, MCP, plugins | 5 |
| 19 what the user provides | 2 (inputs), 7 |
| 20 stack | 3 |
| 21 not now | 3, 8 |
| 22 open and "version one is done when" | 9 |
