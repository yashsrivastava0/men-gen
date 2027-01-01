/** Types are checked on a thread of their own, so that the rest goes on meanwhile; the answer is the same. */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { TypeThreads } from '../../../src/checks/steps/types-threads.ts';
import { TypeChecks } from '../../../src/checks/steps/types.ts';

it('answers as the checker itself does, and the caller keeps running while it works', async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'types-thread-')));
  const template = join(dir, 'template');
  const app = join(dir, 'app');
  mkdirSync(template);
  mkdirSync(app);
  writeFileSync(join(template, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, types: [], lib: ['es2024'] }, include: ['**/*.ts'] }));
  writeFileSync(join(app, 'a.ts'), 'export const a: number = "one";\n');
  let ticks = 0;
  const clock = setInterval(() => { ticks += 1; }, 5);
  const answer = await new TypeThreads(template).run(app, null);
  clearInterval(clock);
  expect(answer).toEqual(new TypeChecks(template).run(app, null));
  expect('problems' in answer && answer.problems.map((p) => p.check)).toEqual(['TS2322']);
  expect(ticks).toBeGreaterThan(0); // on the caller's own thread, no tick could have run
  rmSync(dir, { recursive: true, force: true });
}, 60_000);
