/** The fault report holds the log lines, a picture, the last change and the earlier tries (requirement 15, design 7.17). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { report } from '../../../src/checks/faults.ts';
import { put, world, type World } from './world.ts';

let w: World;
afterEach(() => w.clean());

const read = (id: string): Promise<string> => readFile(join(w.paths.logs, 'faults', `${id}.md`), 'utf8');

test('a failed try is reported with log lines, a picture, the change and the tries before', { timeout: 60_000 }, async () => {
  w = await world();
  w.deps.checks.report = (fault, o) => report(fault, o, 5, 0);
  const looked: string[] = [];
  w.deps.trials.look = async (o) => {
    looked.push(`${o.screen} ${o.appDir === o.task.copy}`);
    return { ok: true, picture: { mime: 'image/png', base64: Buffer.from('a picture').toString('base64') }, text: '', shot: null, problems: [] };
  };
  await put(w.paths.logs, 'app.jsonl', `${JSON.stringify({ screen: 'SCR-3', result: 'error', message: 'cannot read the tools' })}\n${JSON.stringify({ screen: 'SCR-4', message: 'another screen' })}\n`);
  const task = await w.screenTask('SCR-3', 'TESTBAD');
  await w.gate.submit(task.id);
  const [fault] = w.mem.faults;
  const first = await read(fault!.id);
  for (const line of ['no browser', 'cannot read the tools', `picture: shots/SCR-3/${fault!.id}.png`, 'last change: write frontend/screens/SCR-3/Screen.tsx', 'no earlier try']) expect(first).toContain(line);
  expect(first).not.toContain('another screen');
  expect(await readFile(join(w.paths.shots, 'SCR-3', `${fault!.id}.png`), 'utf8')).toBe('a picture');
  expect(looked).toEqual(['SCR-3 true']);

  Object.assign(task, { status: 'publishing' });
  await w.gate.submit(task.id);
  const second = await read(fault!.id);
  expect(second).toContain('try 1: changed write frontend/screens/SCR-3/Screen.tsx');
  expect(second).toContain('tries used 2 of 3');
});

test('a fault nobody is charged for has its report too', { timeout: 60_000 }, async () => {
  w = await world();
  w.deps.checks.report = (fault, o) => report(fault, o, 5, 0);
  await put(w.paths.live, 'frontend/screens/SCR-5/Screen.tsx', 'NOBUILD');
  const { git } = await import('./world.ts');
  await git(w.paths.live, 'commit', '-qam', 'broken');
  void w.gate.submit((await w.screenTask('SCR-1', 'good')).id);
  await expect.poll(() => w.mem.faults.length, { timeout: 8000 }).toBe(1);
  await expect.poll(() => read(w.mem.faults[0]!.id).catch(() => ''), { timeout: 8000 }).toContain('does not build');
});
