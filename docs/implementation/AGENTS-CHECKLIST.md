# Agents 1 to 4: decisions and checklist

Agreed with the owner on 2026-12-31. **Nothing here is built yet.** The source findings are in
[the context-readiness report](../research/context-readiness/README.md); their IDs are kept so each can be traced.
The reasoning and the facts behind them are in
[the handoff](HANDOFF-agents-1-4.md). The harness (agent 5) is not changed for now. Privacy, security and safety findings are left out on the owner's order.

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

- **Claude Haiku 5.5 everywhere. Claude Sonnet 5.6 only in Spec, for its heavy calls.** Through the Anthropic API key.
  No Claude Code.
- Model names live in configuration only (`MODEL_ROUTES`, one setting per agent process), so the model or the vendor
  can be changed later. No engine code names either.
- **Reasoning:** never below `medium` for Haiku (the gateway already does this, after a measured test). `high` for the
  thinking steps listed below. `medium` for high-volume page reading.
- If a step fails its quality check, raise its reasoning first. Ask the owner before moving a step to a bigger model.
- Thinking counts against a call's output limit, so raise that limit whenever reasoning is raised.
- Keep each Haiku prompt under 100,000 tokens (above that it costs five times as much).
- **Search:** Keenable first, Tavily second, always with a key.
- **Budget:** USD 7 in all for testing these changes, every agent and every paid search together.

## Checklist A: Compass (agent 1)

Paths are under `agents/compass/src/mde_compass/`.

- [ ] **A1. Assumption rules.** Currency, tax, refunds, rounding, units, time zone, week start, booking horizon,
  already-started items, who approves, what each screen shows and sends, and how often each role uses the app are
  assumed from the country and the kind of app, and marked `guess`. Where: `calls/package_*/system.jinja`.
  Done when: none of these is left open or asked, and each shows on the review page.
  (G-3207, G-2204, G-3404, G-2104, G-2105, G-2111, P-3501, G-1003, G-3001, P-3003)
- [ ] **A2. A missing "what if" gets a sensible default,** never a silent "not applicable" and not a new question.
  (P-1002)
- [ ] **A3. One money question, only when money is involved:** pay in the app, pay at the place, pay later, or no
  payment; and whether the thing paid for is an app feature or a real service or product. (G-2201, P-3302)
- [ ] **A4. One platform question:** iPhone, Android or both (both if unanswered). Where: `catalog/slots.yaml`, next to
  `devices.profile`. (G-3405)
- [ ] **A5. Necessary features come pre-ticked** and marked "added by us"; the user can untick. "Necessary" means the
  app is broken without it. Anything else is offered unticked. Where: `calls/propose_features/`.
- [ ] **A6. Admin side.** When someone has to run the app, add that role with simple screens, counted inside the chosen
  size. One app, several roles. (G-3507)
- [ ] **A7. Guest and social sign-in** become answers. The built app only pretends to sign in, and the approval page
  says so. The button simply goes on, so the harness needs no change. (G-3302)
- [ ] **A8. Accessibility on by default,** no question: readable contrast, large enough touch targets, larger text does
  not break a screen. (G-3006, G-3408)
- [ ] **A9. Slow network is no longer asked.** Every screen still has loading, empty, error and retry states. (G-3409)
- [ ] **A10. Colours:** every palette also carries success, warning, error and info colours. Ask the model for modern,
  premium palettes that are easy on the eyes. Where: `calls/propose_look/`. (G-1004, P-1003)
- [ ] **A11. One picture-style question** in the look step, and **one picture record per screen** that needs one:
  subject, mood, shape, and where it comes from (stock, upload or placeholder). (I-1003, G-1005)
- [ ] **A12. The look states the effects it allows,** so the builder has something to follow. (G-3108)
- [ ] **A13. A failed step is never silent.** All writing calls start at once today, with no cap, and a failed one is
  filled with basic text that the user is not told about. Cap the parallel calls (start at 8), retry once, then say
  which parts are basic and offer to redo them. Where: `engine/package_write.py`. Done when: a test that fails one call
  shows the warning on the review page. (B-1002)
- [ ] **A14. Messages carry a channel and a refusal line,** both assumed. (P-3301)
- [ ] **A15. Promise only what can be built.** Contacts and device calendar are marked "not in this build". Compass and
  Spec read one table for camera and biometrics. (G-3301, B-3305)
- [ ] **A16. One size table** for Compass and Research, with no gaps between sizes. (B-1001)
- [ ] **A17. The package is the contract.** Write that down, and no later reader uses the older side views. (G-1001)
- [ ] **A18. Compass clears its own leftover notes** before hand-over: fix them or show them at review. Research does
  not receive them.
- [ ] **A19. Everything marked `guess` can be changed at approval,** and the change reaches the package. Done when: a
  test changes the platform, a price and the admin role at approval and sees all three in the export.
- [ ] **A20. Cut:** the unused outline path, the old interview path, the two accessibility options, and the old brief
  sections written twice. For the last one, first check that no reader still uses them. (C-1001 to C-1003, C-3402)
- [ ] **A21. Reasoning levels** in `config.py`: `high` for `merge_claims`, `situate`, `propose_features`,
  `propose_look`, `package_outline`, `package_slice`, `package_shared`, `package_read`; `medium` for the rest. Raise
  output limits to match.

## Checklist B: Research (agent 2)

Paths are under `agents/research/src/mde_research_agent/`.

- [ ] **B1. Read Compass completely.** Checked on 2026-12-31 on the two hand-written stand-in packages: every record
  reaches the model; the user's raw sentences are left out on purpose. Turn that check into a test, run it on a real
  Compass export, and read the new fields (platform, payment, "added by us", status colours, pictures, channel,
  refusal line). Where: `intake/pack.py`.
- [ ] **B2. Cost estimate before a run:** expected model calls, searches and USD. Do not start a run the budget cannot
  finish. Record the real cost afterwards and use it for the next estimate. (G-1103)
- [ ] **B3. No search without a key.** Today a missing or refused Keenable key switches silently to a free address.
  Remove that: fail over to Tavily, and if neither key works, stop and say so. Count both providers' credits. Write
  down that a key is needed. Where: `adapters/search/`, `compose.py`, `config.py`. (B-1103, G-1101)
- [ ] **B4. A `large` size.** A large app gets the medium limits today (300 searches, 480 pages). Scale by the number of
  features, paths and screens. Starting point for 60 screens: 500 searches and 800 pages, then measure. Where:
  `data/book/limits.yaml`, `book/limits.py`.
- [ ] **B5. Full sheets where they matter.** Every screen with its own data or actions, and every feature the user
  asked for, gets a full sheet. Short sheets only for plain screens such as About. Where: `book/orders.py`.
- [ ] **B6. Each screen sheet is enough to build from:** what is shown, what can be done, empty, loading and error
  states, rules, data, pictures, and how good apps solve it, with sources. Check the sheet schema and add what is
  missing. Where: `data/book/sheets.yaml`, `calls/book/write_sheet.py`.
- [ ] **B7. Reasoning levels:** `high` for the query and question writing, `cast`, `features`, `write_sheet`,
  `check_finds`, `gaps` and `look`; `medium` for `read_page` and the rest. Raise output limits to match.
- [ ] **B8. Quality test on Haiku:** does it pick the right comparable apps, write good searches, and keep only what its
  quote supports? Compare two runs of the same input. (P-1101)
- [ ] **B9. Fix the readme's cost level** while there. (B-1101)
- [ ] **B10. A yes after Research.** Today Spec can start without one. Show what was found and Spec's estimate first.

## Checklist C: Spec (agent 3)

Paths are under `agents/spec/src/mde_spec_agent/` and `packages/spec-core/src/mde_spec_core/`.

**Job:** turn Compass's package and Research's book into one complete, detailed and consistent description of up to 60
screens. Every screen is deep, screen 60 as deep as screen 1. Spec says what each screen holds, does and means; the
builder stays free to make it beautiful. 120 screens and more is a later job.

**The user's word wins.** What the user said or chose is used and not changed: features, look, language and the rest.
Spec changes it only when it cannot work as said, and shows that at approval. Spec may add things, marked as added.

**Models:** Sonnet 5.6 for the heavy writing, Haiku 5.5 for the rest, by configuration for the Spec process only
(`MODEL_ROUTES`: `deep` to Sonnet; `standard` and `fast` to Haiku). Sonnet costs about 20 times as much per token.

- [ ] **C1. Give Sonnet 5.6 a price entry** in the gateway's `pricing.yaml`. Without one every call to it is refused.
  Then run the provider contract tests.
- [ ] **C2. Set the models.** The `deep` calls (`look`, `look_ideas`, `screen_layouts`, `screen_works`, `operations`,
  `patterns`, `settle`, `things`, `ways`) already are the heavy ones. Raise the two checking calls, `judge` and
  `builder_check`, to `high`, because they check Sonnet's work.
- [ ] **C3. Nothing the user said is lost.** On a sample app, 264 of 677 lines were put on no screen and no rule, and
  went to the builder as "undecided". Every `said` line is used; any other unused line is listed as not needed, with a
  reason. Done when: a code check finds no unused `said` line. Also read the new Compass fields. (B-4001, P-4001)
- [ ] **C4. A choice input keeps its values** and points to their list. (B-3202, P-3203)
- [ ] **C5. One name for the in-app channel:** Spec writes "inside the app", the builder accepts "in the app". (B-3301)
- [ ] **C6. Reminders carry their time and receiver** to the worker that sends them, assumed when not said. (B-3303)
- [ ] **C7. Signed in, signed out.** Signed out opens welcome or sign-in. Signed in opens the role's home. Sign-in is
  pretend and any input goes on. Sign out returns to welcome. Every screen has a back rule. A role's first screen is its
  home, never sign-in: the builder makes that screen first. (G-2001, G-2002, G-2003, P-2001, B-2001)
- [ ] **C8. Every list, filled in without asking:** first load, loading, both kinds of empty, error with retry, pull to
  refresh, next page, search when long, reload after a change. (G-2004, G-2101 to G-2110, B-2101 to B-2103, B-2105,
  P-2101, P-3201)
- [ ] **C9. Every form and button:** waiting and success words, undo or confirm, keyboard, input and file limits, plural
  words, one name for one thing, matching error sentences. (G-2202, G-2203, P-2201, B-2002, B-2003, B-2201 to B-2203,
  G-3003 to G-3005, G-3208, G-3403, G-3411)
- [ ] **C10. Data:** the place's time zone, one money format, two people changing one value, an outside service down,
  full, empty and broken sample rows, a worked example per rule, words for a refused camera or notification.
  (G-3201 to G-3203, G-3205, G-3209, G-3210, B-3304)
- [ ] **C11. App-wide design, stated once:** tabs with a word and an icon, at most five main places with the rest behind a "More" screen that Spec writes, one icon style, app
  icon and opening screen, movement between pages, gestures, spacing scale, text that follows the phone's setting,
  picture sizes, small and large phones, what to take and avoid from example apps. (G-3002, B-3002, G-3101 to G-3103,
  G-3105 to G-3107, G-3109, G-3407, G-3410, P-3404)
- [ ] **C12. Room for the builder:** whole layouts with one recommended, not small patches; no layout fixed too tightly.
  (P-3103, P-1201)
- [ ] **C13. Detail without repetition.** A sample's main screen file was 68,340 characters. Limit the whole message a
  worker reads (about 28,000 tokens), not only its prose. Text that repeats goes to the shared part. Never cut what a
  screen needs. (B-1201)
- [ ] **C14. One hand-over file, `records.json`.** The builder cuts it into parts itself. Stop printing what nobody
  reads. Measure which fields are read before cutting any; a useful unread field gets used instead. (G-1203, C-1101,
  C-1201 to C-1203, C-2001, C-2002, C-2101, C-2102, C-2201, C-3001, C-3403)
- [ ] **C15. Estimate and go-ahead, in every agent:** show cost and time before running; any clear yes starts the next
  agent; a test run records "test approval", never a person's yes. (G-1205, B-1202, B-4002)
- [ ] **C16. Stopping a local run stops its fake server.** (B-4003)

## Checklist D: Verify (agent 4)

Paths are under `agents/verify/src/mde_verify_agent/`.

**Job:** the last reader before the harness. It finds what is missing, wrong or thin and fixes or adds it. It changes
nothing when nothing is wrong. Today it reads only Spec's older output and a book run never calls it.

It writes no `task.md` and does no splitting: the harness already makes the shared text and each screen's task from
`records.json`, and would not read extra files.

- [ ] **D1. Read the book** (`records.json`). Reuse what exists: `checks.py`, `repair.py` (2 rounds), `port.py`.
- [ ] **D2. Call it** after Spec prints the book and before the person's approval; show what it found and changed.
  (G-1204)
- [ ] **D3. Free checks by code, every run:** every `said` line is used and unchanged (features, colours, language,
  platform); every screen can be reached and every button leads somewhere; signed in and out work and the first screen is
  the home; lists and forms have loading, empty and error states; one thing has one name. Last, the harness's own
  `check <book folder>`, so a passed book is not refused. It needs the harness packages installed and changes no harness
  code. (I-2001)
- [ ] **D4. The same thing the same way:** search, top bar, bottom bar, cards, buttons, empty state and wording are
  defined once and used by every screen. This keeps parallel workers consistent.
- [ ] **D5. Depth:** find thin or vague screens and rewrite only those.
- [ ] **D6. Design suggestions, not orders:** a few choices each for motion, transitions, effects, font pairs and a
  highlight moment per screen; icons from Lucide, which the harness has. Blur and glass work only on iPhone today. Never
  restrict layout or style beyond what the user chose.
- [ ] **D7. Pictures:** subject, mood and search words for each screen that needs one. No made-up links: the harness
  fetches real photos from Pexels.
- [ ] **D8. A richer first screen** (the main role's home), since it is built first and sets the bar.
- [ ] **D9. Stranger test:** Haiku gets one screen's notes and nothing else and says what it would have to guess. Fill
  those gaps.
- [ ] **D10. Protect the user's look:** write the chosen colours, fonts and style into the look's `must hold` list,
  which every harness worker reads. It is an instruction, not a guarantee.
- [ ] **D11. Limits:** changes only when something is found; Verify proposes and code applies (one writer); at most 2
  rounds; added things are marked; the user's choices are never changed; cost and time are shown first; the text shared
  by all screens stays within a fixed size.

Verify runs inside Spec's process, so it takes Spec's model settings. Its calls are on `standard` and `fast`, which are
Haiku there; keep them off `deep`. Use `high` reasoning, since Haiku is checking Sonnet's work.

## Parked: harness changes (not now)

The owner does not want the harness changed yet. These stay written down.

- **H2:** a "More" tab built by the harness (I-3003). For now Spec writes a "More" screen (C11).
- **H3:** use the status colours, pictures and platform choice as their own fields, if the first run shows they are lost.
- **H4:** lock the user's chosen look in code. Today the art director is told "it is your start, not your limit", and
  the hand-over does not mark which colours the user picked. For now D10.
- **H5:** hold the size of a worker's message where it is built. For now C13 and D11.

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
| Agent 3's ideas (I-1201 to I-3503, C-3302, C-3303, C-3502) | Extra, not needed now; I-2001 goes to agent 4 |

## Testing, in order

1. Offline and free: `just ci-fast`, both agents' tests, a mock chat (`uv run mde chat --local --memory`), the B1 test.
2. Live, within USD 7 in all: 10 screens first, read the cost estimates, then 20, 40 and 60 as the budget allows.
3. Check by eye: assumptions are sensible; the money and platform questions appear only when they should; no part is
   basic without a warning; every screen has a full enough sheet; the estimate is close to the real cost.

## Open

- The owner mentioned "talks.md" for later. Its purpose is not yet known.
