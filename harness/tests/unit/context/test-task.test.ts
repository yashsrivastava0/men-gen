/** A test writer of calls, the kit worker, and who is told of a shared change: nobody starts by opening files. */
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { forGallery, forKit } from '../../../src/context/kit-task.ts';
import { concerns } from '../../../src/context/notes.ts';
import { forFixer } from '../../../src/context/screen-task.ts';
import { callTester } from '../../../src/context/role-block.ts';
import { callTests, forTests } from '../../../src/context/test-task.ts';
import { referenceModel } from '../checks/model.ts';

const model = referenceModel();
const task = (o: object) => ({ role: 'test-writer', screen: null, screens: [], area: null, brief: {}, ...o }) as unknown as TaskRecord;
const fixture = (path: string) => readFile(join(HARNESS_ROOT, 'tests/fixtures/reference-app/app', `${path}.txt`), 'utf8');

describe('the tests of an area of calls', () => {
  it('each wanted test stands with the ID its title starts with; a broken server is nobody\'s test', () => {
    const m = structuredClone(model);
    m.calls['borrowTool']!.errors['server'] = { status: 500, when: 'the server failed' };
    const text = callTests(m, ['borrowTool', 'getTool', 'giveBack', 'listTools']);
    expect(text).toContain('- OP-06 borrowTool: what it saves; then one each for taken_meanwhile, with nothing saved');
    expect(text).toContain('- RUL-003: ');
    expect(text).not.toMatch(/server|not_found|listTools/);
  });
  it('brings the rules and the everyday rows, days as distances', () => {
    const text = forTests(task({ area: 'calls/tools' }), model).join('\n');
    expect(text).toContain('RUL-001: A tool is lent for 1 to 14 days.');
    expect(text).toMatch(/id "tool-saw".*lent_to "person-ben", back_on "day[+-]\d+"/);
    expect(text).not.toContain('tool-40');
    expect(forTests(task({ screen: 'SCR-003' }), model).join('\n')).toContain('id "tool-drill"');
    expect(forTests(task({ role: 'screen', screen: 'SCR-003' }), model)).toEqual([]);
  });
  it('shows one whole file, the one the reference app passes with', async () => {
    expect(await callTester()).toContain((await fixture('tests/calls/tools/tools.test.ts')).trimEnd());
  });
});

describe('the kit worker', () => {
  it('is told what each stand-in is, and sees the bar, the theme and finished parts whole', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'kit-'));
    await mkdir(join(dir, 'frontend/kit'), { recursive: true });
    await mkdir(join(dir, 'frontend/theme'), { recursive: true });
    const stub = (name: string, more = '') => `export const isStub = true;\n\nexport type ${name}State =\n  | "normal"\n  | "busy";\n${more}`;
    await writeFile(join(dir, 'frontend/kit/MainButton.tsx'), stub('MainButton'));
    await writeFile(join(dir, 'frontend/kit/PlaceBar.tsx'), stub('PlaceBar', 'PlaceBar.drawsPlaces = true;\n'));
    await writeFile(join(dir, 'frontend/kit/ToolRow.tsx'), '// finished row');
    await writeFile(join(dir, 'frontend/theme/values.ts'), 'export const values = { corner: 12 };');
    const text = (await forKit(task({ role: 'kit' }), dir)).join('\n');
    expect(text).toContain('- frontend/kit/MainButton.tsx: states normal, busy');
    expect(text).not.toContain('export type MainButtonState');
    expect(text).toContain('PlaceBar.drawsPlaces = true;');
    expect(text).toContain('corner: 12');
    expect(text).toContain('// finished row');
    expect(await forKit(task({ role: 'screen' }), dir)).toEqual([]);
  });
});

describe('who is told of a shared change', () => {
  const note = (files: string[], more = {}) => ({ kind: 'shared_note', area: 'behaviour', files, ...more });
  it('only whom it touches; a wish of the user and a changed model reach all', () => {
    expect(concerns(note(['shared/demo/index.ts']), 'kit')).toBe(false);
    expect(concerns(note(['shared/demo/index.ts']), 'test-writer')).toBe(true);
    expect(concerns(note(['shared/rules/price.ts']), 'kit')).toBe(false);
    expect(concerns(note(['shared/rules/price.ts']), 'screen')).toBe(true);
    expect(concerns(note(['frontend/kit/Row.tsx']), 'calls')).toBe(false);
    expect(concerns(note(['shared/demo/index.ts'], { kind: 'user_wish' }), 'kit')).toBe(true);
    expect(concerns(note([], { area: 'model' }), 'calls')).toBe(true);
    expect(concerns(note(['shared/demo/index.ts']), 'editor')).toBe(true);
  });
});

describe('the review of the kit and its repair', () => {
  it('the reviewer knows which parts are the app\'s own; the repair brings the files that are named', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gallery-'));
    await mkdir(join(dir, 'frontend/kit'), { recursive: true }); await mkdir(join(dir, 'frontend/base'), { recursive: true });
    for (let i = 0; i < 14; i += 1) await writeFile(join(dir, `frontend/kit/Part${i}.tsx`), `// body of ${i}\n`);
    await writeFile(join(dir, 'frontend/base/gallery.tsx'), "export const readyParts = [\n  part('Rating', () => <Stars />),\n  part('LineChart', () => null),\n];\n");
    const seen = (await forGallery(task({ role: 'reviewer', brief: { gallery: 'the page' } }), dir)).join('\n');
    expect(seen).toMatch(/can be changed: Part0, Part1,/);
    expect(seen).toContain('with sample words: Rating, LineChart. Nobody can change them');
    expect(await forGallery(task({ role: 'reviewer', brief: {} }), dir)).toEqual([]);
    const brought = (await forFixer(task({ role: 'fixer' }), dir, ['frontend/kit/'], 'Part3, Part12 The words break')).join('\n');
    expect([...brought.matchAll(/body of (\d+)/g)].map((m) => m[1])).toEqual(['12', '3']);
    expect(await forFixer(task({ role: 'fixer' }), dir, ['frontend/kit/'], 'nothing named')).toEqual([]);
  });
});
