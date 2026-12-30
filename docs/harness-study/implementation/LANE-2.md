# Lane 2: the second night session on the harness

Started 2026-12-30 (UTC), Linux cloud machine, no key, no real model. Branch `claude/trusting-mccarthy-dcebw5`, from `main` at `419ab4b`.

The other session has phases 3, 4 and 5 (screens open, one whole build, changes) and the second sample app. This one has what is not written yet: the D table and the list above it on [START-HERE](START-HERE.md), the missing worker skills, and what a comparison of the [requirements](../requirements/OWNER-REQUIREMENTS.md) with the code finds. This page replaces edits to STATUS, MORNING, PROGRESS and DECISIONS for this session.

## Green at the start

`pnpm check`: types clean, 0 layer problems, 772 unit tests passed, 33 skipped.

## Written and proven

"Proven" means: a test that fails on the code before and passes after, on this machine, with no real model and no phone.

| Item | What | Proof | Commit |
| --- | --- | --- | --- |

## Written, not proven

Nothing yet.

## What the requirements comparison found (step 1)

One agent read the requirements against the code (nothing run). Beyond what START-HERE section D already lists:

| # | Requirement | Missing | Size |
| --- | --- | --- | --- |
| R1 | 7 real pictures | Stored pictures cannot be shown by a generated screen: data holds bare picture IDs, and nothing turns them into an address | S |
| R2 | 8 navigation per app | The book's `PlaceBar` replaces the shell's tab bar, but the stub and the practice kit draw no tabs; `TabBar`/`BottomBar` are not picked by the shell | S |
| R3 | 13 keeps a user's photo | A picked photo never reaches the server: its `blob:`/`file:` address is sent as text | S/M |
| R4 | 7, 20 effects, maps, charts | No effect parts (screens may not use blur, glass, gradients or Skia themselves, and there is no kit part to use); no map or chart parts | M |
| R5 | 4, 12 repair the join | A failed join proof only asks "Try again / Stop"; no fix task | M |
| R6 | 10 phone preview | The phone app gets no server address | M |
| R7 | 15 build log | No screen ID, files changed or try number; tool calls not logged | S/M |
| R8 | 15 fault report | No log lines, screenshot or earlier tries; whole-app faults get no report | S |
| R9 | 17 web search when needed | No search or fetch tool | M |
| R10 | 11 big feature gets its own spec | The wish is held and nothing can take the new book piece into the app | L |
| R11 | 18 skills | No `joining` skill | S |
| R12 | 7 real phone conditions | Screen tests cover small phone and large text, not dark mode or a refused permission | S |
| R13 | 10 phone screenshots beside the browser | Nothing captures or shows them | M |
| R14 | 5 Verify's report in `/spec` | Only `book/` is copied | S |
| R15 | 19.7 sounds | Sound files are accepted, nothing can play them | S |

## Still missing

Filled in at the end.

## Decisions taken in this session

Nothing yet.
