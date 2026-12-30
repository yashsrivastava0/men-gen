# Gym Classes: a build book, written by hand (STAND-IN)

**What it is.** A member's app for a gym timetable. Members sign in with an email code, see the week's classes,
filter them by kind and day, open one, book it or join its waiting list, see "My bookings", cancel a booking after a
confirmation, see a profile with the monthly class allowance (a rule with a formula and an example), and change two
reminder switches in Settings. Eight screens, three kinds of data (class, booking, member), ten server calls, seven
rules, two journeys. No coach role, no payment, no language choice.

**This was written by hand as a STAND-IN.** The Spec agent did not write it. It is a test book for the harness,
so the texts, the look and the demo rows are invented for trying only.

**Files.**
- `make_book.py`: the compact definitions. Running it expands them into the full book.
- `book/records.json`: the book the harness reads (schema `spec.book.v1`).
- `book/START.md`: the short start page the harness needs beside the records.

**Regenerate.** From this folder:

    python3 make_book.py

It writes only `book/records.json` and `book/START.md`.

**Check.** From `harness/` (with Node 24 on the path):

    node src/cli/main.ts check ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --country DE --currency EUR --allow-unverified-hash

The last run said "Ready". The notes left are: the book is a stand-in (B2), it has no `run.json` so its hash is not
compared (B3, allowed by the flag), and the machine lacks the sandbox (M7).
