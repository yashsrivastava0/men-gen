/** Block 5: this one task. The sheet, news since the blocks were made, what the caller hands over (design 6.3). */
import { basename, join } from 'node:path';
import type { AppModel, BuildPaths, RoleDefinition, SharedNote, TaskRecord } from '../contracts/index.ts';
import { listFiles, redact } from '../core/index.ts';
import { noteText } from './notes.ts';
import { renderSheet } from './sheet/index.ts';
import type { SheetReader } from './sheet/index.ts';
import { callText, ruleText } from './records.ts';
import { clean, cut, fence, tokensOf } from './text.ts';

const READER: Partial<Record<TaskRecord['role'], SheetReader>> = { screen: 'screen', example: 'screen', 'test-writer': 'test-writer', reviewer: 'reviewer' };
const SHEETS_ROOM = 24_000;
const BRIEF_ROOM = 8000;

/** Names only: what is in a state stays with the test writer (PLAN gap 9). */
async function stateNames(paths: BuildPaths, screen: string): Promise<string[]> {
  const files = await listFiles(join(paths.live, 'tests', screen, 'states'));
  return ['typical', 'full', 'broken', 'empty', ...files.filter((f) => f.endsWith('.json')).map((f) => basename(f, '.json'))];
}

function brief(task: TaskRecord, appDir: string): string[] {
  return Object.keys(task.brief).sort().filter((k) => k !== 'paths').map((key) => {
    const value = task.brief[key];
    const text = redact(typeof value === 'string' ? value : JSON.stringify(value, null, 1)).replaceAll(`${appDir}/`, '');
    return `# ${key.replaceAll('_', ' ')}\n${fence(key === 'wish' ? 'the user' : 'the build system', key, cut(text, BRIEF_ROOM, 'ask with read and grep'))}`;
  });
}

function sheets(model: AppModel, task: TaskRecord, inGroup: ReadonlySet<string>): string[] {
  const reader = READER[task.role];
  if (!reader) return [];
  let room = SHEETS_ROOM;
  return (task.screen ? [task.screen] : [...task.screens].sort()).filter((id) => model.screens[id]).map((id) => {
    const text = renderSheet(model, id, reader, inGroup);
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

export async function taskBlock(o: { task: TaskRecord; role: RoleDefinition; model: AppModel; appDir: string; paths: BuildPaths; notes: SharedNote[]; inGroup: ReadonlySet<string>; handover?: string }): Promise<string> {
  const { task, role } = o;
  const lease = task.lease.length ? task.lease : role.lease(task);
  const states = task.screen && role.tools.includes('look') ? await stateNames(o.paths, task.screen) : [];
  return clean([
    `# Your task\n${task.title}`,
    lease.length ? `You may write: ${[...lease].sort().join(', ')}. Nothing else.` : 'You write no files.',
    ...sheets(o.model, task, o.inGroup), ...areaRecords(o.model, task),
    states.length ? `Starting states you may name in look: ${states.join(', ')}.` : '',
    ...brief(task, o.appDir),
    o.notes.length ? `# Shared changes since the text above was made\n${o.notes.map(noteText).join('\n')}` : '',
    o.handover ?? '',
  ].filter(Boolean).join('\n\n'));
}
