# Handoff: agents 1 to 4 (2026-12-31, second version, checked against the code)

For the next chat. It writes the implementation prompt for agents 1 to 4, and builds when the owner says so.

**Read two files:** this page (context, decisions, traps, order, testing) and
[AGENTS-CHECKLIST.md](AGENTS-CHECKLIST.md) (every task: what to do, what the code does today, where, what to watch).
**Nothing on the checklist is built yet.** "Checked" below means read in the code on 2026-12-31; no real model was run.

## 0. Four things to know before planning

**1. Sonnet on all of Spec's heavy calls does not fit the testing money.** Spec's own estimator, with its token guesses, for the
whole Spec run in USD. Nothing was measured; more thinking adds to these.

| Screens | All Haiku | Sonnet for look, data, routes and patterns | Sonnet for all nine heavy calls |
| --- | --- | --- | --- |
| 10 | 0.51 | 2.18 | 8.00 |
| 20 | 0.87 | 3.16 | 14.16 |
| 60 | 2.26 | 6.93 | 36.95 |

**Agreed by the owner on 2026-12-31 (D-461):** Sonnet only for the app-wide decisions (`look`, `look_ideas`, `settle`,
`things`, `ways`, `operations`, `patterns`). Haiku writes each screen: move `screen_works` and `screen_layouts` from the
`deep` route to `standard`.

**2. The harness will not be changed, and it reads only part of what Spec writes.** It drops unknown keys without a
word. Section 7.

**3. Verify is more new work than it looked.** Its checks and prompts read Spec's old output. Much of what it should do
already exists in Spec's book steps. Build it there; do not write a second copy.

**4. The default model is OpenAI's** (`gpt-6-luna`, `packages/core/.../settings.py:26`). A route that `MODEL_ROUTES`
does not name falls back to it. Name all three, for every agent.

## 1. Where the files are

- Work from `origin/main`; `feat/combined-work` is kept at the same commit. The main folder's local copy may be behind:
  `git fetch`, then `git pull --ff-only`.
- This version was written in `.claude/worktrees/agent-5-harness-requirements-924779`. If `origin/main` has a page with
  no section 7, it is the old one: read the worktree's copy.
- Only two branches, `main` and `feat/combined-work`. No new branch without the owner's yes. Never force-push or delete.
- Before medium or major work: commit what is pending and tag `pre/<task>-<yyyymmdd-hhmm>` (`CLAUDE.md`).
- `just` is not installed on this Mac: use the `uv run` forms. Node is 24.14.1 (the harness needs 24.3 or later).

## 2. The owner and how to work with them

- One person, building with AI coding agents. Short, plain words, the verdict first, honest. Say when an idea is weak.
- The two failures they named: **over-complicating and over-simplifying.** Build what works normally and realistically.
- Ask before a big decision. Inside agents 1 to 4 they have handed over the detail decisions.
- For a big task, say a finish time and deliver a lean complete result first.
- A status question gets quick checks. Ask before a long test run.
- **No privacy, security or safety items** in product findings, reports or questions. The repository's own rules about
  keys and `.env` still apply.

## 3. The product and the flow

`Compass → yes → Research → yes → Spec → Verify → yes → Harness (builds the app)`

| Agent | Folder | Own page | Takes | Gives |
| --- | --- | --- | --- | --- |
| 1 Compass | `agents/compass` | 8110 `/ui/` | the idea and the answers | the package (14 parts, every line marked said, usual, guess or open) |
| 2 Research | `agents/research` | 8120 | the approved package | the research book |
| 3 Spec | `agents/spec` | 8130 | package and research | the build book; `records.json` is the hand-over |
| 4 Verify | `agents/verify` | none | the build book | gaps found and fixed |
| 5 Harness | `harness` (TypeScript) | its own studio | a book folder | an Expo app: Android, iPhone, web |

The website (port 5180) is a second front end over the same agents. Start them together with
`uv run python scripts/flow.py compass research spec web`; it gives every agent the same environment.

**Approval today:**

- After Compass: real (version and hash), on `/ui/` and on the website.
- After Research: the website has a "Write my plan" button but records no yes and shows no estimate. Elsewhere Spec
  needs no yes and picks the newest usable research run itself.
- After Spec: real; the run waits at `awaiting_g2` (looks view, then `POST /api/runs/{id}/g2`). The test bench approves
  by itself.
- Verify is never called for a book. The harness is started by hand with a book folder.

## 4. What the owner asked for, in plain words

**Every agent**

- Working, normal and realistic. Not over-complicated, not over-simplified.
- Assume what a normal app does, show it, let the person change it. Ask only what matters.
- The app is logically right and never defective or bad-looking. It is modern and advanced: effects, animation, motion,
  transitions, layout, structure, fonts, pictures and premium colours. Never generic or "AI slop".
- Every screen is deep, and all screens are consistent with each other, at 10, 20 and 60 screens. 120 and more is later.
- What the person said or chose counts everywhere, not only for features.
- The harness gets more than enough context, with choices to pick from, and is never tied down in design. Nothing is
  hard-coded to one kind of app.
- Agents run one after another, each with its own page, its cost and time shown, and the person's yes. Any clear yes moves on.
- Result quality first, without wasting tokens. The model or vendor can be changed later.
- Only Spec uses Sonnet, and only where it matters; Haiku otherwise. No Claude Code as a model.

**Compass**

- Price, tax, refunds, who approves, what a screen shows, success messages: assume, from the country and kind of app.
- Both the admin side and the customer side when the app needs both, if it does not complicate it.
- Offer features as choices; add the necessary ones itself only when 110% sure (more come from Research).
- Ask iPhone, Android or both, nicely. Guest and social sign-in are there. English now, Hindi lower. Accessibility added.
- Ask the design questions together, with eye-pleasing, premium colours.

**Research**

- Read Compass's output correctly, write good searches, get correct results.
- Show a cost estimate. Search always with a key (Keenable, Tavily).
- Write more than enough detail for the next agent at 10, 20, 40 and 60 screens.

**Spec**

- Under 60 screens: more than sufficient, detailed and correct, split into shared context and per-screen context.
- Enhance the person's input only where it is logically wrong; features may be added.
- Consider the first screen with care: correct routing, signed in and out, sign-in and payment pretend, loading and error
  states, and the layout and structure of the whole app.
- Make it detailed from what Compass and Research gathered. Add reminder times.

**Verify**

- Not compulsory to act: it works only when it finds something missing, wrong or thin, and then fixes or adds it.
- It is the last source of context: a shared part that is neither too long nor too short, the same search button, top
  bar and bottom bar everywhere (screens are built in parallel), a more advanced first screen, more logic, design and
  picture suggestions, good icons. The owner mentioned using design "skills".
- It gives freedom: suggestions, never a design that binds the builder.

## 5. Models, money, keys

- **Models.** Claude Haiku 5.5 (`claude-haiku-5-5`) for Compass, Research, Verify and most of Spec. Claude Sonnet 5.6
  (`claude-sonnet-5-6`) for Spec's chosen `deep` calls. Engines name a route (`fast`, `standard`, `deep`), never a model.
  - Compass and Research: `MODEL_ROUTES=claude-haiku-5-5`
  - Spec: `MODEL_ROUTES=fast=claude-haiku-5-5,standard=claude-haiku-5-5,deep=claude-sonnet-5-6`
  - `flow.py` hands all agents one environment: start them one at a time, or add a per-agent setting to it.
- **Sonnet 5.6 has no row in `pricing.yaml`: every call to it is refused until there is one** (C1).
- Prices per million tokens: Haiku 0.10 in, 0.50 out (five times that above 100,000 prompt tokens); Sonnet 2 and 10.
- Reasoning: the gateway accepts `none`, `low`, `medium`, `high`; it already runs Haiku's `low` as `medium`.
- **Money: USD 8 in all** for testing these changes (raised from 7, D-464). That is also the project ceiling.
- Live needs `LLM_MODE=live` in the launch shell. There is no other switch.
- `.env` in the main folder's root has the Anthropic, Keenable and Tavily keys (presence checked only; never read or print
  it). A worktree has none: set `MDE_ENV_FILE` to the main folder's.

## 6. Agent by agent: the picture

Task detail is on the checklist; this is the shape of each job.

**Compass (A1 to A21).** Keeps its eight-question limit. Already there: the four-part look step, a contrast check, an
outline that adds needed features and asks who looks after the app, editing a guessed line at approval, and caps and
retries in the gateway. Main new work: named assumptions; a money question; a platform question; "added by us"; guest and
social sign-in; status colours, picture and effect fields; channel and refusal line on messages; telling the person when
a part is basic. **Watch:** a new package field must be added in Compass, then in every reader (compass-intake's two book
readers and Research's intake), or it is silently lost. The package is not in the frozen contracts. There are two
approval pages.

**Research (B1 to B10).** Already there: a full-sheet structure, Tavily failover and credit counting, a "Write my plan"
button. Main new work: keyed search only; a cost estimate for book runs; a `large` size; full sheets for everything the
user asked; higher reasoning on the thinking steps; a recorded yes.

**Spec (C1 to C17).** Already there: whole layouts with a recommended one, many per-screen questions (states, double
press, lost answer), 20 code checks on the book, an estimate screen, critics that ask what a builder would have to make
up. Main new work: the Sonnet price and an estimate priced per route; said lines never set aside; choice values; the
channel name; reminders where the harness reads them; signed-in rules; plural words; a "More" screen.

**Verify (D1 to D13).** Today it never sees a book. Plan: a new book step in `agents/spec/.../run/pipeline.py` before
`book_check`, so the 20 free checks run on the edited book and the book is printed and hashed once. It reuses Spec's
screen writer for rewrites (as `book_deepen` does) and Spec's saved-answer call runner, so a resume does not pay twice.
A book run gets no Verify today even if it were wired: the profile follows the size (small `compact`, medium `standard`,
large `deep`) and only `deep` runs it.

## 7. Writing for the harness (it will not be changed)

The harness reads `records.json`, builds its own context for each worker, and ignores keys it does not know. So a fact
must be written where the harness already looks, in the form it accepts.

| Topic | What to do | Why |
| --- | --- | --- |
| Message channel | only `push`, `text message`, `sms`, `email`, `mail`, `in the app`, `in_app`, `inbox` | anything else blocks the whole book; Spec writes "inside the app" today |
| Reminder time and receiver | write them in the sending operation's `does`, or in a rule that names that call, with the message id | no worker reads a message's `when` or `to` |
| Fonts | put everything in the look's first font group | later groups are dropped |
| Motion | at most 3 styles; times as `N ms` between 40 and 600; the words "spring" or "linear" pick the curve | seconds are not read (220 ms is used) |
| Colours | every one `#RRGGBB`; own colour names unlike `ground`, `card`, `text`, `quiet_text`, `main`, `second`, `success`, `warning`, `error`; there is no `info` role | a bad value breaks the build; a same name overwrites the role |
| Choice values | on operation inputs, `ref` = `Thing.field` with choices; on screen inputs, list the values in `what` or `limits` | otherwise a free text box |
| State meanings, step worries, look spoilers and sound | move the text into `app`, `everywhere`, a rule, a step's `does` or `done_when`, `must_hold` or `must_not` | these fields reach no worker |
| Must-have look facts | `character.must_hold` and `must_not` | every worker reads them; the art director may change colours, fonts and motion otherwise |
| Refused camera or notification | words on the screen itself (moments or failures) with word rows | the phone list's `if_refused` is not read |
| Phone abilities | only those in `harness/template/runtime/capabilities.json`; contacts, microphone, Bluetooth, NFC, health, speech, background location and in-app purchase are missing; the calendar works | others block |
| Main places | at most 5 per role; the bar component is named `TabBar`, `BottomBar` or similar | more blocks the book |
| Screens | at most 60; each written screen has a route, a brief and a layout | more blocks |
| Sheet size | in a task with several screens, sheets past about 24,000 tokens shrink to one line | keep each screen's sheet well under that |
| Currency and country | not read from the book: pass `--currency` and `--country` to the harness | |
| `verify.json` | a finding marked blocker stops the harness | Verify must not leave one in a book meant to build |
| Hash | `run.json` holds a hash of every book file | change the book before it is printed, never after |

Checking a book: `cd harness && env -u LLM_MODE node src/cli/main.ts check <book folder> --country DE --currency EUR`.
**Unset `LLM_MODE`, and make sure `harness/.env` does not set it to live: otherwise `check` calls models and costs money.**
Exit 0 ready, 2 blocked. If only the hash is wrong, `--allow-unverified-hash`.

## 8. How the harness feeds each worker

The owner asks about this. Read from code; no real-model run has shown it.

- **Shared by all, cached:** app facts, look, routes, the shared parts, and up to two approved example screens.
- **Shared by a group** (at most 7 screens): journeys, data, calls and rules that group uses.
- **Own task:** that screen's content, actions, recommended layout and states.
- Order: the main role's first screen, one detail screen and one form; the person approves the look; the hardest screen
  alone; then the rest by group. At most 6 workers at once.
- The shared text does not grow with each screen; that is what makes it cheap. Workers see the examples, not every
  earlier screen. It writes no `task.md` from us: Spec and Verify put good content into `records.json`.

## 9. Order of work

**Research (checklist B) is built first and alone** ([its prompt](PROMPT-research-agent.md)); then the steps below for the rest.

0. **Baseline.** Run the offline tests and write down the result. The last recorded state had the type check red (486
   errors) and 9,694 unit tests passing; neither was run after the 2026-12-31 merge.
1. **Step one, for one real 10-screen run:** C1, C2, C5, C17 (write for the harness), A13, A21 (with deadlines), B3, B2,
   C15 (cost shown), C3, and Verify's free checks as book checks (D3). Then the live run.
2. **Quality:** A1 to A12, A14 to A19; B1, B4 to B8, B10; C4, C6 to C12; D1, D2, D4 to D13.
3. **Cleanup and size:** A20, C13, C14, B9, then runs at 20 and 60 screens.

**Splitting the work** (`AGENT_PROTOCOL.md`): one lead and at most four helpers, one per agent folder, each editing only
its own. The lead owns the shared places (gateway, `pricing.yaml`, `spec-core`, `compass-intake`, `flow.py`, the web
app) and **defines the new package fields first** (platform, payment, "added by us", status colours, pictures, effects,
channel, refusal line), because Compass writes them and the others read them. Helpers that only search or check run on
Sonnet (the owner's rule for coding sessions; it is not about the product's models).

## 10. Testing within USD 8

**Offline and free first:**

```text
uv run pytest agents/compass -m "not integration and not live" -q
uv run pytest agents/research -m "not integration and not live" -q
uv run pytest agents/spec packages/spec-core packages/llm-gateway -m "not integration and not live" -q
uv run pytest agents/verify -q
```

A free book from a sample (placeholder text), to try `records.json` and the harness check:

```text
SPEC_DATA_DIR=<folder> uv run python -m mde_spec_agent bench run \
  --input docs/compass/outputs/stand-in-package-small-laundry-room.json --no-research --offline
```

**Live.** The order of runs is in [the agents prompt](PROMPT-agents-1-4.md); Research is built first, with
[its own prompt](PROMPT-research-agent.md). The limits do not work the same way for each agent:

| Cap | Value | What it covers |
| --- | --- | --- |
| `LLM_BUDGET_USD` | 3.50 (3.00 for the Research work alone) | the shared ledger: Compass and Research, all runs; ordinary calls stop at 80% |
| `COMPASS_LIVE_BUDGET_USD` | 1.00 | Compass |
| `RESEARCH_LIVE_BUDGET_USD` | 2.50 | one Research `book run` only; `RESEARCH_TRIPWIRE_USD` is not applied there |
| `SPEC_LIVE_BUDGET_USD`, `SPEC_TRIPWIRE_USD` | 4.50, 4.30 | Spec, all runs of a period, on its own record |

Paid searches are on no ledger. A **new Spec run** is needed after any change of model or effort: saved answers record
neither, so a resume or `--from-run` returns the old ones.

Commands used before (agent 2 into agent 3 worked offline; agent 1 into agent 2 was never run):

```text
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 uv run python -m evals.compass.live_talk small
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 uv run python -m mde_research_agent.book run \
  --export data/package-talks/small/out/export.json --out data/book-runs/morning
LLM_MODE=live MODEL_ROUTES=<Spec's line, section 5> uv run python -m mde_spec_agent bench run \
  --input data/package-talks/small/out/export.json --research data/book-runs/morning/research_book.json
```

**Look at:** sensible assumptions; money and platform asked only when they should be; nothing basic without a warning;
choices unchanged; every screen's sheet full; the same shared parts everywhere; the estimate close to the real cost.

**Time limits can bite** when reasoning is raised: Compass calls stop at 55 s (features, look) and 120 s (package); Spec
calls at about 305 s, deep ones at 420 s. A timed-out Compass call silently becomes basic text.

## 11. Open and unproven

- **Answered (D-461):** the Sonnet split in section 0 is agreed; no "web" platform answer; "talks.md" is left out. The
  plan to approve is [PROMPT-agents-1-4.md](PROMPT-agents-1-4.md).
- All costs are estimates. No real model has run the chain from the new package to a built app.
- Most of the report's findings are unchecked (`docs/research/context-readiness/`; its files still hold privacy items,
  which the owner does not want raised). Extra prompt ideas sit in its `notes/lens-*.md` (P-3001 to P-3404).
- Settled, so do not bring back: the report's "book fingerprint mismatch" and "sample world dropped" claims are false.
  Social sign-in needs no harness change. Verify on Sonnet was dropped by the owner's model rule.
- The harness (agent 5) is **not to be changed now**; parked items are on the checklist.
