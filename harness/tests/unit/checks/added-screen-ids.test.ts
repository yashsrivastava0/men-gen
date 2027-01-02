/** A screen a wish adds is called SCR-H01, its call OP-H01 (app-model/ops/draft.ts). Every reader of IDs must know that form. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { lintTests } from '../../../src/checks/tests-lint.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { screensNamed } from '../../../src/core/index.ts';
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
