/** The operations this part writes are accepted by the real app model (src/app-model), on the reference app. */
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import type { ChangeRecord, RequestItem } from '../../../src/contracts/index.ts';
import { answerByCode, callSignature } from '../../../src/changes/requests/answer-by-code.ts';
import { specText } from '../../../src/changes/wishes/say.ts';
import { readByRules, readWish } from '../../../src/changes/wishes/read-wish.ts';
import { exportsOf, type ChangesDeps } from '../../../src/changes/index.ts';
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
  /** a model that gives these answers one by one, and what it was asked */
  const reader = (...answers: object[]) => {
    const asked: { system: string; user: string }[] = [];
    const deps = {
      config: { live: true }, state: { build: () => ({ id: 'bld_1', phase: '6' }) }, models: store,
      modelPort: { ask: async (_job: string, _who: unknown, prompt: { system: string; user: string }) => { asked.push(prompt); return { text: JSON.stringify(answers.shift() ?? {}), cost_micro_usd: 1 }; } },
    } as unknown as ChangesDeps;
    return { asked, read: (wish: string) => readWish(deps, { id: 'chg_1', wish, at_screen: null, at_element: null } as ChangeRecord, model, null, new AbortController().signal) };
  };
  const words = Object.entries(model.words[main]!).map(([key, w]) => ({ key, text: (w as { text: string }).text }));

  it('wish: a text given word for word is changed by the rules, and no model is paid', async () => {
    const once = words.find((w) => /^[\w ]+$/.test(w.text) && words.filter((x) => x.text.includes(w.text)).length === 1)!;
    const r = reader();
    expect(await r.read(`Change the text "${once.text}" to "Something else".`)).toMatchObject({ kind: 'words', operations: [{ op: 'word.set_text', key: once.key, text: 'Something else' }], question: null });
    expect(r.asked).toEqual([]);
  });
  it.each([['Use a side menu instead of the bar at the bottom.', 'side-menu'], ['use a hub for the main places', 'hub']])('wish: "%s" is read by the rules, and keeps the places', async (wish, kind) => {
    const r = reader();
    const read = await r.read(wish);
    const made = store.apply(model, read.operations, { actor: 'editor', by: 'chg_1', add_only: false, user_change: true });
    expect([r.asked.length, made.ok && made.model.look.navigation]).toEqual([0, { ...model.look.navigation, kind }]);
  });
  it('wish: the model reads what the operations take and what the look is now, and is told once why they were refused', async () => {
    const look = { kind: 'look', understanding: 'The main colour is a deep blue.' };
    const good = [{ op: 'look.set', colours: { main: { light: '#1E3A8A', dark: '#A9C1FF' }, text_on_main: { light: '#FFFFFF', dark: '#0B1733' } }, why: 'asked' }];
    const r = reader({ ...look, operations: [{ op: 'colour.change', to: 'blue' }] }, { ...look, operations: good });
    expect(await r.read('Make the main colour a deep blue')).toMatchObject({ kind: 'look', operations: good });
    expect(r.asked[0]!.system).toContain('look.set(');
    expect(r.asked[0]!.user).toContain(`colour main: light ${model.look!.colours['main']!.light}`);
    expect(r.asked[1]!.user).toContain('There is no operation "colour.change"');
    // white letters on the light blue of the dark look: said with the pair, and the second answer brings the letters too
    const alone = reader({ ...look, operations: [{ ...good[0], colours: { main: good[0]!.colours.main } }] }, { ...look, operations: good });
    expect(await alone.read('Make the main colour a deep blue')).toMatchObject({ operations: good });
    expect(alone.asked[1]!.user).toContain('text_on_main #FFFFFF on main #A9C1FF (dark)');
    // refused twice: the editor makes it with its tools, from the wish as typed
    const bad = { ...look, operations: [{ op: 'colour.change' }] };
    expect(await reader(bad, bad).read('Make the main colour a deep blue')).toMatchObject({ kind: 'look', operations: [] });
  });
  it('wish: what the editor can look up with a tool of a plug-in is said, and is not guessed', async () => {
    const asked: string[] = [];
    const deps = { config: { live: true }, state: { build: () => ({ id: 'bld_1', phase: 'preview1' }), log: () => undefined }, models: store, modelPort: { ask: async (_j: string, _w: object, p: { system: string }) => { asked.push(p.system); return { text: '{"kind":"words","understanding":"The notice stands on the page.","operations":[]}', cost_micro_usd: 1 }; } } };
    const wish = { id: 'chg_1', wish: "Show today's notice from the notice board on the first page", at_screen: null, at_element: null } as ChangeRecord;
    const tools = { toolsFor: (role: string) => (role === 'editor' ? [{ name: 'notices__read_notice', description: 'The notice of today.' }] : []) };
    await readWish({ ...deps, plugins: tools } as unknown as ChangesDeps, wish, model, null, new AbortController().signal);
    await readWish(deps as unknown as ChangesDeps, wish, model, null, new AbortController().signal);
    expect(asked[0]).toContain('- notices__read_notice: The notice of today.');
    expect(asked[1]).not.toContain('look things up');
  });
  it('wish: the plan of a big new piece says what is added, in the words of the app', () => {
    const planned = store.apply(model, [{ op: 'thing.add', thing: { name: 'Gift', label: 'gift card', means: 'a card', fields: [{ name: 'for_whom', type: 'text', required: true }] }, why: 'w' }], { actor: 'code', by: 'chg_1', add_only: true, user_change: true });
    if (!planned.ok) throw new Error(planned.why);
    expect(specText(model, planned.model, 'Gift cards')).toMatch(/^Gift cards\. This is more .*\n- New data: gift card, with for whom\nIt takes longer.*Shall I build it\?$/);
  });
  it('the guard reads every way to export', () => {
    expect([...exportsOf('a.tsx', 'const a = 1; export { a as b }; export * from "./x"; export const { c } = q; export default function D() {} export type E = 1; export interface F {}').keys()].sort())
      .toEqual(['* from "./x"', 'E', 'F', 'b', 'c', 'default']);
  });
});
