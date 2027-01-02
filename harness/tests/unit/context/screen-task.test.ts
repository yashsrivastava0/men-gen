/** A screen worker starts with its wiring, the nearest approved screen, its know-how and its data, so that its first act is a write. */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, mainJourneys, momentScreen, specialStyle } from '../../../src/core/index.ts';
import { forFixer, forScreen } from '../../../src/context/screen-task.ts';
import { wiring } from '../../../src/context/wiring.ts';
import { jumpsOfScreen } from '../../../src/checks/book/index.ts';
import { routesFile } from '../../../src/generators/app/routes.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { referenceModel } from '../checks/model.ts';
import { sampleModel } from '../intake/samples.ts';

const deps = { skills: createSkills(join(HARNESS_ROOT, 'skills')) } as never;
const task = (o: object) => ({ role: 'screen', screen: null, brief: {}, ...o }) as TaskRecord;
const STUB = 'export const isStub = true;\nexport default function Screen() { return null; }\n';

async function app(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'start-'));
  for (const [path, text] of Object.entries(files)) { await mkdir(join(dir, path, '..'), { recursive: true }); await writeFile(join(dir, path), text); }
  return dir;
}

describe('the wiring of a screen', () => {
  it('has the load with its values, one action for each writing button, and where a yes leads', async () => {
    const text = wiring(await sampleModel('box-by-box'), 'SCR-008');
    expect(text).toContain("export default function TaskWrite({ task_id, child_id }: RouteValues['task_write']) {");
    expect(text).toContain('const getTask = useCall(server.getTask, { task_id, today });');
    expect(text).toContain("const saveNew = useAction(server.addTask, { id: 'SCR-008.save_new', onDone: (answer) => go.task_show({ task_id: answer.task.id }) });");
    expect(text).toContain("deleteTask.run({ move_id: me?.move_id ?? '', task_id })");
  });
  it('a button in every row is locked by its item; one about the page is not', async () => {
    const model = await sampleModel('box-by-box');
    expect(wiring(model, 'SCR-010')).toContain("useAction(server.markBoxUnpacked, { id: 'SCR-010.unpacked', about: item.id })");
    expect(wiring(model, 'SCR-007')).toContain("useAction(server.markTaskDone, { id: 'SCR-007.done' })");
  });
  it('what the sheet gives no source for is marked, never invented', async () => {
    expect(wiring(await sampleModel('box-by-box'), 'SCR-007')).toContain('booked: TODO /* the book: fixed */');
  });
  it('names the words of the buttons, the way back and what shows when a load did not come', () => {
    const model = structuredClone(referenceModel());
    const lang = model.app.languages[0]!;
    for (const word of ['common.back', 'common.try_again']) delete model.words[lang]![word];
    Object.values(model.roles)[0]!.main_places = ['SCR-002'];
    expect(wiring(model, 'SCR-003')).not.toContain('say(\'common.'); // an app made before these words
    Object.assign(model.words[lang]!, { 'common.back': 'Back', 'common.try_again': 'Try again' });
    model.screens['SCR-002']!.actions['SCR-002.open']!.word = 'tool_list.sign_out';
    const page = wiring(model, 'SCR-003');
    expect(page).toContain("back: { testID: 'SCR-003.back', label: say('common.back') }");
    expect(page).toMatch(/<CouldNotLoad .*label: say\('common.try_again'\), onPress: getTool\.again/); // not getMe, which no part shows
    expect(wiring(model, 'SCR-002')).not.toContain('common.back');
    expect(wiring(model, 'SCR-002')).toMatch(/testID=\{tid\('SCR-002\.open', item\.id\)\}: say\('[\w.]+'\), followed by the name of the item/);
  });
  it('asks every load again, and sends the person on when the thing is gone', () => {
    const model = structuredClone(referenceModel());
    const page = model.screens['SCR-003']!;
    model.words[model.app.languages[0]!]!['common.try_again'] = { text: 'Try again', at: '', placeholders: [], by: 'code' };
    const [load] = Object.keys(model.calls).filter((c) => !model.calls[c]!.writes && page.needs.some((n) => model.calls[c]!.in[n.name]));
    model.calls[load!]!.errors['not_there'] = { status: 404, when: 'it is gone' };
    page.when_missing = `Opens the ${model.screens['SCR-002']!.title}.`;
    expect(wiring(model, 'SCR-003')).toContain(`${load}.code === 'not_there'`);
    expect(wiring(model, 'SCR-003')).toContain(`go.${model.screens['SCR-002']!.name}()`);
    expect(jumpsOfScreen(model, page)).toContain(model.screens['SCR-002']!.name);
    page.when_missing = 'It says that the tool is gone.';
    expect(wiring(model, 'SCR-003')).not.toContain('const gone');
  });
  it('says where the special moment stands, and where a failure leads', () => {
    const model = structuredClone(referenceModel());
    const [, journey] = mainJourneys(model)[0]!;
    const where = momentScreen(model, journey)!;
    expect(wiring(model, where)).toContain(`<Appear motion="${specialStyle(model)}">`);
    for (const id of Object.keys(model.screens)) if (!mainJourneys(model).some(([, j]) => momentScreen(model, j) === id)) expect(wiring(model, id), id).not.toContain('<Appear');

    const [id, button] = Object.entries(model.screens['SCR-003']!.actions).find(([, a]) => model.calls[a.call]?.writes)!;
    button.failures = { [`${id}.gone`]: { code: 'gone', mode: '', kept: '', says: 'It is gone.', next: '', leads_to: 'SCR-002' } };
    expect(wiring(model, 'SCR-003')).toContain(`.then((end) => { if (end?.code === 'gone') go.${model.screens['SCR-002']!.name}(); })`);
  });
  it('a plain start value of the book stands in the form', () => {
    const model = structuredClone(referenceModel());
    const page = model.screens['SCR-003']!;
    const input = { ...Object.values(Object.values(model.screens).find((s) => Object.keys(s.inputs).length)!.inputs)[0]!, type: 'whole_number', starts_as: '10' };
    page.inputs = { 'SCR-003.minutes': input };
    page.order.inputs = ['SCR-003.minutes'];
    expect(wiring(model, 'SCR-003')).toContain('minutes: typed.minutes === undefined ? 10 : typed.minutes');
  });
  it('a choice handed from page to page is typed as the values its call takes', () => {
    const model = structuredClone(referenceModel());
    const page = model.screens['SCR-003']!;
    const [, action] = Object.entries(page.actions).find(([, a]) => model.calls[a.call])!;
    page.needs.push({ ...page.needs[0]!, name: 'size', type: 'choice' });
    expect(routesFile(model)).toContain('size: string');
    action.sends['size'] = 'route.size';
    const fields = model.calls[action.call]!.in;
    fields['size'] = { ...Object.values(fields)[0]!, type: 'choice', choices: ['small', 'large'] };
    expect(routesFile(model)).toContain('size: "small" | "large"');
  });
  it('every screen of every sample has one', async () => {
    for (const name of ['box-by-box', 'morning-bread'] as const) {
      const model = await sampleModel(name);
      for (const id of Object.keys(model.screens)) expect(wiring(model, id), id).toMatch(/export default function \w+\(/);
    }
  });
});

describe('what the task of a screen brings', () => {
  it('a stand-in is not shown, real work is; a stub is never an example', async () => {
    const model = await sampleModel('box-by-box');
    const [example] = model.examples as [string];
    const screen = Object.keys(model.screens).sort().find((id) => !model.examples.includes(id))!;
    const mine = `frontend/screens/${screen}/Screen.tsx`;
    const fresh = (await forScreen(deps, task({ screen }), model, await app({ [mine]: STUB, [`frontend/screens/${example}/Screen.tsx`]: STUB }))).join('\n');
    expect(fresh).toContain('# Start from this');
    expect(fresh).not.toContain('An approved screen');
    const again = (await forScreen(deps, task({ screen }), model, await app({ [mine]: '// half done', [`frontend/screens/${example}/Screen.tsx`]: '// approved' }))).join('\n');
    expect(again).toContain(`--- ${mine}\n// half done`);
    expect(again).toContain(`An approved screen of this app: ${example}`);
    expect(again).not.toContain('# Start from this');
  });
  it('know-how comes with the screens that need it', async () => {
    const model = await sampleModel('box-by-box');
    const withInputs = Object.values(model.screens).find((s) => Object.keys(s.inputs).length)!.id;
    const without = Object.values(model.screens).find((s) => !Object.keys(s.inputs).length)!.id;
    const dir = await app({});
    expect((await forScreen(deps, task({ screen: withInputs }), model, dir)).join('\n')).toContain('# Know-how for this screen: forms');
    expect((await forScreen(deps, task({ screen: without }), model, dir)).join('\n')).not.toContain('# Know-how for this screen: forms');
  });
  it('a repair worker is given the files it may repair', async () => {
    const dir = await app({ 'frontend/screens/SCR-001/Screen.tsx': '// broken' });
    expect((await forFixer(task({ role: 'fixer' }), dir, ['frontend/screens/SCR-001/'])).join('\n')).toContain('--- frontend/screens/SCR-001/Screen.tsx\n// broken');
  });
});
