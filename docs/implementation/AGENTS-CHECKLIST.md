# Agents 1 to 4: decisions and checklist

Agreed with the owner on 2026-12-31, except where an item says **proposed**. Most of it was built on 2026-12-31 and 2027-01-01: a ticked box is done. The source
findings are in [the context-readiness report](../research/context-readiness/README.md); their IDs are kept so each can be
traced. Context, traps, order and testing are in [the handoff](HANDOFF-agents-1-4.md). The harness (agent 5) is not
changed for now. Privacy, security and safety findings are left out on the owner's order.

Under an item, **Now** is what the code does today (read on 2026-12-31, nothing run; line numbers are a starting point)
and **Watch** is what else must change with it.

## Rules for every item

1. **Assume like a normal app, show it, let the user change it.** A question is asked only when a wrong guess would
   change which screens get built.
2. The built app must not be logically wrong, defective or bad-looking. The design is modern and advanced.
3. Effects, animation, layout and motion are compulsory in every app, a few per screen.
4. Result quality comes first, then cost.
5. English first. Hindi later.
6. What Research writes must be more than enough for the next agent at 10, 20, 40 and 60 screens.
7. In every agent, what the user said or chose is used and not changed. It is changed only when it cannot work as said,
   and the user is shown that.
8. Agents run one after another. Each shows its cost and time and starts only on the person's clear yes.
9. Nothing over-built and nothing over-simplified: each agent does its own job in a normal, working way.

## Models, budget and search

- **Claude Haiku 5.5 everywhere. Claude Sonnet 5.6 only in Spec, where it matters.** Through the Anthropic API key. No
  Claude Code.
- Model names live in configuration only (`MODEL_ROUTES`), so the model or vendor can be changed later. Name all three
  routes, or the missing ones go to OpenAI.
- **Reasoning:** never below `medium` for Haiku (the gateway already does this). `high` for the thinking steps listed
  below. `medium` for high-volume page reading. The gateway's highest value is `high`.
- If a step fails its quality check, raise its reasoning first. Ask the owner before moving a step to a bigger model.
- Thinking counts against a call's output limit and its time limit, so raise both when reasoning is raised.
- Keep each Haiku prompt under 100,000 tokens (above that it costs five times as much).
- **Search:** Keenable first, Tavily second, always with a key.
- **Budget:** USD 8 in all for testing these changes, every agent and every paid search together.

## Checklist A: Compass (agent 1)

Built 2026-12-31 (D-475, D-476); the "Now" lines below are how it was before. **Open: A17 and A20** (not part of that
work). A6 rests on the writing prompt, not on a check in code. A19: every line shown can be changed; a kind of person
cannot be removed on the page.

`C` = `agents/compass/src/mde_compass`. Pages: `apps/web/console/agents/compass/compass.js` (`/ui/`) and
`apps/web/app/app/session/live` (website). Spend cap today: USD 3.00 (`C/config.py:282`); it can only be lowered.

**A new package field** is declared in `C/domain/package.py` (with a default), then `C/engine/package_wire.py`, the join,
the prompt, **every reader** (`packages/compass-intake/.../book_package.py` and `book_package_short.py`, its older
`package.py`, `agents/research/.../intake/pack.py`), then the view, document and both pages. Readers copy fields by name,
so a missed one is lost without an error.

- [x] **A1. Assumption rules.** Currency, tax, refunds, rounding, units, time zone, week start, booking horizon,
  already-started items, who approves, what each screen shows and sends, and how often each role uses the app are assumed
  from the country and the kind of app, marked `guess`, and shown on the review page.
  (G-3207, G-2204, G-3404, G-2104, G-2105, G-2111, P-3501, G-1003, G-3001, P-3003)
  - Now: only a general "guess with a reason" rule in `C/calls/package_{outline,slice,shared}/system.jinja` (bump the
    version in `spec.py`).
  - Watch: `C/engine/package_marks.py:160` with `catalog/package_facts.yaml` turns an unsaid money amount, opening time,
    contact or partner claim into an open "you tell us" point, which undoes the assumption. The review list shows 15.
- [x] **A2. A missing "what if" gets a sensible default,** never a silent "not applicable" and not a new question. (P-1002)
  - Now: `C/calls/package_slice/system.jinja:14` lets any line be "not applicable"; code closes some
    (`C/engine/package_write.py:424`).
- [x] **A3. One money question, only when money is involved:** pay in the app, at the place, later, or no payment; and
  whether the thing paid for is an app feature or a real service or product. (G-2201, P-3302)
  - Now: money is one free line (`C/domain/package.py:67`). Copy the forced feature-card pattern in
    `C/engine/question_talk.py`.
  - Watch: the 8-question cap (`C/config.py:193`); `feature_card.yaml` already has "Pay inside the app", default no.
- [x] **A4. One platform question:** iPhone, Android or both (both if unanswered). No "web" answer (D-461). (G-3405)
  - Now: `devices.profile` asks phones, tablets or low-end (`C/catalog/slots.yaml:1373`); there is no platform field.
  - Watch: `book_package_short.py:248`, Research `intake/pack.py:245`; `C/views/package_view.py:27` hides devices.
- [x] **A5. Necessary features come pre-ticked** and marked "added by us"; the user can untick. Add one only when 110%
  sure the app is broken without it. Anything else is offered unticked.
  - Now: ticked means the model said "first" (`C/engine/feature_card.py:338`, `C/calls/propose_features/`). The outline
    can already add up to 5 needed features shown as "We added X" (`C/engine/package_plan.py:209`).
- [x] **A6. Admin side.** When someone has to run the app, add that role with simple screens, inside the chosen size.
  Both customer and admin sides when both are needed. (G-3507)
  - Now: the outline already asks for the people who look after the app; nothing enforces it and the page shows no roles.
    Size is worked out from the screen count after writing (`C/engine/package_write.py:203`).
- [x] **A7. Guest and social sign-in** become answers. The built app only pretends, and the approval page says so. The
  button simply goes on. (G-3302)
  - Now: phone code, email and password, or none (`C/catalog/slots.yaml:920`); the page has no sign-in line.
- [x] **A8. Accessibility on by default,** no question: readable contrast, large enough touch targets, larger text does
  not break a screen. (G-3006, G-3408)
  - Now: a default exists but it can still be asked (`slots.yaml:1766`); palette contrast is already checked.
- [x] **A9. Slow network is no longer asked.** Every screen still has loading, empty, error and retry states. (G-3409)
  - Now: can still be asked (`slots.yaml:561`, `:1712`; `needs_checklist.yaml:43`).
- [x] **A10. Colours:** every palette also carries success, warning, error and info. Ask for modern, premium palettes
  that are easy on the eyes. (G-1004, P-1003)
  - Now: 8 roles, no status colours (`C/domain/package.py:258`, `C/calls/propose_look/`).
  - Watch: the harness has no `info` role, so give info its own colour name. New roles need defaults or saved Briefs
    fail. Also `look_fallback.py`, `look_contrast.py`, `views/package_doc.py`, `catalog/package_text.yaml`, and the
    website's `looks.ts:19`, which drops roles it does not list.
- [x] **A11. One picture-style question** in the look step, and **one picture record per screen** that needs one: subject,
  mood, shape, source (stock, upload or placeholder). (I-1003, G-1005)
  - Now: missing (`C/engine/look_cards.py:54`, `C/domain/package.py:321`). Spec must carry it on (D7).
- [x] **A12. The look states the effects it allows.** (G-3108)
  - Now: no field (`C/domain/package.py:321`, `C/calls/propose_look`).
- [x] **A13. A failed step is never silent.** Say which parts are basic and offer to redo them. Done when: a test that
  fails one call shows it on the review page. (B-1002)
  - Now: the gateway already limits parallel calls (standard 8, deep 2), retries and repairs once; a failed call still
    becomes basic text, with only a generic notice in live mode (`C/engine/package_write.py:111`).
  - Watch: a new view field, the page's key list (`compass.js:98`), English and Hindi strings,
    `apps/web/tests/test_ui_contract.py`.
- [x] **A14. Messages carry a channel and a refusal line,** both assumed. Spell channels as the harness does (handoff
  section 7). (P-3301)
  - Now: a message has when, to, text, opens, switch (`C/domain/package.py:208`).
- [x] **A15. Promise only what can be built.** Contacts are "not in this build". The device calendar works. Compass and
  Spec must say the same about camera and biometrics. (G-3301, B-3305)
  - Now: Compass says they need extra engineering (`C/engine/service.py:944`, `catalog/capabilities.yaml`); Spec's
    `capability_sheet.yaml:78` says standard. "Not in this build" already has a route (`C/engine/package_base.py:174`).
- [x] **A16. One size table** with no gaps between sizes. (B-1001)
  - Now: three: `C/engine/package_write.py:75`, `C/catalog/size_bands.yaml` (8-15, 20-30, 40-60), Research
    `book/limits.py:56`. Also `compass-intake/formats.py:53`.
- [ ] **A17. The package is the contract.** No later reader uses the older Brief sections. (G-1001)
  - Now: Research `intake/reader.py` and compass-intake `reader.py` (used by Spec) still read them.
- [x] **A18. Compass clears its own leftover notes** (`package.reading.left`, please-check and open points): fix them or
  show them at review.
- [x] **A19. Everything marked `guess` can be changed at approval,** and the change reaches the package. Done when: a test
  changes the platform, a price and the admin role and sees all three in the export.
  - Now: a guessed line can be changed or confirmed, not removed (`C/engine/package_change.py`); people and admin are not
    shown; a size change does not rewrite screens; after approval the page is fixed.
- [ ] **A20. Cut:** the unused outline path (`calls/draft_outline`, `draft_module`, `review_structure`,
  `engine/structure_*.py`; **not** `package_outline`), the old interview path, the two accessibility options.
  Old Brief sections only after A17. (C-1001 to C-1003, C-3402)
  - Now: the outline path (D-520) and the old interview path (D-521) are gone. Left: the two accessibility options, which go
    with the talk without the package (cut 3 of `PLAN-compass-old-code-removal.md`), and the old Brief sections, after A17.
  - Watch: `agents/compass/tests/domain/test_contract_modules_import.py:30` pins the number of calls.
  - [Removal plan](PLAN-compass-old-code-removal.md) (2027-01-01): proposed, waits for the owner's yes.
- [x] **A21. Reasoning levels** (`C/config.py:46`): `high` for `merge_claims`, `situate`, `propose_features`,
  `propose_look`, `package_outline`, `package_slice`, `package_shared`, `package_read`; `medium` for the rest.
  - Now: the first two are already high. Raise output limits **and the time limits** (55 s for features and look, 120 s
    for package, `C/calls/base.py:117`), or calls time out into basic text.

## Checklist B: Research (agent 2)

Built 2026-12-31 (D-467 to D-472); the "Now" lines below are how it was before. **Open: B8** (one live Haiku book
is written, status partial; the second run has not been made, so two runs are not compared). B1: Compass's later fields do not exist yet; the unread-key test
names them when they arrive. B10: Spec's estimate is shown beside the yes with the Spec work.

`R` = `agents/research/src/mde_research_agent`. Caps today: USD 5.00 and tripwire 4.50 per period
(`RESEARCH_LIVE_BUDGET_USD`, `RESEARCH_TRIPWIRE_USD`).

- [x] **B1. Read Compass completely.** Every record of the two hand-written packages already reaches the model. Make that
  a test, run it on a real export, and read the new fields (platform, payment, "added by us", status colours, pictures,
  channel, refusal line).
  - Now: `R/intake/pack.py` drops unknown keys without a word.
- [x] **B2. Cost estimate before a run:** model calls, searches, USD. Do not start a run the budget cannot finish. Record
  the real cost. (G-1103)
  - Now: an estimate exists only for the old engine (`R/inputs/preview.py:135`, `R/data/estimates.yaml`, the console's
    `views/inputs.js`). Nothing for book runs.
  - Watch: the old one uses tiny, small, medium, big; books use small, medium, large.
- [x] **B3. No search without a key.** Fail over to Tavily, and if neither key works, stop and say so. (B-1103, G-1101)
  - Now: a missing or refused Keenable key silently uses a free address (`R/adapters/search/keenable.py:63`, `:175`, and
    the page reader `adapters/fetch/keenable.py`). Failover and credit counting already exist.
  - Watch: `tests/adapters/test_keenable.py`, `test_search_credits.py`, `docs/runbooks/research-agent.md`.
- [x] **B4. Size limits.** A `large` size scaled by features, paths and screens, starting at 600 searches and 900 pages;
  small 150 and 250, medium 360 and 550 (D-466). Then measure.
  - Now: large gets medium's 300 and 480 (`R/book/limits.py:56`, `R/data/book/limits.yaml`).
  - Watch: the limits model refuses unknown keys; main screens are capped at 9 (`R/book/orders.py:71`).
- [x] **B5. Full sheets where they matter:** every screen with its own data or actions and every feature the user asked
  for. Short only for plain screens such as About.
  - Now: short when "ordinary" by name, or not main with one non-must feature (`R/book/orders.py:217`); whether the user
    asked is not looked at. `tests/book/test_orders.py` fixes today's depths. More full sheets cost more.
- [x] **B6. Each screen sheet is enough to build from:** what is shown and done, states, rules, data, pictures, and how
  good apps solve it, with sources.
  - Now: content, buttons, states, sorting, components and references are asked (`R/calls/book/write_sheet.py`); no own
    fields for rules, data, pictures or how good apps do it.
  - Watch: a new field needs `ScreenOut`, `ScreenSheet`, the printer and a call version bump. Spec picks it up itself.
- [x] **B7. Reasoning levels:** `high` for query and question writing, `cast`, `features`, `write_sheet`, `check_finds`
  and `look`; `medium` for `read_page` and the rest. Raise output limits.
  - Now: low or medium everywhere; `R/calls/book/asking.py:55` allows no `high`. Gap searches reuse the questions call.
- [ ] **B8. Quality test on Haiku:** right comparable apps, good searches, keeps only what its quote supports. Compare two
  runs of one input. (P-1101)
- [x] **B9. Fix the readme's route sentence** (`agents/research/README.md:90`). (B-1101)
- [x] **B10. A recorded yes after Research,** showing what was found and Spec's estimate.
  - Now: the website waits for "Write my plan" (`apps/web/app/app/components/research/index.tsx:42`) but records nothing
    and shows no estimate. Elsewhere Spec picks the newest usable run itself.

## Checklist C: Spec (agent 3)

2027-01-01: the ticked items are built and tested offline on `claude/spec-agent-improvements-5edd0b` (D-480 to D-489); no complete live book has confirmed them. Open: C13 (not measured on a whole book), C14, C16.

`S` = `agents/spec/src/mde_spec_agent`, `L` = `S/lanes/book`, `K` = `packages/spec-core/src/mde_spec_core`. Caps today:
USD 5.00 and tripwire 4.50 (`SPEC_LIVE_BUDGET_USD`, `SPEC_TRIPWIRE_USD`).

**Job:** turn Compass's package and Research's book into one complete, detailed and consistent description of up to 60
screens. Every screen is deep, screen 60 as deep as screen 1. Spec says what each screen holds, does and means; the
builder stays free to make it beautiful. 120 screens and more is a later job.

**The user's word wins.** Spec changes what the user said or chose only when it cannot work as said, and shows that at
approval. Spec may add things, marked as added.

- [x] **C1. Sonnet 5.6 price and a correct estimate.** Add `claude-sonnet-5-6` to the gateway's `pricing.yaml` (vendor
  anthropic, input "2.00", cached "0.10", output "10.00", no effort floor; check the live price page), add it to
  `packages/llm-gateway/tests/test_pricing.py`, and price the estimate and reservations per route.
  - Now: no row, so every call is refused. Spec prices every call as Haiku (`S/views/book_estimate.py:146`,
    `S/compose.py:166`), so with Sonnet the estimate is many times too low and a run stops at its cap partway.
- [x] **C2. Set the models** (agreed 2026-12-31, D-461): move `screen_works` and `screen_layouts` from the `deep`
  route to `standard`, so Sonnet covers only `look`, `look_ideas`, `settle`, `things`, `ways`, `operations`, `patterns`
  (handoff section 0). Raise `judge` and `builder_check` to `high`.
  - Watch: most calls are cut at 305 s and deep ones at 420 s. Saved answers record neither model nor effort, so after a
    change start a new run, never `--from-run`.
- [x] **C3. Nothing the user said is lost.** Every `said` line is used; any other unused line is listed as not needed with
  a reason. Done when: a code check finds no unused `said` line. (B-4001, P-4001)
  - Now: a said line set aside as "not needed" counts as used, and unused lines are only warnings
    (`K/book/checks_base.py:34`, `:85`; writers in `L/backbone_brief.py`, `side_common.py`, `side_paths.py`,
    `backbone_operations.py`).
  - Watch: new Compass fields are dropped silently by `compass-intake/book_package.py`; spec-core records refuse extras.
- [x] **C4. A choice input keeps its values.** (B-3202, P-3203)
  - Now: neither operation inputs (`L/operations/schema.py`) nor screen inputs (`L/screen_works/schema.py:85`) carry
    choices. The harness takes them only through `ref` = `Thing.field`; for screen inputs write them in `what` or
    `limits`.
- [x] **C5. One name for the in-app channel:** `L/side_messages.py:30` writes "inside the app"; write "in the app".
  (B-3301)
  - Watch: line 122 keeps an unchanged old message, so `--from-run` keeps the old word.
- [x] **C6. Reminders reach the worker that sends them,** with time and receiver, assumed when not said. (B-3303)
  - Now: no worker reads a message's time or receiver. Write them into the sending operation's `does`, or a rule that
    names that call, with the message id.
- [x] **C7. Signed in, signed out.** Signed out opens welcome or sign-in; signed in opens the role's home; any input signs
  in; sign out returns to welcome; every screen has a back rule; a role's first screen is its home, never sign-in.
  (G-2001 to G-2003, P-2001, B-2001)
  - Now: the back rule is checked (`K/book/checks_works.py:72`). The rest is not stated, and the first screen is copied
    from Compass unchecked (`L/sorting.py:108`). Also `L/ways/system.jinja:10`.
- [x] **C8. Every list is complete:** add pull to refresh and two kinds of empty. (G-2004, G-2101 to G-2110, B-2101 to
  B-2103, B-2105, P-2101, P-3201)
  - Now: mostly there (`K/data/book-questions.yaml`: loading, empty, very full, failed, order, next page, search, reload).
    Each new question becomes required.
- [x] **C9. Every form and button:** add plural words, input limits on calls, keyboard type and undo. (G-2202, G-2203,
  P-2201, B-2002, B-2003, B-2201 to B-2203, G-3003 to G-3005, G-3208, G-3403, G-3411)
  - Now: waiting, success, failure and lost answer are already asked. The words step refuses plural keys
    (`L/words/spec.py:17`, `K/book/texts.py:170`); the harness supports `.one`/`.other`.
- [x] **C10. Data:** the place's time zone, an outside service down, really empty sample rows. (G-3201 to G-3203, G-3205,
  G-3209, G-3210, B-3304)
  - Now: money units, currency, worked examples, broken and full rows and a refused camera exist. Refusal words must sit
    on the screen itself.
- [x] **C11. App-wide design, stated once:** tabs with a word and an icon, at most five main places with the rest behind a
  "More" screen, one icon style, app icon and opening screen, movement between pages, gestures, spacing, text size,
  picture sizes, small and large phones. (G-3002, B-3002, G-3101 to G-3103, G-3105 to G-3107, G-3109, G-3407, G-3410,
  P-3404)
  - Now: look and patterns exist; places are cut to 5 (`L/backbone_ways.py:288`) and nothing writes "More". Screens come
    only from Compass briefs (`L/sorting.py:228`), so "More" needs a brief, route and sheet. The look and patterns
    prompts were not read for icons and gestures.
- [x] **C12. Room for the builder.** (P-3103, P-1201)
  - Now: mostly there (3 layouts for main screens, 2 for others, one recommended). Loosen the percent-zone demands
    (`L/screen_layouts/system.jinja`) and the look prompt (`L/look/system.jinja:44`).
- [ ] **C13. Detail without repetition.** Keep each screen's sheet well under the builder's limit (handoff section 7).
  Never cut what a screen needs. (B-1201)
  - Now: size limits count prose only (`K/data/book-limits.yaml:48`); a whole-portion check warns at 28,000 tokens, but
    the harness does not read those portions.
- [ ] **C14. One hand-over file, `records.json`.** Low value, do last. (G-1203, C-1101, C-1201 to C-1203, C-2001, C-2002,
  C-2101, C-2102, C-2201, C-3001, C-3403)
  - Now: the harness already takes `records.json`; Spec still prints the rest, which `book show` and the hash use.
- [x] **C15. Estimate and go-ahead:** cost and time before running; any clear yes moves on; a test run records "test
  approval". (G-1205, B-1202, B-4002)
  - Now: a preview exists (`S/api/app.py:243`), but the website starts Spec with none
    (`apps/web/app/scripts/agents-proxy.ts:448`), and the bench's approval is stored like a person's
    (`S/service_book.py:296`).
- [ ] **C16. Stopping a local run stops its fake server.** (B-4003)
  - Now: `scripts/flow.py:144` already does this on a normal stop. Skip unless it is seen again.
- [x] **C17. Write `records.json` the way the harness reads it** (handoff section 7): one font group, motion in
  milliseconds with at most 3 styles, hex colours with their own names, and state meanings, worries, spoilers and sound
  moved into fields a worker reads. Done when: `check` passes on a fresh book and a code check covers each rule.

## Checklist D: Verify (agent 4)

> **2027-01-01:** Verify is a step of the book run and was tried live (D-490 to D-498; results: `docs/packages/verify-agent.md`). The boxes below stay open: 3 of 6 planted faults, and a second reading still finds things.

`V` = `agents/verify/src/mde_verify_agent`.

**Job:** the last reader before the harness. It finds what is missing, wrong or thin and fixes or adds it. It changes
nothing when nothing is wrong. It writes no `task.md` and does no splitting: the harness already makes the shared text and
each screen's task from `records.json`.

**Today:** it reads only Spec's older output and a book run returns before loading it (`S/service.py:969`). Much of what
it should do already runs inside Spec's book steps: reuse those, do not write a second copy.

- [ ] **D1. Check the book.**
  - Now: `V/checks.py`, `digest.py`, `port.py` and `repair.py` are built on the old graph. Reusable: the defect, patch
    and report types, the two-round ledger, plugin loading. The input is `K/book/book.py`.
- [ ] **D2. Call it** as a book step in `S/run/pipeline.py:75` before `book_check`, and show what it found and changed at
  approval. (G-1204, G-1305)
  - Watch: the profile follows the size (small `compact`, medium `standard`, large `deep`) and only `deep` runs Verify,
    so pass `deep` for books or change the setting.
- [ ] **D3. Free checks by code, every run:** every `said` line used and unchanged; signed in and out work and the first
  screen is the home; platform stated; lists and forms have loading, empty and error states; each journey can be walked
  from start to end. Then the harness's `check`, with `LLM_MODE` unset. (I-2001, G-1304)
  - Now: the 20 book checks already cover used lines, complete buttons, reached routes, states, rules used and one name
    per thing (`K/book/checks*.py`). Add the missing ones there. Nothing calls the harness from Python.
- [ ] **D4. The same thing the same way:** one definition each of search, top bar, bottom bar, cards, buttons, empty state
  and wording, used by every screen.
  - Now: `L/screen_family.py:115` aligns screens of one kind only.
- [ ] **D5. Depth:** rewrite only thin or vague screens.
  - Now: `L/step_screens.py:91` (`book_deepen`) rewrites questioned screens; check 17 measures depth. Reuse.
- [ ] **D6. Design suggestions, not orders:** a few choices each for motion, transitions, effects, font pairs and a
  highlight moment per screen; Lucide icons. Blur and glass work only on iPhone. Never restrict layout or style beyond
  what the user chose. `harness/skills/` shows what the builder already knows: fit it, do not repeat it.
  - Now: each look has motion, icons and pictures (`K/book/looks.py:133`); effects, pairs and highlights were not checked.
- [ ] **D7. Pictures:** subject, mood and search words for each screen that needs one, written where the harness reads
  (the screen's parts or handover). No made-up links: the harness fetches from Pexels.
  - Now: only one text for the whole look (`K/book/looks.py:161`).
- [ ] **D8. A richer first screen** (the main role's home): it is built first and sets the bar.
- [ ] **D9. Stranger test:** what would a builder have to make up from one screen's notes? Fill those gaps.
  - Now: `L/builder_check/` already asks this (`screen_critic.py:50`). Reuse, raise the effort.
- [ ] **D10. Protect the user's look:** chosen colours, fonts and style in `must_hold`.
  - Now: nearly done (`L/character/build.py:65` writes colours and rules). Check that fonts reach it.
- [ ] **D11. Limits:** changes only when something is found; code applies (one writer); at most 2 rounds; added things
  marked; the user's choices never changed; cost and time shown; the shared text stays within a fixed size; no blocker
  left in `verify.json`.
  - Now: the ledger and one-writer patching exist for the old path. The book estimate has no Verify calls.
- [ ] **D12. Gaps actually get fixed.** Send them back to the screen writer as questions (as `book_deepen` does), through
  Spec's saved-answer runner so a resume does not pay twice. (G-1303, B-1301, B-1302)
  - Now: most repair classes are never applied (`S/run/verify_apply.py:66`), a failed patch gets no second pass, and
    degraded screens never show (the flag is `degraded_node`, the view looks for `degraded`).
- [ ] **D13. Prompts that fit the book and Haiku:** speak of the build book; return criteria by number; ten findings, not
  25; drop the unused summary. (P-1301 to P-1303, C-1301)

Verify runs inside Spec's process, so it takes Spec's model settings. Keep its calls off `deep`, so they are Haiku, and
use `high` reasoning, since Haiku is checking Sonnet's work.

## Parked: harness changes (not now)

The owner does not want the harness changed yet. These stay written down.

- **H2:** a "More" tab built by the harness (I-3003). For now Spec writes a "More" screen (C11).
- **H3:** read status colours, pictures and platform as their own fields, if the first run shows they are lost.
- **H4:** lock the user's chosen look in code. Today the art director is told "it is your start, not your limit". For now
  D10.
- **H5:** hold the size of a worker's message where it is built. For now C13 and D11.
- **H6:** print what no worker reads today: message time and receiver, state meanings, step worries, look spoilers and
  sound. For now C6 and C17.

## Not doing

| Item | Why |
| --- | --- |
| G-1002 sample world dropped | Checked: not true |
| G-3401, B-3404 right-to-left and Arabic or Cyrillic chat | English first; stop asking about right-to-left |
| G-3402 more languages, G-3412 formal "you" | English first; Hindi later |
| I-1001 one file per screen | The harness already gives each screen its own context |
| I-1002, I-3401, I-3001, I-3002 motion demo, large-text preview, two roles per person, first-run tour | Extra, not needed now |
| B-1003, P-1001 more than 60 screens | Sizes go up to 60 for now |
| G-1102 Claude's own web search | Search goes through Keenable and Tavily only |
| B-1104, C-1102, I-1101, I-1102 | Not needed; B2 covers the spend table |
| B-3302 app store rules | Payments are pretend; A3 already records what kind of thing is paid for |
| G-3406 tablet layouts | Phones only |
| G-1202 more than 60 screens in Spec | Later job |
| G-3104 font licence record, G-3508 event list and error log | Not needed for now |
| G-1302 Verify cuts the context into parts | The harness already does |
| Bugs inside `harness/` in the report (B-14xx and the like) | The harness is not being changed |
| Agent 3's ideas (I-1201 to I-3503, C-3302, C-3303, C-3502) | Extra, not needed now; I-2001 goes to agent 4 |

## Testing

Order, caps and commands are in [the handoff](HANDOFF-agents-1-4.md), section 10.

## Open

- Nothing is waiting on the owner (D-461). The plan to approve is [PROMPT-agents-1-4.md](PROMPT-agents-1-4.md).
- "talks.md" is left out of this work.
