# Prompt: improve Compass (agent 1)

For a new chat that builds Compass, and only Compass. Written 2026-12-31 (D-474).

## Job

Compass (`agents/compass`) talks with the user and writes the package the later agents build from.
Make it capture well, assume sensibly, add detail, and let the user change anything.

Improve what exists. No new engine, no redesign, no helper agents. If something already works, leave it.

Read first: `docs/implementation/HANDOFF-agents-1-4.md` (sections 4 and 7) and checklist A in `AGENTS-CHECKLIST.md`.
Line numbers are starting points. Where this page differs from those two, this page wins.

## Where to work

- Main folder, branch `feat/combined-work`. No new branch, no push, no change to `main` without the owner's word.
- Start only when the Research work is committed. No other session edits the repository meanwhile.
- Tag `pre/compass-<yyyymmdd-hhmm>` first. `just` is not installed: use `uv run`. Never read or print `.env`.
- Baseline first: `uv run pytest agents/compass -m "not integration and not live" -q`, lint, typecheck.
  Write down what already fails.

`C` = `agents/compass/src/mde_compass`

## Model: Claude Haiku 5.5 only

- Every Compass call, capture and detail alike: `MODEL_ROUTES=claude-haiku-5-5`. No Luna, no Sonnet.
- The project's default model is OpenAI's, so **every live command must carry `MODEL_ROUTES`**.
- No model or vendor name in code or prompts. Leave each call on the route it has.
- Reasoning: `high` for `situate`, `merge_claims`, `propose_features`, `propose_look`, `package_outline`,
  `package_slice`, `package_shared`, `package_read`. `medium` for the rest.
- **Trap, time limits:** a live call gets the smaller of its route's limit (`fast` 30 s, `standard` 60 s, `deep` 120 s,
  set in the gateway) and its own limit (`C/config.py`). Raise both: pass a `GatewayConfig` in `C/compose.py` and raise
  the call's figure. Otherwise slow calls silently become basic text.
- Thinking counts against the output limit, so raise output limits too. Keep each prompt under 100,000 tokens (above
  that Haiku costs five times as much).

## 1. Capture

At most 8 questions, as today (`C/config.py:193`; the look questions do not count). Ask only when a wrong guess would
change which screens get built. Multiple choice, plain words, a recommended option.

- **Money** (only if money is involved): pay in the app, at the place, later, or no payment. Is it an app feature or a
  real service or product? (`C/domain/package.py:67`; copy the pattern in `engine/question_talk.py`.) The feature card
  already has "Pay inside the app": the two must agree.
- **Platform:** iPhone, Android or both. Both if unanswered. No web option.
- **Sign-in:** add guest and social to what exists. The app only pretends; the approval page says so.
- **Design:** ask the look questions together, with one new picture-style question. Modern, premium colours that are
  easy on the eyes.
- **Stop asking** about slow networks and accessibility. Both are always on.

## 2. Assume

Assume what a normal app of this kind does in this country, mark it `guess`, show it.

- Currency, tax, refunds, rounding, units, time zone, week start, booking horizon, already-started items, who approves,
  what each screen shows and sends, how often each role uses the app.
- A missing "what if" gets a sensible default, never a silent "not applicable" and not a new question.
- Edit `calls/package_{outline,slice,shared}/system.jinja` and bump their versions.
- **Trap:** `engine/package_marks.py:160` with `catalog/package_facts.yaml` turns unsaid money, opening times, contacts
  and partner claims into open "you tell us" points, which undoes the assumption.

## 3. Enhance and detail

What the user said or chose is used and not changed. If it cannot work as said, change it and show them. What Compass
adds is marked "added by us".

- **Features:** a needed one comes pre-ticked, only when you are certain the app is broken without it. Others unticked.
- **Admin side:** if someone has to run the app, add that role with simple screens, within the chosen size. Both the
  customer and the admin side when both are needed.
- **Every screen:** content, actions, rules, and loading, empty, error and retry states. Equally deep at 10, 20, 40 and
  60 screens.
- **Builder limits:** at most 60 screens, and at most 5 main places (tabs) for each role.
- **Colours:** add success, warning, error and info to every palette. The builder has no `info` role, so give it its own
  colour name. New roles need defaults, or saved packages fail.
- **Pictures:** one record for each screen that needs one: subject, mood, shape, source (stock, upload or placeholder).
- **Effects and animation are compulsory:** the look always names which it allows, never none, at most 3 motion styles.
- **Messages:** each gets a channel and a refusal line. Channels: `push`, `text message`, `sms`, `email`, `in the app`,
  `inbox`.
- **Promise only what can be built.** Not in this build: contacts, microphone, Bluetooth, NFC, health data, speech,
  background location, in-app purchase. Calendar, camera, photos, location, notifications and fingerprint or face unlock
  can be offered. Today Compass says camera and biometrics need extra engineering (`C/engine/service.py:944`,
  `catalog/capabilities.yaml`): make it agree.
- **One size table**, with no gaps between sizes (`C/engine/package_write.py:75`, `C/catalog/size_bands.yaml`,
  `packages/compass-intake/.../formats.py:53`). Research's own table belongs to the Research work.

## 4. Show and let change

- **A failed step is never silent:** say which parts are basic and offer to redo them. Today only a yes/no and a general
  notice are kept (`engine/package_controller.py:146`, `:268`; `engine/feature_card.py:252`). A reached money cap counts
  as a failed step.
- **Every `guess` can be changed at approval,** including platform, roles and prices, and the change reaches the export.
- Clear the leftover notes (`package.reading.left`, please-check and open points): fix them, or show them at review.

## 5. Hand over

A new package field goes in `C/domain/package.py` (with a default), `engine/package_wire.py`, the join, the prompt,
**every reader** (`packages/compass-intake`: `book_package.py`, `book_package_short.py`, `package.py`;
`agents/research/.../intake/pack.py`, only that file), then the view, document and both pages.
A missed reader loses the field with no error.

Also update: English and Hindi strings, `compass.js`'s key list, `apps/web/tests/test_ui_contract.py`, the call-count
test, and the website's `looks.ts`, which drops colour roles it does not list.

## Not this task

Changing Research (beyond `intake/pack.py`), Spec, Verify or the harness. Deleting old code paths (A20). Moving the
later readers off the older Brief sections (A17). Hindi content. Right-to-left. Privacy, security and safety items.

## Order

1. Model, reasoning, time limits, failed-step notice. Then one live small talk to prove Haiku gets through it with no
   fallbacks.
2. Questions and assumptions.
3. Detail, new fields, readers.
4. Review page and editing. Then the final live talks.

## Money

- **USD 4 at most for this task,** all live runs together. Never raise a cap.
- The code caps Compass at USD 3.00 in all, counting every Compass call ever made, not each run. Set
  `COMPASS_LIVE_BUDGET_USD=3.00` and leave `LLM_BUDGET_USD` at its default. At a cap, calls silently become basic text.
- Haiku is cheap: the live work should cost well under USD 1 (an estimate, never measured). Run `uv run mde budget`
  before and after each live run and report the real figure.

```bash
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 COMPASS_LIVE_BUDGET_USD=3.00 uv run python -m evals.compass.live_talk small medium
```

## Quality bar (Haiku)

No live Compass run has been recorded on this machine, so prove it. The two talks (a village bread oven, a trekking
dating app) play scripted answers.

- At most 8 questions, each sensible and about that app. The person's choices unchanged.
- Every screen has content, actions, rules and the four states.
- Nothing illogical: every screen has a way in and out, every action leads somewhere, every path ends, every role a step
  needs exists, no two rules contradict. Check by code what code can check.
- No fallbacks.
- Read both packages whole. Put the small one beside `docs/compass/outputs/stand-in-package-small-laundry-room.json`
  (12 screens, 30 rules, 8 paths; another model and another app): as detailed for each screen, or say where not.

If Haiku falls short, raise the reasoning, then the limits, then split the call. If it still falls short, show the owner
the examples and ask before using a bigger model.

## Done when

- Offline tests pass apart from the baseline.
- A test that fails one call shows it on the review page.
- A test changes the platform, a price and the admin role, and all three appear in the export.
- The small and medium live talks meet the quality bar. Show the owner examples, weak ones included.
- The live export goes into Research offline:
  `uv run python -m mde_research_agent.book run --mock --export <export.json> --out <folder>`.
- The owner can try a real talk (port 8110, `/ui/`):

```bash
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 COMPASS_LIVE_BUDGET_USD=3.00 uv run python scripts/flow.py compass
```

## Records and report

Commit in logical steps. Update the readme, runbook, `PROGRESS.md`, `CURRENT_STATE.md`, the checklist and
`DECISIONS.md`. Report short and plain, verdict first: what works, what is weak, money spent, what was not verified.
