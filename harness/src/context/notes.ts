/** Notes about shared changes, and the handover to a fresh conversation. Written by code, never by a model (design 6.8, 6.9). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RoleName, SharedNote, TaskRecord } from '../contracts/index.ts';
import { redact } from '../core/index.ts';
import { clean, line, oneLine } from './text.ts';

export function noteText(note: SharedNote): string {
  return clean([
    'Message from the build system.', `Shared change, revision ${note.revision}.`,
    oneLine(note.what), ...line('Replaces', note.replaces, '  '), ...line('How', note.how, '  '),
    ...line('Files', [...note.files].sort().join(', '), '  '), 'Your copy holds this revision. Your own files were not touched.',
  ].join('\n'));
}

/** The folders whose change a job feels: it imports from them, or its tests run on them. */
const READS: Partial<Record<RoleName, RegExp>> = {
  kit: /^frontend\/(kit|theme|base)\//, 'art-director': /^frontend\/(kit|theme)\//, reviewer: /^frontend\/(kit|theme)\//,
  screen: /^(frontend\/(kit|theme|base)|shared\/(rules|calls))\//, example: /^(frontend\/(kit|theme|base)|shared\/(rules|calls))\//,
  calls: /^shared\/(rules|calls)\//, backend: /^(backend|shared\/(rules|calls))\//, rules: /^shared\/rules\//, data: /^shared\/demo\//,
  'test-writer': /^shared\/(demo|rules|calls)\//,
};
const DRAWS = new Set<RoleName>(['kit', 'art-director', 'reviewer', 'screen', 'example']);

/**
 * Whether a worker of this kind is told of a shared change. In the first live build the kit worker was sent the whole note on
 * new demo orders, answered it, and paid for it in every later turn. A wish of the user and a change of the book reach everybody.
 */
export function concerns(note: { kind?: string; area?: string; files?: string[] }, role: RoleName): boolean {
  const reads = READS[role];
  if (!reads || note.kind === 'user_wish') return true;
  if (note.files?.length) return note.files.some((f) => reads.test(f) || /^shared\/(model|generated)\//.test(f));
  return note.area === 'look' ? DRAWS.has(role) : true;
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
