# Session A: the whole flow (Phase 2). Runs in the cloud.

Read [COMMON.md](COMMON.md) first. Your report is `REPORT-A.md`. **No live model call.** Run `bash scripts/cloud-setup.sh` before anything.

## Aim

With the practice model, one app goes the whole way: book, every screen built, preview, five change requests, restore, "Build backend", database, finished. Today it is seen working only up to the first preview, with 2 of 20 screens real and 18 placeholders. Done when an integration test walks that whole way and passes.

## Your area

`harness/src/` `compose/`, `conductor/`, `gate/`, `changes/`, `backend/`, `workspace/`, `state/`, `trial/`, `web/`, `studio/`, `cli/`, `intake/`, `checks/` (**not** `checks/house/`), `generators/data/`, `models/practice/`; `harness/studio/`; `harness/template/runtime/` and `template/backend/`; `harness/tests/integration/`.

## Work, in this order

Found by reading the code on 2027-01-01, nothing was run; check each before you fix it.

1. **The practice screen writer gives up on any screen with modes** (`compose/practice/screen.ts` answers `cannot`): 18 of 20 Box by Box screens, all three examples. Until it writes them, nothing after the screens is really tested. Proof: a practice build with 20 `done` tiles and no placeholder.
2. **The gym book stops at phase 2b**: `sign_in` has no read call, so `compose/practice/test-areas.ts` writes `test.skip`, which the test lint forbids. Proof: the gym book reaches the first preview.
3. **Change requests and repairs probably cannot land.** The practice writers write without reading, so `write` refuses with `stale_file`; a wish's test writer rewrites the tests that exist and `done` then says nothing was written; `changes/wishes/judge.ts` refuses tests that already pass. Decide which of this is only the practice model's fault and which a real model would hit too; fix both. Proof: a word change ends as a new version, then `restore` works.
4. **"Build backend" cannot finish with a placeholder.** Phase 5 skips journeys over a placeholder (`conductor/effects/verify.ts`), but the switch wants every journey to pass (`compose/backend-join.ts`, `backend/join.ts`). Proof: a join with one placeholder reaches `preview2`, then `finished`.
5. **A held change is a dead end**: "Try again / Drop it" is offered, nothing calls `changes.retry`, nothing drops a change, neither page draws the choice. Proof: both work from the page.
6. **The command line cannot answer**: add `approve`, `answer` and `backend`, so a test can be driven without the page. Phase `6` is never entered; remove the dead branch or enter it.
7. **The proof for all of it:** extend `tests/integration/practice-build.test.ts` through five different change requests (words, look, a field, a new screen with `add`, a removal), `restore`, "Build backend" and `finished`. Then run it on the gym book too.
8. **If time:** the open rows of the table in [START-HERE.md](../START-HERE.md): D2 (errors in the running preview are never repaired in the previews), D5 (a test writer may skip a money or permission line and pass), D14, D15. Some rows there are already fixed; check first.

## Save yourself hours

A practice build of Box by Box on the Mac reached the example screens in 12 minutes on 2027-01-01, with no failed step (then it was stopped).

A practice build is slow: on 4 Linux cores the shared parts took 17 minutes and each later phase about 20. Keep build folders, use `resume`, and make your change and backend tests start from a **saved copy of a finished build** instead of building again.
