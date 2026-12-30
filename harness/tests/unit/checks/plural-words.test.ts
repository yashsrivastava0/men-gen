/**
 * `say('x.count', { count })` where the words are `x.count.one` and `x.count.other` (design 3.2): the generator makes the
 * plain key a key, so the checks must know it the same way: the house rule, the test lint and the screen's fingerprint.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { lintTests } from '../../../src/checks/tests-lint.ts';
import { fingerprint } from '../../../src/checks/fingerprint.ts';
import { runHouseRules } from '../../../src/checks/house/index.ts';
import { openSource } from '../../../src/checks/source.ts';
import type { Resolver } from '../../../src/checks/resolve.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { referenceModel } from './model.ts';

const SCREEN = 'frontend/screens/SCR-003/Screen.tsx';
function withForms(one: string): AppModel {
  const model = structuredClone(referenceModel());
  const words = model.words[model.app.languages[0]!]!;
  words['basket.count.one'] = { text: one, at: '', placeholders: ['count'], by: 'book' };
  words['basket.count.other'] = { text: '{count} things in {place}', at: '', placeholders: ['count', 'place'], by: 'book' };
  return model;
}
const model = withForms('{count} thing');
const dir = mkdtempSync(join(tmpdir(), 'plural-'));
const put = (path: string, text: string) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); };
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const house = (code: string) => runHouseRules(openSource(SCREEN, `import { say } from '@runtime';\n${code}`), { model, screen: model.screens['SCR-003']!, classes: new Set(), spoken: new Set() })
  .filter((p) => p.check === 'HR-08').map((p) => p.message);

describe('the plain key of a plural word', () => {
  it('is a word for the house rule, and needs the count and every value of its forms', () => {
    expect(house("const s = say('basket.count', { count: 2, place: 'x' });")).toEqual([]);
    expect(house("const s = say('basket.count', { count: 2 });")).toEqual([expect.stringContaining('also needs place')]);
    expect(house("const s = say('basket.count');")).toEqual([expect.stringMatching(/needs the value .*count/)]);
    expect(house("const s = say('basket.total', { count: 2 });")).toEqual([expect.stringContaining('There is no word "basket.total"')]);
  });

  it('is a word for the test lint', async () => {
    put('tests/SCR-003/screen.spec.ts', "test('SCR-003.title counts', async () => { say('basket.count'); say('basket.total'); });\n");
    const said = (await lintTests(dir, model, 'SCR-003', null)).map((p) => p.message).filter((m) => m.startsWith('There is no word'));
    expect(said).toEqual(['There is no word "basket.total".']);
  });

  it('makes a screen stale when one of its forms is written another way', async () => {
    put(SCREEN, "import { say } from '@runtime';\nexport default () => say('basket.count', { count: 1, place: 'x' });\n");
    const nothing: Resolver = { resolve: () => 'library' } as unknown as Resolver;
    const before = await fingerprint(dir, model, 'SCR-003', nothing);
    expect(await fingerprint(dir, withForms('{count} thing'), 'SCR-003', nothing)).toBe(before);
    expect(await fingerprint(dir, withForms('just {count} thing'), 'SCR-003', nothing)).not.toBe(before);
  });
});
