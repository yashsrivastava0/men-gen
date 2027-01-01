/** Notes about shared changes, and the handover to a fresh conversation. Written by code, never by a model (design 6.8, 6.9). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SharedNote, TaskRecord } from '../contracts/index.ts';
import { redact } from '../core/index.ts';
import { clean, line, oneLine } from './text.ts';

export function noteText(note: SharedNote): string {
  return clean([
    'Message from the build system.', `Shared change, revision ${note.revision}.`,
    oneLine(note.what), ...line('Replaces', note.replaces, '  '), ...line('How', note.how, '  '),
    ...line('Files', [...note.files].sort().join(', '), '  '), 'Your copy holds this revision. Your own files were not touched.',
  ].join('\n'));
}

export async function handoverText(task: TaskRecord, o: { appDir: string; lastResults: string[] }): Promise<string> {
  const files = await Promise.all([...task.files].sort((a, b) => (a.path < b.path ? -1 : 1)).map(async (f) => {
    if (f.action === 'delete') return `${f.path} (deleted)`;
    const text = await readFile(join(o.appDir, f.path), 'utf8').catch(() => null);
    return text === null ? `${f.path} (missing)` : `${f.path} (${text.split('\n').length} lines)`;
  }));
  const tries = Object.keys(task.tries).sort().map((f) => `${f}: ${task.tries[f]} used`);
  const notes = task.outcome?.notes;
  const short = (all: string[]) => all.map((r) => redact(r).replaceAll(`${o.appDir}/`, '').trim()).filter(Boolean);
  const last = short(o.lastResults);
  const looked = short((task.brief['looked'] as string[] | undefined) ?? []);
  return clean([
    `HANDOVER  ${task.screen ?? task.area ?? task.role} ${task.title}, conversation ${task.conversations.length + 1} of this task.`,
    'Go on from here. Your files stand as the earlier conversation left them: do not read or write again what stands; open a file only to change it. When nothing is left to do, call done.',
    `FILES   ${files.join(', ') || 'none written yet'}`, ...line('TRIES', tries.join('; ')), `SHARED  revision ${task.seen_revision}`,
    ...(looked.length ? ['ALREADY LOOKED AT (open one again only when you need its words)', ...looked] : []),
    ...(last.length ? ['LAST RESULTS', ...last] : ['LAST RESULTS  none']),
    ...(notes ? ['FROM done', ...line('summary', notes.summary), ...line('decisions', notes.decisions.join('; ')), ...line('assumptions', notes.assumptions.join('; ')),
      ...line('exceptions', notes.exceptions.map((e) => `${e.rule} (${e.request_id})`).join('; ')), ...line('questions', notes.questions.join('; '))] : ['FROM done  (none: not called)']),
  ].join('\n'));
}
