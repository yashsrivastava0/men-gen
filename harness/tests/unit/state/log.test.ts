import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { FakeClock } from '../../../src/core/index.ts';
import { createLog } from '../../../src/state/log.ts';

it('a full log starts a new file, keeps five old ones, and the numbers go on (design 8.7)', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mobigen-log-'));
  const path = join(dir, 'build.jsonl');
  const problems: unknown[] = [];
  const make = () => createLog(path, new FakeClock(), () => null, (e) => problems.push(e), 200, 5);
  const log = make();
  for (let i = 0; i < 20; i += 1) log.write({ kind: 'tool', result: 'ok', text: 'x'.repeat(150) }); // one line fills a file
  await log.idle();
  expect((await readdir(dir)).sort()).toEqual(['build.1.jsonl', 'build.2.jsonl', 'build.3.jsonl', 'build.4.jsonl', 'build.5.jsonl', 'build.jsonl']);
  const again = make();
  await again.load();
  again.write({ kind: 'tool', result: 'ok' });
  await again.idle();
  expect(JSON.parse((await readFile(path, 'utf8')).trim()).seq).toBe(21);
  expect(problems).toEqual([]);
  await rm(dir, { recursive: true, force: true });
}, 60_000);
