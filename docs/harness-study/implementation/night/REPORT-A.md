# Report A: the whole flow

Session A of the night of 2027-01-01 (cloud, Linux, no live call). Brief: [A-whole-flow.md](A-whole-flow.md), rules: [COMMON.md](COMMON.md).

## Plan

Start state (merge of `claude/agent-5-progress-3a2db3`, `6be26489` included): `pnpm check` green, 1106 unit tests passed, 33 skipped.

| Who | Items of the brief | Folders (harness/) |
| --- | --- | --- |
| lead | 1 screens with modes, 2 gym `sign_in`, then 7 the whole-way test, then 8 | `src/compose/practice/{screen*,test-areas,test-stage}.ts`, `tests/integration/` |
| worker B | 3 changes can land and restore works, 5 a held change can be retried or dropped | `src/changes/`, `src/web/`, `src/studio/`, `studio/`, the other practice writers |
| worker C | 4 Build backend with a placeholder, 6 `approve`, `answer`, `backend` on the command line | `src/cli/`, `src/backend/`, `src/compose/backend-join.ts`, `src/conductor/effects/`, `phases/after.ts` |

A full build takes about 90 minutes, so screens are first proven by a short test: the app is generated from the book, every practice answer is applied, and every screen's tests run. The full build is the final proof.
