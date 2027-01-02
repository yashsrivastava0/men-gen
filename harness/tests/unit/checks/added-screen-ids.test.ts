/** A screen a wish adds is called SCR-H01, its call OP-H01 (app-model/ops/draft.ts). Every reader of IDs must know that form. */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { lintTests } from '../../../src/checks/tests-lint.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { fullId } from '../../../src/checks/deps.ts';
import { HARNESS_ROOT, screensNamed } from '../../../src/core/index.ts';
import { named } from '../../../src/trial/report.ts';
import { referenceModel } from './model.ts';

const dir = mkdtempSync(join(tmpdir(), 'added-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('the tests of a screen a wish added are read by their lines', async () => {
  const model = JSON.parse(JSON.stringify(referenceModel()).replaceAll('SCR-003', 'SCR-H01')) as AppModel;
  mkdirSync(join(dir, 'tests/SCR-H01'), { recursive: true });
  writeFileSync(join(dir, 'tests/SCR-H01/screen.spec.ts'), "import { test } from '../../runtime/testing';\ntest('SCR-H01.borrow sends borrowTool once', async () => {});\n");
  const said = (await lintTests(dir, model, 'SCR-H01', null)).map((p) => p.message);
  expect(said.filter((m) => m.includes('names no line of the book') || m.includes('No test names SCR-H01.borrow'))).toEqual([]);
});

it('a result and a sentence are put to the added screen', () => {
  expect(named('SCR-H01.save sends it once', 'SCR-H01.save sends it once', '', null)).toMatchObject({ id: 'SCR-H01.save', screen: 'SCR-H01', book_lines: ['SCR-H01.save'] });
  expect(named('OP-H01 is refused', 'OP-H01 is refused', '', null).book_lines).toEqual(['OP-H01']);
  expect(screensNamed({ 'SCR-H01': { title: 'Reviews' } } as never, 'after SCR-H01 is closed')).toHaveLength(1);
});

it('a key that carries its screen keeps it', () => {
  expect(fullId('SCR-001', 'SCR-H01.list')).toBe('SCR-H01.list');
});

/** Two such patterns stood in the app's own runtime: no test could find the added screen in front, and nobody saw why. */
it('no pattern for the ID of a screen or a journey knows digits only', () => {
  const bad: string[] = [];
  for (const top of ['src', 'template/runtime', 'template/frontend', 'studio/src']) {
    for (const file of readdirSync(join(HARNESS_ROOT, top), { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|tsx|js|mjs)$/.test(f) && !f.includes('node_modules'))) {
      readFileSync(join(HARNESS_ROOT, top, file), 'utf8').split('\n').forEach((line, i) => {
        if (/(?:SCR|FLW|\(\?:SCR\|FLW\)|\[A-Z\](?:\+|\{\d,\d\}))-(?:\\d|\[0-9\])/.test(line)) bad.push(`${top}/${file}:${i + 1}`);
      });
    }
  }
  expect(bad).toEqual([]);
});
