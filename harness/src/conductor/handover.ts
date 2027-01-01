/** What a fresh conversation is told of the one before it, so that it goes on from there and pays for nothing twice (design 6.9). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { TaskRecord } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
import type { Parts } from './parts.ts';

/** The tools whose last answer says where the work stands. */
const TELLING = ['check', 'try', 'look', 'request', 'done'];
const MOST_CHARS = 700;
const SHARED_JOBS = new Set(['rules', 'calls', 'data', 'kit']);

type Row = { message?: { role: string; toolName?: string; content: unknown } };

/** The last answer of each telling tool, in the order they came. */
async function lastAnswers(p: Parts, conversation: string): Promise<string[]> {
  let rows: Row[] = [];
  try {
    rows = (await p.d.state.transcript(conversation).read()) as Row[];
  } catch { /* a lost transcript: the files still say the most */ }
  const last = new Map<string, string>();
  for (const { message: m } of rows) {
    if (m?.role !== 'toolResult' || !m.toolName || !TELLING.includes(m.toolName) || !Array.isArray(m.content)) continue;
    const text = (m.content as { type: string; text?: string }[]).flatMap((c) => (c.type === 'text' && c.text ? [c.text] : [])).join('\n').trim();
    last.delete(m.toolName);
    if (text) last.set(m.toolName, text.length > MOST_CHARS ? `${text.slice(0, MOST_CHARS)} …` : text);
  }
  return [...last].map(([tool, text]) => `${tool}: ${text}`);
}

/** Files of its folders that are still the empty start. */
async function unwritten(p: Parts, task: TaskRecord): Promise<string[]> {
  if (!SHARED_JOBS.has(task.role)) return [];
  const files = (await listFiles(task.copy!)).filter((f) => /\.tsx?$/.test(f) && p.d.state.leases.covers(task.lease, f));
  const empty = await Promise.all(files.map(async (f) => p.d.generators.isStub(await readFile(join(task.copy!, f), 'utf8').catch(() => ''))));
  return files.filter((_, i) => empty[i]);
}

/** `conversation`: the one that ended; '' when the task has written and heard nothing that another worker could use. */
export async function handover(p: Parts, task: TaskRecord, conversation = task.conversations.at(-1)): Promise<string> {
  if (!task.copy) return '';
  const said = conversation ? await lastAnswers(p, conversation) : [];
  const open = await unwritten(p, task);
  if (open.length && task.files.length) said.push(`Still to write: ${open.slice(0, 30).join(', ')}.`);
  return p.d.context.handover(task, { appDir: task.copy, lastResults: said });
}
