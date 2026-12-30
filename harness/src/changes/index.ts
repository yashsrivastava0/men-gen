/**
 * Shared changes: what workers ask for while screens are built (requests/, design 4.11) and what the user
 * wishes after the first preview (wishes/, design 8.5).
 *
 * TASKS THIS PART CREATES. `tick()` returns them as Partial<TaskRecord>; the conductor fills the rest.
 *
 * | From     | kind          | role         | lease                                         | brief                                             |
 * | -------- | ------------- | ------------ | --------------------------------------------- | ------------------------------------------------- |
 * | requests | shared-fix    | shared-fixer | the area(s), less folders other tasks hold    | requests[], wanted[], areas[], order[], minutes, answer_format |
 * | requests | tests         | test-writer  | tests/<SCR-ID>/                               | requests[], dispute{}, strong: true, not_by       |
 * | requests | fix           | fixer        | frozen file + affected screens                | freeze{file,why}, strong: true, stop_first[]      |
 * | requests | shared-fix    | shared-fixer | []  (by_code)                                 | by_code: true, requests[]                         |
 * | wishes   | tests         | test-writer  | tests/<SCR-ID>/                               | change_copy, wish, understanding, before_commit   |
 * | wishes   | change        | editor       | shared + kit + its screens                    | change_copy, wish, understanding, operations, impact, element |
 * | wishes   | screen        | screen       | frontend/screens/<SCR-ID>/                    | change_copy, wish, understanding, why             |
 * | wishes   | change        | editor       | exactly the changed files (by_code)           | by_code: true, publish: true, alone: true         |
 *
 * RULES AT THE SEAM
 * 1. `lease`, `model_ops`, `depends_on` and `copy` that are set here are final.
 * 2. `brief.by_code`: no worker. This part saves the task as `publishing` and calls `gate.submit` itself, again after a
 *    restart. The conductor never starts it, and must keep calling `gate.tick()`.
 * 3. `model_ops` that are already set are applied in the task's copy when it is made (signature of a new call).
 * 4. `brief.strong`: use the strong job (`fixer-try3`).
 * 5. `task.change` set: the copy is made and synced from `brief.change_copy`, not from live, for the editor too. `done` goes to `changes.judge(task)`, never to `gate.submit`; `routeDone` does this.
 *    `ChangeRecord.task` is the task that holds the change copy from the start and goes through the gate at the end
 *    (`waiting` until then). Its copy is where every other task of the change comes from.
 * 6. `tick()` never waits for the gate. While a wish is being read it waits for one model answer.
 * 7. Before `changes.cancel(id)` the conductor stops the running workers of that change.
 */
export { createRequests } from './requests/service.ts';
export type { RequestServiceMore } from './requests/service.ts';
export { guardSharedChange, exportsOf } from './requests/guard.ts';
export { createChanges } from './wishes/service.ts';
export type { ChangeServiceMore } from './wishes/service.ts';
export { routeDone } from './wishes/judge.ts';
export type { ChangesDeps } from './deps.ts';
