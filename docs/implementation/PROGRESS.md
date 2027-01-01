# What is open

Only work that is still to do. When an item is done, delete its line: the commit says what was done. Write one or two lines per item and put the detail into the page it names. No diary, no dates, no done boxes. A step that only needs a real model, a Mac or a phone goes into [NEEDS-A-REAL-MODEL.md](NEEDS-A-REAL-MODEL.md).

Everything that stood here before (342 done boxes, and open ones of work that is finished, replaced or removed) is in [archive/PROGRESS-to-2027-01.md](archive/PROGRESS-to-2027-01.md).

## Agent 5, the harness (the active work)

The full list, in order and with commands: [PHASE-5-REPORT.md](../harness-study/implementation/PHASE-5-REPORT.md), "What is left, in order". Start page: [START-HERE.md](../harness-study/implementation/START-HERE.md).

- [ ] The whole practice walk on the code of today: gym classes, then Box by Box
- [ ] No app has been built by a real model: gym classes with Claude, then five wishes, a restore, the backend, a restart
- [ ] The golden plant shop: 10 of 10 in practice, then live
- [ ] The app on a real phone
- [ ] Owner: the shipped total of USD 5 per vendor is lower than what the gym app is estimated to cost

## Agents 1 to 4

What was agreed with the owner, item by item: [AGENTS-CHECKLIST.md](AGENTS-CHECKLIST.md).

- [ ] **One complete live book** through Spec's last check, Verify and the harness's `check`. No real book has passed `check` yet: the money ran out before Spec's last check
- [ ] Then compare two models on it (runs B and C)
- [ ] Spec: a button that does two writes, and no source for a device token or a lock time, still block a book (D-504)
- [ ] Research: a second live book, to compare quality. The first goes against Compass's package in places; the fix (D-473) is not seen live
- [ ] Verify: finds 3 of 6 planted faults, and has new notes on a book it already fixed ([results](../packages/verify-agent.md))
- [ ] Compass: the speed-up of D-477 (about 12 minutes expected, 20 measured) is not seen live; no talk with 40 or more screens, and none in Hindi, has run live
- [ ] Compass: the talk without the package is old code, [cut 3 of the plan](PLAN-compass-old-code-removal.md); the older Brief sections are still read by Research and Spec (checklist A17)
- [ ] Meta as a model vendor has never been called
- [ ] The register of the 2026-12-22 audit ([findings.md](../status/context-audit-2026-12-22/findings.md)) is older than today's packages and books: check a finding in the code before you work on it

## Website

- [ ] Going online: sign-in, a domain, and a server in place of the dev server's proxy
- [ ] The build step is a labelled example; it is not connected to the harness
- [ ] Not tried: two windows at once, stop and resume of a plan, a very large idea
- [ ] Keyboard and screen reader: no "Skip to the content" link, focus after a page change, small targets on phones. A real screen reader and a real iPhone were never used
- [ ] Weight: 227 KB of scripts on the homepage (goal 200), 398 to 543 KB in a project (goal 350)
- [ ] "You decide" cuts its text before all answers are named (`components/questions/rows.tsx`)

## Repository

- [ ] `scripts/dev_db.py up` starts a Docker container when Docker answers, against the rule never to touch Docker
- [ ] `tests/edge` holds expected failures for Spec points that were put off on purpose (D-199)
- [ ] `credits.py` of Research has no lock between processes on Windows (D-203)
