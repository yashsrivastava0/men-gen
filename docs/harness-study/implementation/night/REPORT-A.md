# Report A: the whole flow

Session A of the night of 2027-01-01 (cloud, Linux, no live call). Brief: [A-whole-flow.md](A-whole-flow.md), rules: [COMMON.md](COMMON.md).

## Verdict

VERDICT-PENDING

## Results

Start state (merge of `claude/agent-5-progress-3a2db3`, `6be26489` included): `pnpm check` green, 1106 unit tests passed, 33 skipped.

| Brief item | State | Proof |
| --- | --- | --- |
| 1. Practice screens with modes | written | quick test: gym 5 of 5 checks; Box by Box all screens written, last failure fixed |
| 2. Gym book stops at phase 2b | gone | the gym build passes 2b and reaches phase 3 |
| 3. Changes and repairs can land | fixed | unit tests on the Box and gym models; not yet seen in a whole build |
| 4. "Build backend" with a placeholder | fixed | unit tests and `backend-join` (7 passed); no real placeholder in a whole build |
| 5. Held change: try again / drop | both act | unit tests |
| 6. Command line `approve`, `answer`, `backend` | added; phase 6 entered | unit tests; not typed against a running build |
| 7. One test walks the whole way | written | `tests/integration/practice-build.test.ts`; not yet finished a run |
| 8. Open D rows D2, D5, D14, D15 | already done before this session | commits `9b2a4189`, `77aae238` |

## Decisions

- **A1.** A practice screen with modes is written with all its parts; what each mode shows is left as an assumption. It is no longer refused.
- **A2.** Where the book has no sentence for a lost answer or for no internet, the practice screen says the book's "Says:" text, else a plain sentence.
- **A3.** Who is signed in is found by role too (`me.member_id` in the gym book), in one place: `src/core/person.ts`.
- **A4.** A call output typed as a whole thing (`GymClass`) is read as that thing's fields. Without this, lists had no row IDs and no tests.
- **A5.** On a screen that lists whole rows, a button that hands something to the next screen is also looked for by its row ID (`…:?`). The book may name no field for it.
- **A6.** The starting state named after a button brings the route values and phone values the button sends, with demo values.
- **A7.** "Try again" and "Drop it" on a held change act (`ChangeService.retry`).
- **A8.** "Build backend" with a placeholder: a journey over it is not run, recorded `did-not-run`, and listed in the report. It does not block the switch to the database.
- **A9.** Phase 6 is entered after "I want changes", or nothing on the page could start the backend.
- **A10.** The command line has `approve`, `answer` and `backend`.
- **A11.** A yes to the second preview is refused before it was shown.
- **A12.** Removing a button also removes the sentences that only it shows, or the app model refuses the removal.
- **A13.** The practice starting state of a button also fills what the sheet says the phone holds, and a demo value where no demo row has one. The same state is used by the screen's own tests and the journeys.
- **A14.** A screen's main test presses the first writing button a plain test can fill; a date or a choice of rows is not typed.
- **A15.** The demo rows of an app with one person are tried a second time with another name, so a profile screen has something that changes.

## Open D rows of START-HERE

D2, D5, D14 and D15 (item 8 of the brief) were already done before this session, by commits `9b2a4189` and `77aae238`. The table in START-HERE still says "open". I did not edit it.

## Outside my area

- `src/core/person.ts` (new) and its export in `src/core/index.ts` (A3).
- `src/contracts/ports.ts`: `ChangeService.retry` (A7).

## Spend

USD 0. No live call; `LLM_MODE` was never set.

## How to see it

All commands run in `harness/`, with Node 24 (`export PATH=/opt/node24/bin:$PATH` on a cloud machine). Practice mode is the default: no key, no cost.

A build of the small gym book, from the command line:

```bash
node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --name night-a-gym --country DE --currency EUR --allow-unverified-hash --answers yes
```

Then, on the same build (`night-a-gym` is in `harness/builds/`):

```bash
node src/cli/main.ts status night-a-gym
```

```bash
node src/cli/main.ts wish night-a-gym 'change "Classes this week" to "Classes for this week"'
```

```bash
node src/cli/main.ts backend night-a-gym
```

```bash
node src/cli/main.ts approve night-a-gym preview2
```

The tests behind this report:

```bash
node_modules/.bin/vitest run --project integration tests/integration/practice-app.test.ts
```

```bash
PRACTICE_BOOK=gym node_modules/.bin/vitest run --project integration tests/integration/practice-build.test.ts
```

`practice-app` is the short one (the app and every screen's tests, no build). `PRACTICE_BOOK=box` is Box by Box, the large book.
