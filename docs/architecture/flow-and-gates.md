# The two approvals, and how work goes from agent to agent

No program runs the whole flow. Each agent is an app of its own, and the website carries the results from one to the next. Two approvals of a person stand in between. Each is bound to a hash, so nobody can approve one thing and get another.

## First yes: the Brief (Compass)

- Compass keeps every version of the Brief. A version never changes; an edit makes a new one.
- `POST /v1/compass/sessions/{id}/gate` carries the version and hash the person saw. If the Brief changed since, the answer is a refusal with the new version. Open blockers also refuse it.
- After the yes the session is `APPROVED` and the version is its baseline. An edit after that opens the review again.
- `GET .../export` gives the Brief with `approved_baseline` (version and hash). That file is all the next agents get.

The states are one table in `agents/compass/src/mde_compass/engine/state.py`.

## From Compass to Research and Spec

The browser never carries the Brief. It names session, version and hash; the website's proxy fetches the export from Compass, refuses it when these are not the approved ones (`409 not_approved`) and starts the run ([website-connection](../api/website-connection.md)). Spec gets the same export and the research result for it.

On their own pages Research and Spec list the exports they find on disk and say when one has no approval.

## Second yes: the plan (Spec)

- A run with a build book stops at `awaiting_g2`. The person sees the plan in plain words, three looks and the most important layouts.
- A change runs the book again. Only what the change touches is written anew, and the older book waits beside it until the new one is whole.
- `POST /api/runs/{id}/g2` carries `content_hash`. If it is not the hash of the book on the page, the answer is a refusal (`service_book.approve`).
- The yes prints the final book with the chosen look and records `approved_hash` (what the person saw) and `package_hash` (the files as printed) in `run.json`. **An approved book never changes.** A later change is a new run that starts from it (`from_run`).
- A yes given by the test bench is recorded as a test approval, never as a person's.
- A run without a book (a Brief without a package) has one more stop before this one, for the structure (G1.5).

## Hand-off: the harness takes only the approved book

`harness build <book folder>` counts the hash of the files and compares it with `package_hash` in `run.json`. Not equal, or no `run.json`: check B3 stops the build (`harness/src/intake/checks/source.ts`). Only for trying out a stand-in book can it be waved through (`--allow-unverified-hash`).

## Stopping and going on

- A Spec run keeps each finished answer. A stopped or failed run goes on from there, and the same input gives the same bytes.
- A Research run that a restart cut off is marked `interrupted`; start it again. The steps of a research book that were finished are kept (`steps/` in the run folder).
- Money that runs out stops a run as `partial` with the reason. It never turns into an approval.
