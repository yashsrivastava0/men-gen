import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { fixture } from './fixture.ts';

const SPEC = (id: string, works: boolean): string => `const { test, expect } = require('${join(HARNESS_ROOT, 'node_modules/playwright/test')}');\ntest('${id}.t1 opens', () => { expect(${works}).toBe(true); });\n`;

test('a worker on shared parts is tested by the finished screens, and by none while there is none', { timeout: 50_000 }, async () => {
  const f = await fixture();
  const kit = { ...f.task, kind: 'kit', screen: null, screens: [] } as unknown as TaskRecord;
  const screens = Object.keys(f.model.screens);
  for (const id of screens) await f.put(join(f.app, `frontend/screens/${id}/Screen.tsx`), 'export const isStub = true;');
  for (const id of screens) await f.put(join(f.tests, `${id}/${id}.spec.ts`), SPEC(id, id === 'SCR-002'));
  const ask = { task: kit, testsDir: f.tests, model: f.model, tests: 'all' as const };
  try {
    const none = await f.trials.try(ask);
    expect([none.verdict, none.run]).toEqual(['pass', null]);
    expect(none.text).toContain('no screen is finished yet, so there are no tests to run');

    await f.put(join(f.app, 'frontend/screens/SCR-002/Screen.tsx'), 'export default function Screen() { return null; }');
    const one = await f.trials.try(ask);
    expect(one.run?.results.map((r) => r.screen), one.text).toEqual(['SCR-002']);
    expect(one.verdict).toBe('pass');
  } finally {
    await f.trials.closeAll();
  }
});

test('the worker of a screen nobody wrote a test for is not told to write one', { timeout: 50_000 }, async () => {
  const f = await fixture();
  const own = { ...f.task, kind: 'screen', role: 'screen', screen: 'SCR-002', screens: ['SCR-002'] } as unknown as TaskRecord;
  await f.put(join(f.app, 'frontend/screens/SCR-002/Screen.tsx'), 'export default function Screen() { return null; }');
  try {
    const answer = await f.trials.try({ task: own, testsDir: join(f.tests, 'nowhere'), model: f.model, tests: 'all' });
    expect([answer.verdict, answer.run]).toEqual(['pass', null]);
    expect(answer.text).toContain('no test of this screen was written, and none is yours to write');
  } finally {
    await f.trials.closeAll();
  }
});
