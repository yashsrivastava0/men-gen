# Status of the coding harness at the 02:30 stop, 2026-12-27

**In one line:** every part of the harness is written and pushed, most parts pass their own offline tests, but no app has been built from start to end yet and no real model has ever answered.

Branch: `claude/harness-study-implementation-33189d` (not merged to `main`). Code: `harness/`. Plan and folder map: [PLAN.md](PLAN.md). How to run it: `harness/README.md`.

## What was seen working

| Part | What ran | Result |
| --- | --- | --- |
| Intake (reads the book) | both sample books | Box by Box: 20 screens, 46 calls, 0 unresolved references. Morning Bread: 7 of 30 screens written in the book, 68 lines listed as not built |
| App model | check, operations | 0 findings on both books, 17 tests; about half of the 40 operations have no test of their own |
| Generators | both books, twice | same bytes each time; Box by Box 165 files generated and 103 starter files, Morning Bread 135 and 98; 37 tests; all book formulas give their example's result |
| Type check of a generated app | both books | down to 4 errors at 02:13, all waiting for server files that were still being written |
| Web export of a generated app | Box by Box | builds, 4,258 modules, 4.6 s in Metro, in a scratch copy with two patches that have since gone into the template |
| Runtime, app side | plain logic | 42 tests (calls, repeat lock, late answers, shared state, session) |
| Runtime, shell | plain logic | 23 tests (moving, words, links) |
| Database store | PGlite | 20 tests on generated tables |
| Trials (build, open, photograph) | small fixture app, real Chromium | 8 tests |
| Models and runner | practice model, both real vendor adapters behind a fake transport | tests pass except one new one, see below |
| Roles, sheets, skills | both books | 13 role texts, 19 skills, 15 tests |

## Found by the first real runs

- Every screen of a real build showed the error page: the React Compiler did not recognise a store method called `use()` as a hook. The fix (`useValue`) was with its builder at 02:18; look at the last commits for whether it was proven.
- The web player for Lottie animations was missing, so no app could be exported. Added. It fetches its engine from a public server (cdn.jsdelivr.net, then unpkg.com) unless the app serves the file itself.
- Metro's shared cache can carry one copy's screens into another copy's export. Every app folder needs its own `MDE_METRO_CACHE`.

## Not proven, and nobody should assume it

1. **No real model.** Prompts, sheets, costs, cache use and vendor error texts are untested against a real answer.
2. **No complete build.** The conductor, gate, checks, tools and practice answers have not taken one book from start to finished app together, unless a line below says so.
3. **No phone.** Nothing ran on an iPhone or Android device or simulator. The phone build always answers "did not run".
4. **No Postgres server.** The database store opens PGlite only.
5. **Production bundle.** Not proven that the demo panel and test switches are absent from it.

## Known gaps

- **Fonts** a look asks for are named but not bundled; the phone's own letters are shown.
- **Example data:** the "full" set is thinner than the design wanted; recipes in the book are prose.
- **Partial books** are accepted with a warning. Design 2.4 says they block. The owner has to choose.
- **Intake checks** B19, B20, B21, M6 and M8 answer "did not run"; B17, B22 and M7 were missing at the first report.
- **Phone abilities** calendar, biometrics and keep-awake have no library and answer "not available".
- **Base components** use React Native's own Modal for sheets; TrueSheet, sonner and HeroUI Native are not used.
- **Sheet size:** a Morning Bread screen starts at about 85,000 tokens; the design guessed 50,000 to 65,000.
- **`hono`** is 5.0.6 in `harness/` and 5.0.5 in `harness/template/`: pnpm's 24-hour release-age rule refused 5.0.6 in the template. Bring `harness/` to 5.0.5 or wait a day.
- **`harness/tests/unit/base`** is left out of the harness type check, because it pulls in the phone app's types.

## State of the joining parts at the stop

Written from the builders' last messages; see the end of this file.

## What to do next, in this order

1. `cd harness && pnpm install`, then the unit tests on a quiet machine, and fix what is red.
2. Open one generated app in the browser and go through its screens.
3. One complete build of Box by Box in practice mode (`LLM_MODE` not set).
4. Only then one small live run with a key and `LLM_MODE=live`.
