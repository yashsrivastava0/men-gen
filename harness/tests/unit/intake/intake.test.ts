/** Phase 0 on the two sample books and on books broken by one value (design 2.3 to 2.5, 2.11). */
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { IntakeInput } from '../../../src/contracts/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import { actions } from '../../../src/context/sheet/behaviour.ts';
import { buildPaths, canonicalJson, sha256 } from '../../../src/core/index.ts';
import { hashOf, runIntake, selfCheck, type Book, type Machine } from '../../../src/intake/index.ts';
import { addSentences } from '../../../src/intake/convert/app-wide.ts';
import { wrongExample } from '../../../src/intake/checks/calculator.ts';
import { config, machine } from './fakes.ts';

const REPO = resolve(import.meta.dirname, '../../../..');
const SAMPLES = join(REPO, 'docs/spec-agent/outputs/stand-in-2026-12-25');
const BOX = join(SAMPLES, 'run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');
const BREAD = join(SAMPLES, 'run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book');
const GYM = join(REPO, 'docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');

let temp = '';
let text = '';
beforeAll(async () => { temp = await mkdtemp(join(tmpdir(), 'intake-')); text = await readFile(join(BOX, 'records.json'), 'utf8'); });
afterAll(() => rm(temp, { recursive: true, force: true }));

const run = (bookDir: string, o: Partial<IntakeInput> = {}, m: Machine = machine) => runIntake({
  bookDir, paths: buildPaths(temp, 'app'), config, answers: { country: null, currency: null }, allowUnverifiedHash: true, ...o,
}, m);

/** The Box by Box records with one change, alone in a folder. */
async function broken(change: (book: Book) => void): Promise<string> {
  const book = JSON.parse(text) as Book;
  change(book);
  const dir = await mkdtemp(join(temp, 'book-'));
  await writeFile(join(dir, 'records.json'), JSON.stringify(book));
  await cp(join(BOX, 'START.md'), join(dir, 'START.md'));
  return dir;
}
const blockers = async (change: (book: Book) => void) => (await run(await broken(change))).report.blockers.map((b) => b.id);

describe('the sample books', () => {
  it('Box by Box converts whole: counts as in the book, no name without a target', async () => {
    const { model, report } = await run(BOX);
    const book = JSON.parse(text) as Book;
    expect(report.blockers).toEqual([]);
    expect(selfCheck(model!)).toEqual([]);
    expect(Object.keys(model!.screens)).toHaveLength(20);
    expect(Object.keys(model!.calls)).toHaveLength(46);
    expect(Object.keys(model!.rules)).toHaveLength(99);
    const words = Object.entries(model!.words['en']!);
    expect(words.filter(([, w]) => w.by === 'book')).toHaveLength(880);
    // the way back and the second try, which every screen needs and this book does not give
    expect(words.filter(([, w]) => w.by === 'code').map(([key, w]) => [key, w.text])).toEqual([['common.back', 'Back'], ['common.less', 'Less'], ['common.more', 'More'], ['common.try_again', 'Try again']]);
    const buttons = Object.values(model!.screens).flatMap((s) => Object.keys(s.actions));
    expect(buttons.sort()).toEqual(book.works.flatMap((w) => w.actions.map((a) => a.id)).sort());
    expect(model!.app).toMatchObject({ slug: 'box-by-box', scheme: 'boxbybox', story_day: '2027-01-12' });
    expect(model!.calls['addTask']).toMatchObject({ repeat: 'key', key_field: 'save_key', writes: true });
    expect(model!.calls['listTasks']).toMatchObject({ live: true, refresh_ms: 5000, repeat: 'none' });
    // a nested field: its key is the whole path, `of` is the key of its parent, and sources use the same path
    expect(model!.calls['listChildren']!.out['children.next_task.title']).toMatchObject({ of: 'children.next_task' });
    expect(model!.screens['SCR-013']!.parts['SCR-013.next_task']!.sources).toContain('listChildren.children.next_task.title');
    expect(Object.values(model!.screens).flatMap((s) => s.opened_from).every((id) => id in model!.screens)).toBe(true);
  });

  it('groups the screens as design 2.11 shows', async () => {
    const { model } = await run(BOX);
    const groups = Object.values(model!.groups).map((g) => [...g.screens].sort().map((s) => Number(s.slice(4))));
    expect(groups).toEqual([[1, 2, 3, 4, 5], [6, 7, 8, 9], [10, 11, 12], [13, 14, 15], [16, 17, 18, 19, 20]]);
  });

  it('Morning Bread keeps its 7 written screens and lists the rest', async () => {
    const { model, report } = await run(BREAD);
    expect(Object.keys(model!.screens)).toHaveLength(7);
    expect(selfCheck(model!)).toEqual([]);
    expect(report.not_built.filter((t) => t.includes('no text for this screen'))).toHaveLength(23);
    expect(report.questions.map((q) => q.id)).toEqual(['country', 'currency']);
    expect((await run(BREAD, { answers: { country: 'India', currency: 'INR' } })).report.questions).toEqual([]);
  });

  it.each([['Box by Box', BOX], ['Morning Bread', BREAD], ['the gym classes', GYM]])('%s passes the app model\'s own check, the one phase 1 stops on', async (_name, bookDir) => {
    const { check } = createAppModelStore();
    const { model, report } = await runIntake({ bookDir, paths: buildPaths(temp, 'app'), config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine, check);
    expect(report.blockers).toEqual([]);
    expect(check(model!)).toEqual([]);
  });

  it('the reason a button is grey is a word, and the sheet names its key', async () => {
    const { model } = await run(GYM, { answers: { country: 'DE', currency: 'EUR' } });
    const book = model!.screens['SCR-003']!.actions['SCR-003.book']!;
    const key = 'class_details.book.not_1';
    expect(model!.words['en']![key]).toMatchObject({ text: book.works_when[0]!.says_otherwise, at: 'SCR-003.book', by: 'code' });
    expect(actions(model!, model!.screens['SCR-003']!).join('\n')).toContain(`else say('${key}') "`);
  });

  it('each end of a button that saves has its sentence, the book’s own or a ready one', async () => {
    const { model } = await run(GYM, { answers: { country: 'DE', currency: 'EUR' } });
    const silent = structuredClone(model!);
    const words = silent.words['en']!;
    const book = silent.screens['SCR-003']!.actions['SCR-003.book']!;
    for (const key of Object.keys(words)) if (key.startsWith('class_details.book.')) delete words[key];
    Object.assign(book, { says: 'Booked.', no_internet: 'Says: “No internet.”', answer_lost: '' });
    silent.calls[book.call]!.errors['server'] = { ...Object.values(silent.calls[book.call]!.errors)[0]!, status: 500 };
    addSentences(silent);
    const text = (end: string) => words[`class_details.book.${end}`]?.text;
    expect([text('done'), text('no_internet'), text('answer_lost'), text('server')]).toEqual([
      'Booked.', 'No internet.', 'We do not know yet whether this was saved. Look before you try again.', 'Something went wrong. Nothing was saved. Try again.']);

    // what happens is not what is said; and the book's sentences are of one language only
    for (const key of Object.keys(words)) if (key.startsWith('class_details.book.')) delete words[key];
    book.no_internet = 'Grey. Nothing is sent later.';
    silent.words['de'] = structuredClone(words);
    addSentences(silent);
    expect([text('done'), text('no_internet')]).toEqual([undefined, undefined]);
    expect(silent.words['de']['class_details.book.answer_lost']!.text).toContain('Wir wissen noch nicht');
  });

  it('lists the fields of a row where the book types an answer as a whole thing', async () => {
    const { model } = await run(GYM, { answers: { country: 'DE', currency: 'EUR' } });
    const call = model!.calls['listClasses']!;
    expect(call.out['classes']).toMatchObject({ type: 'record', many: true, ref: 'GymClass.id' });
    expect(call.out['classes.name']).toMatchObject({ type: 'text', of: 'classes', ref: 'GymClass.name' });
    expect(call.out['classes.id']).toMatchObject({ type: 'id', of: 'classes' });
    expect(call.out_order.slice(0, 3)).toEqual(['classes', 'classes.id', 'classes.name']);
  });

  it('gives the same bytes twice', async () => {
    expect(canonicalJson((await run(BOX)).model)).toBe(canonicalJson((await run(BOX)).model));
  });
});

describe('a book broken by one value is blocked', () => {
  const first = (b: Book) => b.works[0]!.actions[0]!;
  const cases: [string, string, (b: Book) => void][] = [
    ['B1', 'a wrong type', (b) => { (b.works[0] as { job: unknown }).job = 5; }],
    ['B4', 'a screen without its text', (b) => { b.works.pop(); }],
    ['B6', 'a doubled ID', (b) => { b.rules[1]!.id = b.rules[0]!.id; }],
    ['B7', 'a jump to nowhere', (b) => { first(b).leads_to = 'SCR-999'; }],
    ['B8', 'a jump without its value', (b) => { first(b).leads_to = 'SCR-007'; }],
    ['B10', 'an unknown call', (b) => { first(b).operation = 'fly'; }],
    ['B12', 'an unknown source', (b) => { b.works[0]!.parts[0]!.sources = ['nowhere.x']; }],
    ['B13', 'a doubled word', (b) => { b.words[1]!.key = b.words[0]!.key; }],
    ['B15', 'an unknown component', (b) => { b.screen_looks[0]!.layouts[0]!.zones[1]!.parts[0]!.component = 'Nothing'; }],
    ['B18', 'a doubled path', (b) => { b.routes[1]!.path = b.routes[0]!.path; }],
    ['B23', 'an unknown phone ability', (b) => { b.phone[0]!.ability = 'smell'; }],
  ];
  it.each(cases)('%s: %s', async (id, _what, change) => { expect(await blockers(change)).toContain(id); });

  it('B13: a value in braces the app cannot fill is named once, not as a fault of the model too', async () => {
    const { check } = createAppModelStore();
    const dir = await broken((b) => { b.words[0]!.text = '{flat name} until {slot.end}'; });
    const { report } = await runIntake({ bookDir: dir, paths: buildPaths(temp, 'app'), config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine, check);
    expect(report.blockers.map((b) => b.id)).toEqual(['B13']);
    expect(report.blockers[0]!.places).toEqual([expect.stringContaining('{flat name} is no name the app can fill')]);
  });
  it('B5: too many screens', async () => {
    const small = structuredClone(config);
    small.settings.intake.screens_max = 3;
    expect((await run(BOX, { config: small })).report.blockers.map((b) => b.id)).toEqual(['B5']);
  });
  it('B1: a link in the folder, and no book at all', async () => {
    const dir = await broken(() => {});
    await symlink('/etc/hosts', join(dir, 'link'));
    expect((await run(dir)).report.blockers.map((b) => b.id)).toEqual(['B1']);
    expect((await run(join(temp, 'nothing'))).model).toBeNull();
  });
  it('an unknown key is kept and only listed', async () => {
    const { report } = await run(await broken((b) => { (b as Record<string, unknown>)['new_part'] = []; }));
    expect(report.blockers).toEqual([]);
    expect(report.info.some((i) => i.places?.includes('new_part'))).toBe(true);
  });
});

describe('demo rows, rules, foundation and leftovers', () => {
  const after = async (change: (book: Book) => void) => (await run(await broken(change))).report;
  it('B19: a wrong type, an unknown choice and a lost reference are listed; the broken set is not', async () => {
    const report = await after((b) => {
      const rows = b.pretend.filter((r) => r.thing === 'Box' && r.set === 'typical');
      rows[0]!.values['number'] = 'one';
      rows[0]!.values['room'] = 'moon';
      rows[0]!.values['saved_by'] = 'parent-99';
      b.pretend.find((r) => r.set === 'broken')!.values['id'] = 5;
    });
    const places = report.warnings.find((w) => w.id === 'B19')!.places!.join('\n');
    expect(places).toMatch(/number is "one"[\s\S]*room is "moon"[\s\S]*parent-99, which is no row/);
    expect(places).not.toMatch(/ 5: /);
  });
  it('B20: a wrong result is listed', async () => {
    const report = await after((b) => { b.rules.find((r) => r.example.formula)!.example.expected = '99999'; });
    expect(report.warnings.find((w) => w.id === 'B20')).toMatchObject({ count: 1 });
  });
  it.each([
    ['sum(a * b) + 0.1', ['a=2, 3', 'b=10, 20'], '80.1'], ['17 % 5', [], '2'], ['total * 10%', ['total=50'], '5'], ['round(-2.5)', [], '-3'],
    ['round(10 / 3, 2)', [], '3.33'], ['ceil(7 / 2) - floor(-7 / 2)', [], '8'], ['max(a) - min(3, 1) + count(a)', ['a=4, 9'], '10'],
  ])('works out %s', (formula, inputs, expected) => { expect(wrongExample({ formula, inputs, expected })).toBe(''); });
  it('says why a formula cannot be worked out', () => {
    expect(wrongExample({ formula: 'a / 0', inputs: ['a=1'], expected: '1' })).toContain('divides by zero');
    expect(wrongExample({ formula: 'the day before', inputs: [], expected: '1' })).toContain('cannot be worked out');
  });
  it('B22: a promised name the runtime lacks blocks, and so does a book without START.md', async () => {
    const dir = await broken(() => {});
    const start = await readFile(join(BOX, 'START.md'), 'utf8');
    await writeFile(join(dir, 'START.md'), start.replace('`newMark()`', '`flyAway()`'));
    expect((await run(dir)).report.blockers).toMatchObject([{ id: 'B22', places: ['flyAway'] }]);
    await rm(join(dir, 'START.md'));
    expect((await run(dir)).report.blockers).toMatchObject([{ id: 'B22', verdict: 'did-not-run' }]);
  });
  it('B17: an unused rule is listed as info', async () => {
    // the report names five places only and the sample book has five unused things of its own, so the new rule goes first
    const orphans = (r: Awaited<ReturnType<typeof after>>) => r.info.find((i) => i.id === 'B17' && i.verdict === 'fail')!;
    const before = orphans(await after(() => {})).count!;
    const report = await after((b) => { b.rules.unshift({ ...structuredClone(b.rules[0]!), id: 'RUL-999', screens: [], operations: [] }); });
    expect(orphans(report)).toMatchObject({ count: before + 1, places: expect.arrayContaining(['rule RUL-999']) });
  });
});

describe('the hash (B3)', () => {
  it('blocks unless it is allowed to differ', async () => {
    expect((await run(BOX, { allowUnverifiedHash: false })).report.blockers.map((b) => b.id)).toEqual(['B3']);
    expect((await run(BOX)).report.warnings.map((b) => b.id)).toContain('B3');
  });
  it('passes when run.json carries the hash of the folder', async () => {
    const dir = await mkdtemp(join(temp, 'run-'));
    await cp(BOX, join(dir, 'book'), { recursive: true });
    const { bookHash } = await run(BOX);
    await writeFile(join(dir, 'run.json'), JSON.stringify({ package_hash: bookHash }));
    expect((await run(dir, { allowUnverifiedHash: false })).report.blockers).toEqual([]);
  });
  it('is the hash canon.py gives', async () => {
    const files = { 'b.md': 'two  \r\nlines\n\n', 'a/ü.json': '{"x": "“é” \u2028 \u0001 \u007f 😀/"}', 'A.txt': '' };
    await writeFile(join(temp, 'files.json'), JSON.stringify(files));
    const code = 'import importlib.util,json,sys\ns=importlib.util.spec_from_file_location("canon",sys.argv[1])\n'
      + 'm=importlib.util.module_from_spec(s)\ns.loader.exec_module(m)\nprint(m.sha256_json(dict(sorted(json.load(open(sys.argv[2],encoding="utf-8")).items()))))';
    const python = execFileSync('python3', ['-I', '-c', code, join(REPO, 'packages/spec-core/src/mde_spec_core/canon.py'), join(temp, 'files.json')], { encoding: 'utf8' });
    expect(hashOf(files)).toBe(python.trim());
  });
});

describe('the machine and the models', () => {
  it('blocks when a tool, the disk, the browser or the port is missing', async () => {
    const bare: Machine = { ...machine, node: () => '20.1.0', freeDiskGb: async () => 1, hasPath: async () => false, chromium: async () => null, portFree: async () => false };
    expect((await run(BOX, {}, bare)).report.blockers.map((b) => b.id)).toEqual(['M1', 'M2', 'M3', 'M4', 'M5', 'M6']); // M6: with no libraries it cannot run
  });
  it('a check that did not run is never a pass: live without a probe blocks, practice says so', async () => {
    expect((await run(BOX, { config: { ...config, live: true } })).report.blockers.map((b) => b.id)).toEqual(['R1']);
    expect((await run(BOX)).report.info.find((i) => i.id === 'R')?.verdict).toBe('did-not-run');
  });
});

describe('the owner’s files', () => {
  it('are copied with their hash; pictures and taste reach the workers; the copy alone gives the same model', async () => {
    const dir = await mkdtemp(join(temp, 'inputs-'));
    const paths = buildPaths(temp, 'with-inputs');
    await writeFile(join(dir, 'home.png'), 'a picture');
    await writeFile(join(dir, 'taste.md'), '# Always\n- Large photos.\n# Never\n- Grey text on grey.\n');
    await writeFile(join(dir, 'tick.json'), '{}');
    await writeFile(join(dir, 'manifest.json'), JSON.stringify([{ id: 'ast_01', file: 'tick.json', kind: 'lottie', title: 'tick', may_ship: 'yes' }]));
    const { model } = await run(BOX, { inputsDir: dir, paths });
    const listed = JSON.parse(await readFile(join(paths.inputs, 'files.json'), 'utf8')) as Record<string, { sha256: string; use: string }>;
    expect(sha256(await readFile(join(paths.inputs, 'tick.json')))).toBe(model!.assets['ast_01']!.sha256);
    expect(Object.fromEntries(Object.entries(listed).map(([f, r]) => [f, r.use]))).toEqual({ 'home.png': 'picture', 'manifest.json': 'other', 'taste.md': 'taste', 'tick.json': 'ast_01' });
    expect(model!.look.character.must_hold).toContain('Large photos.');
    expect(model!.look.character.must_not).toContain('Grey text on grey.');
    expect(canonicalJson((await run(BOX, { paths })).model)).toBe(canonicalJson(model));
  });

  it('only an asset that may ship reaches the model', async () => {
    const dir = await mkdtemp(join(temp, 'inputs-'));
    await writeFile(join(dir, 'tick.json'), '{}');
    const row = { file: 'tick.json', kind: 'lottie', title: 'tick', licence: 'own' };
    await writeFile(join(dir, 'manifest.json'), JSON.stringify([{ id: 'ast_01', ...row, may_ship: 'yes' }, { id: 'ast_02', ...row, may_ship: 'unknown' }]));
    const { model, report } = await run(BOX, { inputsDir: dir, paths: buildPaths(temp, 'one-asset') });
    expect(Object.keys(model!.assets)).toEqual(['ast_01']);
    expect(report.warnings.find((w) => w.id === 'assets')?.places).toEqual(['ast_02 tick: may_ship is unknown']);
  });

  it('gives every app with main places a drawing for the top of each, named by their routes', async () => {
    const { model } = (await run(BOX)) as { model: AppModel };
    const main = [...new Set(Object.values(model.look.navigation.places).flat())].sort();
    expect(main.length).toBeGreaterThan(1);
    expect(model.components['TopArt']).toMatchObject({ used_on: main, states: main.map((id) => model.screens[id]!.name), by: 'harness' });
  });
});
