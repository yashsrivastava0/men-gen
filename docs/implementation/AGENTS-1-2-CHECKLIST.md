# Agents 1 and 2: decisions and checklist

Agreed with the owner on 2026-12-31. **Nothing here is built yet.** The source findings are in
[the context-readiness report](../research/context-readiness/README.md); their IDs are kept so each can be traced.
Agent 3 is under review next. Privacy, security and safety findings are left out on the owner's order.

## Rules for every item

1. **Assume like a normal app, show it, let the user change it.** A question is asked only when a wrong guess would
   change which screens get built.
2. The built app must not be logically wrong, defective or bad-looking. The design is modern and advanced.
3. Effects, animation, layout and motion are compulsory in every app, a few per screen.
4. Result quality comes first, then cost.
5. English first. Hindi later.
6. What Research writes must be more than enough for the next agent at 10, 20, 40 and 60 screens.

## Models and search (both agents)

- **Model:** Claude Haiku 5.5 for every call of agents 1 and 2, through the Anthropic API key. No Claude Code. Set it
  by configuration for these two processes only (`MODEL_ROUTES`); no engine code names a model.
- **Reasoning:** never below `medium` (the gateway already does this for Haiku, after a measured test). `high` for the
  thinking steps listed below. `medium` for high-volume page reading.
- If a step fails its quality check, raise its reasoning first. Ask the owner before moving a step to a bigger model.
- Thinking counts against a call's output limit, so raise that limit whenever reasoning is raised.
- Keep each prompt under 100,000 tokens (above that Haiku costs five times as much).
- **Search:** Keenable first, Tavily second, always with a key.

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
  says so. Ship together with H1 below. (G-3302)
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

## Work this creates for later agents

- [ ] **H1 (agent 5):** draw guest, Google and Apple sign-in as pretend buttons.
- [ ] **H2 (agent 5):** a "More" tab for screens that do not fit the bottom bar, instead of dropping them. (I-3003)
- [ ] **H3 (agent 5):** use the status colours, pictures, effects and platform choice that Compass records.
- [ ] **S1 (agent 3):** read the new Compass fields, and stop dropping research fields it never reads. (C-1101)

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

## Testing, in order

1. Offline and free: `just ci-fast`, both agents' tests, a mock chat (`uv run mde chat --local --memory`), the B1 test.
2. Live with Haiku, within the budget of USD 6: one run each at 10, 20, 40 and 60 screens.
3. Check by eye: assumptions are sensible; the money and platform questions appear only when they should; no part is
   basic without a warning; every screen has a full enough sheet; the estimate is close to the real cost.

## Open

- The owner mentioned "talks.md" for later. Its purpose is not yet known.
