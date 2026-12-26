/** The operations this part writes are accepted by the real app model (src/app-model), on the reference app. */
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import type { ChangeRecord, RequestItem } from '../../../src/contracts/index.ts';
import { answerByCode, callSignature } from '../../../src/changes/requests/answer-by-code.ts';
import { readByRules } from '../../../src/changes/wishes/read-wish.ts';
import { exportsOf } from '../../../src/changes/index.ts';
import { modelIds } from '../../../src/changes/requests/guard.ts';

const store = createAppModelStore();
const model = await store.load(join(import.meta.dirname, '../../fixtures/reference-app')).catch(async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const dir = join(import.meta.dirname, '../../fixtures/reference-app/model');
  const app = JSON.parse(await readFile(join(dir, 'app.json'), 'utf8'));
  app.screens = {};
  for (const f of await readdir(join(dir, 'screens'))) app.screens[f.replace('.json', '')] = JSON.parse(await readFile(join(dir, 'screens', f), 'utf8'));
  return app;
});
const ask = (kind: RequestItem['kind'], detail: Record<string, unknown>): RequestItem => ({ kind, what: 'All notes of one day', why: 'the screen needs it', detail });
const thing = Object.keys(model.things)[0]!;
const main = model.app.languages[0]!;

describe('operations on the real app model', () => {
  it.each([
    ['field by name and type', ask('field', { thing, field: 'extra_minutes', type: 'whole_number' })],
    ['text in one language', ask('text', { key: 'extra.note', words: 'One more note' })],
    ['text by language', ask('text', { key: 'extra.note', words: Object.fromEntries(model.app.languages.map((l: string) => [l, 'One more note'])) })],
  ])('request: %s', (_name, item) => {
    const answer = answerByCode(model, item);
    if (answer.kind !== 'ops') throw new Error(answer.say);
    const result = store.apply(model, answer.ops, { actor: 'shared-fixer', by: 'harness', add_only: true, user_change: false });
    expect(result).toMatchObject({ ok: true });
  });
  it('request: the signature of a new call, from short forms', () => {
    const op = callSignature(model, ask('call', { name: 'listExtraNotes', input: { day: 'date' }, output: { count: 'whole_number' }, failures: ['too_many'] }))!;
    expect(store.apply(model, [op], { actor: 'request', by: 'harness', add_only: true, user_change: false })).toMatchObject({ ok: true });
  });
  it('wish: every place that says a word', () => {
    const [, word] = Object.entries(model.words[main]!).find(([, w]) => (w as { placeholders: string[]; text: string }).placeholders.length === 0) as [string, { text: string }];
    const reading = readByRules({ wish: `change "${word.text}" to "Something else"`, at_screen: null, at_element: null } as ChangeRecord, model, null);
    expect(reading.kind).toBe('words');
    const result = store.apply(model, reading.operations, { actor: 'editor', by: 'chg_1', add_only: false, user_change: true });
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect([...modelIds(model)].every((id) => modelIds(result.model).has(id))).toBe(true);
  });
  it('the guard reads every way to export', () => {
    expect([...exportsOf('a.tsx', 'const a = 1; export { a as b }; export * from "./x"; export const { c } = q; export default function D() {} export type E = 1; export interface F {}').keys()].sort())
      .toEqual(['* from "./x"', 'E', 'F', 'b', 'c', 'default']);
  });
});
