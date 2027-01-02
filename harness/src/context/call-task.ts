/** What the writer of an area of calls would otherwise open one by one: what its calls take and answer, its tables, and who is signed in. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, TaskRecord } from '../contracts/index.ts';
import { personThing } from '../core/index.ts';
import { areaCalls, thingsOf } from './test-task.ts';
import { tokensOf } from './text.ts';

const ROOM = 7000;

/** The types of a generated file, without its head and without the settings the runtime reads. */
const typesOf = (source: string): string => source.split(/^export const calls\b/m)[0]!
  .replace(/^\/\/ GENERATED.*\n/, '').replace(/^import type .*\n/gm, '').replace(/^export type \w+Id = .*\n/gm, '').trim();

/** `me` in words: of which thing its ID is, and what gives the role when the thing itself does not. */
export function whoIsSignedIn(model: AppModel): string {
  const person = personThing(model);
  if (!person || !Object.values(model.calls).some((call) => call.sign_in)) return '';
  const roles = Object.values(model.roles).map((role) => role.name);
  const flags = Object.keys(model.things[person]!.fields).filter((name) => model.things[person]!.fields[name]!.type === 'yes_no' && roles.some((role) => name.replaceAll('_', '').toLowerCase().includes(role.replace(/\W/g, '').toLowerCase())));
  return [
    `Who is signed in: a ${person}. \`me.userId\` is the ID of that ${person} row, so \`await tx.get('${person}', me.userId)\` is the row itself; \`world.as('<id>')\` in a test takes the same ID.`,
    roles.length > 1 && !roles.includes(person) && flags.length ? `\`me.role\` is one of ${roles.join(', ')}, read from ${flags.join(', ')} of the row.` : '',
    'The server has answered signed_out and not_allowed (by the roles of the call) before a handler runs: a handler checks only whose row it is.',
  ].filter(Boolean).join(' ');
}

export async function forCalls(task: TaskRecord, model: AppModel, appDir: string): Promise<string[]> {
  const calls = task.role === 'calls' ? areaCalls(model, task) : [];
  if (!calls.length) return [];
  const person = personThing(model);
  const files = [`calls/${model.calls[calls[0]!]!.area}.ts`, ...[...new Set([...thingsOf(model, calls), ...(person ? [person] : [])])].sort().map((thing) => `types/${thing}.ts`)];
  let room = ROOM;
  const shown: string[] = [];
  for (const file of files) {
    const text = typesOf(await readFile(join(appDir, 'shared/generated', file), 'utf8').catch(() => ''));
    room -= tokensOf(text);
    if (text && room >= 0) shown.push(`--- shared/generated/${file}\n${text}`);
  }
  return [whoIsSignedIn(model), shown.length ? ['# What these calls take and answer, and the rows they work with (no need to open these files)', ...shown].join('\n') : ''].filter(Boolean);
}
