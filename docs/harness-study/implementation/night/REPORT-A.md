# Report A: the whole flow

Session A of the night of 2027-01-01 (cloud, Linux, no live call). Brief: [A-whole-flow.md](A-whole-flow.md), rules: [COMMON.md](COMMON.md).

## Verdict

VERDICT-PENDING

## Results

Start state (merge of `claude/agent-5-progress-3a2db3`, `6be26489` included): `pnpm check` green, 1106 unit tests passed, 33 skipped.

| Brief item | State | Proof |
| --- | --- | --- |
| 1. Practice screens with modes | written | a Box by Box practice build: 20 of 20 screens done, no placeholder (the run was killed halfway and resumed with `resume`) |
| 2. Gym book stops at phase 2b | gone | the gym build reaches the first preview with every screen done |
| 3. Changes and repairs can land | work | the gym walk: words, corners, a new field, a removed button, a new screen, then back to the first preview |
| 4. "Build backend" with a placeholder | fixed | unit tests and `backend-join` (7 passed). Not seen in a whole build: no walk had a placeholder |
| 5. Held change: try again / drop | both act | unit tests |
| 6. Command line `approve`, `answer`, `backend` | added; phase 6 entered | unit tests. `status` and `resume` typed on a stopped build; the three new commands were not |
| 7. One test walks the whole way | passes on the gym book | `practice-build` 16 of 16, 84 minutes from the first preview's copy to "finished, on a database". Box by Box: not walked through the changes |
| 8. Open D rows D2, D5, D14, D15 | already done before this session | commits `9b2a4189`, `77aae238` |

## Decisions

- **A1.** A practice screen with modes is written with all its parts. It cannot tell the mode from the data, so it shows one mode only when the address names it (`stand_in_mode`, read by `useStandInMode` in `template/runtime/app/moving/stand-in.ts`, not on the API sheet). Each mode has its own starting state, so every mode test runs. An empty part of a mode shows "—", or it would not be drawn.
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
- **A16.** Test runs against one app server take turns (`src/trial/run-tests.ts`). The gate judged many screens at once on one server, and each test loads its own data into it.
- **A17.** While the shared parts of a change are made, type errors in the screens that are rewritten afterwards do not block them (`src/checks/index.ts`). The whole app is checked again when the change is published.
- **A18.** **Your call if you disagree.** After "go back" with the data kept, the move to the database takes the tables and fields this version has. Newer values stay in the saved file and are counted in the report; they are not in the database.
- **A19.** The whole-way test no longer demands that something "did not run". At the gym book's first preview everything runs. It asks for the stand-ins' assumptions and every unsteady test instead.
- **A20.** `--answers yes` leaves a change on hold for a person. Its first option is "Try again", which costs money with a real model.
- **A21.** Rows of a table that this version of the app does not have stay in the saved file, through later upgrades too.
- **A22.** Whether a public write signs the person in is no longer decided by "the first thing with an email address".
- **A23.** The Box by Box walk got its own `add` step (`tests/integration/box-addition.ts`), made from the book's records: a "How boxes work" screen opened from Me.

## Bugs a real build would have hit too

These are in the harness, not in the practice stand-ins.

| Bug | What it did |
| --- | --- |
| Tests of many screens ran at once on one app server | a change that reaches many screens (the look) failed at random and was held |
| The shared step of a change was type-checked against old screens | removing a button could never pass |
| The move to the database refused newer data | "Build backend" could never finish after "go back" across a new field |
| A call addressed by a key (an invitation link) added a second row | a duplicate the database refuses |
| A preview card asked twice was shown twice | two identical cards on the page |
| The "screen asks for its data" proof was satisfied by the app frame | a practice test passed on a dead screen |
| The type checker kept the files of every work copy | the harness was killed for lack of memory while building Box by Box |
| The fields of a thing-typed answer were placed by name | a field named like another answer took its fields, and the call refused the data |
| The move to the database looked only at the file's version number | after "go back" and one write, "Build backend" failed on an unknown table |
| `--answers yes` pressed "Try again" on a held change | two paid retries, then it gave up before the preview |
| A held change's screens counted as built | their journeys would run against a placeholder and block "Build backend" |
| An app with no person thing took an order for the person | a public order form signed the phone in |

The last five (four from this session's own changes or beside them) were found by a second reader of the diff, and each has a test that fails without its fix.

## Open D rows of START-HERE

D2, D5, D14 and D15 (item 8 of the brief) were already done before this session, by commits `9b2a4189` and `77aae238`. The table in START-HERE still says "open". I did not edit it.

## Outside my area

- `src/core/person.ts` (new) and its export in `src/core/index.ts` (A3).
- `src/contracts/ports.ts`: `ChangeService.retry` (A7).
- `tests/unit/` got tests for what changed, and `tests/integration/box-addition.ts` (A23).

## Spend

USD 0. No live call; `LLM_MODE` was never set.

The “Money” line of `status` in a practice build (for example USD 1.48) is the practice model's invented cost, not money spent.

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

`practice-app` is the short one (the app and every screen's tests, no build), about 10 minutes for the gym book and 50 for Box by Box. `PRACTICE_BOOK=box` is Box by Box, the large book. `practice-build` takes about two hours: `PRACTICE_SAVE=<folder>` keeps a copy at the first preview and `PRACTICE_FROM=<folder>` starts from it.

## Not done, or weak

- Practice screens are stand-ins. Some show the wrong text (a child's next task shows the draft's title), and a mode is shown because a test names it, not because the data says so.
- The third stand-in book (Morning Bread, not in the brief) does not build: three screens are refused and some call tests fail. Not looked into.
- The command line's `approve`, `answer` and `backend` were tested as code, not typed against a running build.
- An answer typed as a whole thing now asks for every required field of it (a member's email too). Before, it took anything. A book that means only part of the thing has to spell the fields.
- On a loaded machine a test that guards saved data can come out unsteady and hold a change. "Try again" is there for that.
