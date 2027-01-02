/** Block 5: this one task. The sheet, news since the blocks were made, what the caller hands over (design 6.3). */
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { AppModel, BuildPaths, FaultRecord, Finding, RoleDefinition, SharedNote, TaskRecord } from '../contracts/index.ts';
import { listFiles, redact } from '../core/index.ts';
import { noteText } from './notes.ts';
import { renderSheet } from './sheet/index.ts';
import type { SheetReader } from './sheet/index.ts';
import { callText, ruleText } from './records.ts';
import { areaCalls, callTests } from './test-task.ts';
import { clean, cut, fence, line, oneLine, tokensOf } from './text.ts';

const READER: Partial<Record<TaskRecord['role'], SheetReader>> = { screen: 'screen', example: 'screen', 'test-writer': 'test-writer', reviewer: 'reviewer' };
const SHEETS_ROOM = 24_000;
/** Jobs that fill files which already stand: they are shown, so no turn is spent finding and opening them. */
const SHOWN = new Set(['rules', 'calls', 'data']);
const SHOWN_ROOM = 3000;
const BRIEF_ROOM = 8000;
/** Keys of the brief that steer the harness and say nothing to a worker, or that stand elsewhere (`handover`). */
const OURS = new Set([
  'paths', 'not_run', 'try3', 'strong', 'stop_first', 'replay', 'handover', 'looked', 'untold', 'key', 'started_at', 'used_before', 'handovers',
  'not_by', 'areas', 'blocked_by', 'give_up', 'placeholder', 'by_user', 'by_code', 'let_go', 'hand_in', 'stage', 'unrun', 'backup', 'calls_area',
  'own', 'kept', 'last_tests', 'gate_saw', 'as_is', 'open_tests', 'left_open', 'neighbour',
]);

/** Names only: what is in a state stays with the test writer (PLAN gap 9). */
async function stateNames(paths: BuildPaths, screen: string): Promise<string[]> {
  const files = await listFiles(join(paths.live, 'tests', screen, 'states'));
  return ['typical', 'full', 'broken', 'empty', ...files.filter((f) => f.endsWith('.json')).map((f) => basename(f, '.json'))];
}

const idsIn = (value: unknown): string[] => (Array.isArray(value) ? (value as string[]) : []);

const LOG_LINES = 10;
/** What the fault report adds to the record's own fields: log lines, the picture's place, the last change, the tries before. */
async function reportTails(paths: BuildPaths, ids: string[]): Promise<Map<string, string[]>> {
  return new Map(await Promise.all(ids.map(async (id): Promise<[string, string[]]> => {
    const lines = (await readFile(join(paths.logs, 'faults', `${id}.md`), 'utf8').catch(() => '')).split('\n');
    const from = lines.findIndex((l) => l.startsWith('log:'));
    if (from < 0) return [id, []];
    const rest = lines.slice(from + 1).filter((l) => l && !l.startsWith('sorted as:'));
    const log = rest.filter((l) => l.startsWith('  ')).slice(-LOG_LINES);
    return [id, [lines[from]!, ...log, ...rest.filter((l) => !l.startsWith('  '))]];
  })));
}

/** The faults the task names or has spent tries on, and the review's findings, in words (design 6.3, 7.17). `said`: brief keys no longer needed. */
function wrong(task: TaskRecord, faults: FaultRecord[], findings: Finding[], appDir: string, reports: ReadonlyMap<string, string[]>): { text: string[]; said: Set<string> } {
  const named = idsIn(task.brief.faults);
  const mine = [
    ...faults.filter((f) => named.includes(f.id)),
    ...faults.filter((f) => !named.includes(f.id) && task.tries[f.id] !== undefined && f.status === 'open'),
  ];
  const seen = findings.filter((f) => idsIn(task.brief.findings).includes(f.id));
  const said = new Set((['faults', 'findings'] as const).filter((k) => idsIn(task.brief[k]).every((id) => (k === 'faults' ? mine : seen).some((r) => r.id === id))));
  const part = (title: string, about: string, rows: string[]): string[] =>
    rows.length ? [`# ${title}\n${fence('the build system', about, cut(redact(rows.join('\n')).replaceAll(`${appDir}/`, ''), BRIEF_ROOM, 'ask with read and grep'))}`] : [];
  return {
    said,
    text: [
      ...part('What is wrong', 'faults', mine.flatMap((f) => [
        `- ${f.id}: ${[f.check, f.screen && `on ${f.screen}`, f.file, f.symbol].filter(Boolean).join(', ')}`,
        ...line('problem', f.message, '    '), ...line('expected', f.expected ?? '', '    '), ...line('got', f.got ?? '', '    '),
        ...line('book lines', f.book_lines.join(', '), '    '), ...line('sorted as', f.sorted_as === 'unsorted' ? '' : f.sorted_as, '    '),
        ...line('tries of this task on it', String(task.tries[f.id] ?? ''), '    '), ...line('no longer open', f.status === 'open' || task.brief.left_open ? '' : f.status, '    '),
        ...(reports.get(f.id) ?? []).map((l) => `    ${l}`),
      ])),
      ...part('What the review found', 'findings', seen.flatMap((f) => [
        `- ${f.id} (${f.weight}): ${f.screen}${f.where ? `, ${f.where}` : ''}`, ...line('asked', f.question, '    '), ...line('seen', f.note, '    '),
      ])),
    ],
  };
}

function brief(task: TaskRecord, appDir: string, said: ReadonlySet<string>): string[] {
  return Object.keys(task.brief).sort().filter((k) => !OURS.has(k) && !said.has(k)).map((key) => {
    const value = task.brief[key];
    const text = redact(typeof value === 'string' ? value : JSON.stringify(value, null, 1)).replaceAll(`${appDir}/`, '');
    return `# ${key.replaceAll('_', ' ')}\n${fence(key === 'wish' ? 'the user' : 'the build system', key, cut(text, BRIEF_ROOM, 'ask with read and grep'))}`;
  });
}

function sheets(model: AppModel, task: TaskRecord): string[] {
  const reader = READER[task.role];
  if (!reader) return [];
  let room = SHEETS_ROOM;
  return (task.screen ? [task.screen] : [...task.screens].sort()).filter((id) => model.screens[id]).map((id) => {
    const text = renderSheet(model, id, reader);
    room -= tokensOf(text);
    if (room < 0 && !task.screen) return `${id} ${model.screens[id]!.title}: ${model.screens[id]!.job}`;
    return fence('the build book', `sheet of ${id}`, text);
  });
}

function areaRecords(model: AppModel, task: TaskRecord): string[] {
  if (task.role !== 'test-writer' || !task.area) return [];
  const area = task.area.replace(/^calls\//, '');
  const calls = Object.keys(model.calls).sort().filter((c) => model.calls[c]!.area === area).flatMap((c) => callText(model, c));
  const rules = area === 'rules' ? Object.keys(model.rules).sort().flatMap((r) => ruleText(model, r)) : [];
  return calls.length + rules.length ? [fence('the build book', area, [...calls, ...rules].join('\n'))] : [];
}

export interface ScreenTests { tests: { id: string; why: string }[]; worlds: { name: string; why: string }[]; rows?: string[] }
type TestsFor = (model: AppModel, screen: string) => ScreenTests;

const AREA_TESTS: Record<string, string> = {
  calls: 'One file of vitest tests for this area, a test for each line here. Each title starts with the ID of its line. A situation the rows of your task do not hold goes into rows of the test itself: a test that looks for it and finds none can never pass, and is sent back.',
  rules: 'One test for each rule that guards money, permission or saved data, with figures worked out by hand. The worked examples of the book have tests made by code already.',
  journeys: 'One test that walks this journey to its "done when", seeding once and carrying the same things through; one more only for a branch that guards money or saved data.',
};

/** What the test writer writes, and no more. A change and a correction have their own words. */
function wanted(model: AppModel, task: TaskRecord, testsFor: TestsFor | undefined): string[] {
  if (task.role !== 'test-writer' || task.change || task.brief.dispute !== undefined || task.brief.answers === true) return [];
  if (task.area) {
    const calls = areaCalls(model, task);
    const about = AREA_TESTS[calls.length ? 'calls' : task.area.split('/')[0]!];
    return about ? [`# What to write, and no more\n${[about, callTests(model, calls)].filter(Boolean).join('\n')}`] : [];
  }
  if (!testsFor) return [];
  return (task.screen ? [task.screen] : [...task.screens].sort()).filter((id) => model.screens[id]).map((id) => {
    const { tests, worlds, rows = [] } = testsFor(model, id);
    return [
      `# What to write for ${id}, and no more`,
      tests.length ? `Tests in tests/${id}/screen.spec.ts:\n${tests.map((t) => `- ${t.id} (${t.why})`).join('\n')}` : 'No line needs a written test: write no screen.spec.ts.',
      worlds.length ? `Starting states in tests/${id}/states/, each opened by this name:\n${worlds.map((w) => `- ${w.name}.json: ${oneLine(w.why)}`).join('\n')}\nA mode that only a touch reaches gets no file: its test starts with ${id}.mode.<name>. <button>.json only for a button that shows in no other world.` : '',
      rows.length ? `A row of the list has no ID of its own. It is named by what is pressed in it: ${rows.map((r) => `phone.id('${r}:<id of the item>')`).join(', ')}.` : '',
    ].filter(Boolean).join('\n');
  });
}

/** A test writer asked about a test that exists: what it may change, and that "it is right" is a full answer. */
function judging(task: TaskRecord): string {
  if (task.role !== 'test-writer' || (task.brief.dispute === undefined && task.brief.answers !== true)) return '';
  const folder = `tests/${task.screen ?? task.area ?? 'journeys'}`;
  const units = /^tests\/(calls|rules)(\/|$)/.test(folder);
  return [
    '# Judging a test that exists',
    'Read the book line, then the test and its starting state. If both are right, change nothing and call done: say in summary why, with the book line. That is a full answer.',
    folder.startsWith('tests/calls/') ? '' : 'If the test is right and only shared/demo/ lacks rows that the book says are there, change nothing and write one line in done.decisions: "starting data missing: <the rows, with their values>". They are then added for it.',
    folder.startsWith('tests/calls/') ? 'The form of an answer is not open: it stands in the line of the call and is made by code. `-> { favourite }` answers { ok: true, value: { favourite: true } }. A test that expects another form can never pass: it is wrong, change it.' : '',
    units ? 'These tests start from the data they name in world.load or startCalls({ base, now, rows }). A test that looks for a situation no demo set holds can never pass: give it that situation in rows, and keep what it expects. Keep every test and its line number.' : `A check named TC-.. is made by code (${folder}/typed.spec.ts) and nobody edits it. What you can change is what it reads: the starting states in ${folder}/states/ (typical.json, <button>.json, <mode>.json, data-*.json). If the states are right and the check still asks for something the book does not say, say exactly that in summary.`,
  ].filter(Boolean).join('\n');
}

/** The files of the job's folders as they stand, when together they are small. */
async function standing(task: TaskRecord, lease: string[], appDir: string): Promise<string[]> {
  if (!SHOWN.has(task.role)) return [];
  const out: string[] = [];
  let room = SHOWN_ROOM;
  for (const folder of [...lease].sort()) {
    for (const file of await listFiles(join(appDir, folder)).catch(() => [])) {
      const path = `${folder.replace(/\/$/, '')}/${file}`;
      const text = await readFile(join(appDir, path), 'utf8');
      room -= tokensOf(text);
      if (room < 0) return out.length ? [...out, 'There are more: open them with read.'] : [];
      out.push(`--- ${path}\n${text.trimEnd()}`);
    }
  }
  return out.length ? ['# The files you fill, as they stand now (no need to read them again)', ...out] : [];
}

/** Faults that joined a task after its worker began, in the words of the task message. */
export async function faultNote(task: TaskRecord, faults: FaultRecord[], appDir: string, paths: BuildPaths): Promise<string> {
  const ids = faults.map((f) => f.id);
  const { text } = wrong({ ...task, tries: {}, brief: { faults: ids } }, faults, [], appDir, await reportTails(paths, ids));
  return clean(['Message from the build system.', 'More is wrong than your task message says. Repair this too before you call `done`.', ...text].join('\n'));
}

export async function taskBlock(o: { task: TaskRecord; role: RoleDefinition; model: AppModel; appDir: string; paths: BuildPaths; notes: SharedNote[]; testsFor?: TestsFor; handover?: string; faults?: FaultRecord[]; findings?: Finding[]; recent?: string; /** what a screen or repair worker starts from (screen-task.ts) */ start?: string[] }): Promise<string> {
  const { task, role } = o;
  const lease = task.lease.length ? task.lease : role.lease(task);
  const states = task.screen && role.tools.includes('look') ? await stateNames(o.paths, task.screen) : [];
  const reports = await reportTails(o.paths, [...new Set([...idsIn(task.brief.faults), ...Object.keys(task.tries)])]);
  const faults = wrong(task, o.faults ?? [], o.findings ?? [], o.appDir, reports);
  return clean([
    `# Your task\n${task.title}`,
    lease.length ? `You may write: ${[...lease].sort().join(', ')}. Nothing else.` : 'You write no files.',
    ...sheets(o.model, task), ...areaRecords(o.model, task), ...wanted(o.model, task, o.testsFor), ...await standing(task, lease, o.appDir), ...(o.start ?? []),
    states.length ? `Starting states you may name in look: ${states.join(', ')}.` : '',
    o.recent ?? '',
    ...faults.text, ...brief(task, o.appDir, faults.said), judging(task),
    o.notes.length ? `# Shared changes since the text above was made\n${o.notes.map(noteText).join('\n')}` : '',
    o.handover ?? '',
  ].filter(Boolean).join('\n\n'));
}
