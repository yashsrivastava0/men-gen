/** What a screen worker would otherwise go and find: the wiring, the nearest finished screen, its know-how, the data it will see, its files. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, ScreenModel, TaskRecord } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
import type { ContextDeps } from './index.ts';
import { fence, oneLine, tokensOf } from './text.ts';
import { callsOf } from './used.ts';
import { wiring } from './wiring.ts';

const STAND_IN = /^export const isStub = true;/m;
const EXAMPLE_ROOM = 5000;
const FILES_ROOM = 9000;
const DEMO_ROOM = 500;

const hasList = (model: AppModel, s: ScreenModel) => callsOf(model, s).some((c) => Object.values(model.calls[c]!.out).some((f) => f.many && !f.of)
  && Object.values(s.parts).some((p) => p.sources.some((x) => x.startsWith(`${c}.`) && model.calls[c]!.out[x.split('.')[1]!]?.many)));

/** Know-how that only some screens need: pasted for those, not for all. */
function knowHow(model: AppModel, s: ScreenModel): string[] {
  const shows = callsOf(model, s).flatMap((c) => Object.values(model.calls[c]!.out));
  return [
    Object.keys(s.inputs).length ? 'forms' : '', hasList(model, s) ? 'lists' : '',
    shows.some((f) => f.type === 'picture') || Object.values(s.inputs).some((i) => /picture|photo/i.test(i.type)) ? 'pictures' : '',
    Object.values(model.phone).some((p) => p.screens.includes(s.id)) ? 'phone-abilities' : '',
  ].filter(Boolean);
}

/** The files of a screen that are real work: [path, text], Screen.tsx first. Nothing for a stand-in made by code. */
async function written(appDir: string, id: string): Promise<[string, string][]> {
  const folder = `frontend/screens/${id}`;
  const files = (await listFiles(join(appDir, folder)).catch(() => [])).filter((f) => /\.tsx?$/.test(f)).sort((a, b) => Number(b === 'Screen.tsx') - Number(a === 'Screen.tsx') || a.localeCompare(b));
  const all = await Promise.all(files.map(async (f): Promise<[string, string]> => [`${folder}/${f}`, await readFile(join(appDir, folder, f), 'utf8')]));
  return STAND_IN.test(all[0]?.[1] ?? '') ? [] : all;
}

/** Whole files while there is room, the rest by name: half a file teaches a wrong form. */
function files(all: [string, string][], room: number): string {
  const left: string[] = [];
  const out: string[] = [];
  for (const [path, text] of all) {
    room -= tokensOf(text);
    if (room < 0) left.push(path); else out.push(`--- ${path}\n${text.trimEnd()}`);
  }
  return [...out, ...(left.length ? [`Also there, open with read if you need them: ${left.join(', ')}`] : [])].join('\n');
}

/** The approved example screen that is most like this one. One whole file says more than two cut ones. */
async function nearest(model: AppModel, appDir: string, s: ScreenModel): Promise<string> {
  const like = (o: ScreenModel) => Number(o.kind === s.kind) * 2 + Number(hasList(model, o) === hasList(model, s)) * 2
    + Number(!!Object.keys(o.inputs).length === !!Object.keys(s.inputs).length) * 2 + Number(o.group === s.group);
  const order = model.examples.filter((id) => id !== s.id && model.screens[id]).sort((a, b) => like(model.screens[b]!) - like(model.screens[a]!) || a.localeCompare(b));
  for (const id of order) {
    const found = await written(appDir, id);
    if (found.length) return `# An approved screen of this app: ${id} "${model.screens[id]!.title}"\nIt shows how code is written here, which kit parts lead and how things are spaced. Your layout comes from your sheet.\n${files(found, EXAMPLE_ROOM)}`;
  }
  return '';
}

/** One row of each thing its calls answer with, and the longest texts: what stands on the page when it is looked at. */
function demo(model: AppModel, s: ScreenModel): string {
  const things = [...new Set(callsOf(model, s).flatMap((c) => Object.values(model.calls[c]!.out)).map((f) => f.ref.split('.')[0]!).filter((t) => model.things[t]))].sort();
  let room = DEMO_ROOM;
  const lines = things.flatMap((thing) => {
    const rows = model.demo.rows.filter((r) => r.thing === thing);
    const one = rows.find((r) => r.set === 'typical') ?? rows[0];
    if (!one) return [];
    const longest = Object.keys(one.values).flatMap((field) => {
      const text = rows.map((r) => r.values[field]).filter((v): v is string => typeof v === 'string' && v.includes(' ')).sort((a, b) => b.length - a.length)[0];
      return text && text !== one.values[field] ? [`${field} up to "${oneLine(text).slice(0, 90)}"`] : [];
    });
    const line = `- ${thing}: ${JSON.stringify(one.values)}${longest.length ? `; ${longest.join(', ')}` : ''}`;
    room -= tokensOf(line);
    return room < 0 ? [] : [line];
  });
  return lines.length ? `# The demo data you will see (never type it into the code)\n${fence('the build book', 'demo rows', lines.join('\n'))}` : '';
}

/** For the worker that builds the screen: everything its first write needs. */
export async function forScreen(deps: Pick<ContextDeps, 'skills'>, task: TaskRecord, model: AppModel, appDir: string): Promise<string[]> {
  const s = task.screen ? model.screens[task.screen] : undefined;
  if (!s || (task.role !== 'screen' && task.role !== 'example')) return [];
  const own = await written(appDir, s.id);
  const skills = await Promise.all(knowHow(model, s).map((name) => deps.skills.load(name)));
  return [
    own.length ? `# Your files as they stand now: change what your task asks, keep the rest\n${files(own, FILES_ROOM)}`
      : `# Start from this\nWorked out from the sheet by code. Where it says TODO the book gives no plain source: fill it in. frontend/screens/${s.id}/Screen.tsx is a stand-in: write it whole, without reading it.\n${wiring(model, s.id)}`,
    await nearest(model, appDir, s), demo(model, s), ...skills.map((k) => `# Know-how for this screen: ${k.name}\n${k.text}`),
  ].filter(Boolean);
}

/** For the worker that repairs: the files its faults are in, so that it does not start by opening them. `said`: its faults and findings, which name files and parts. */
export async function forFixer(task: TaskRecord, appDir: string, lease: string[], said = ''): Promise<string[]> {
  if (task.role !== 'fixer') return [];
  const all: [string, string][] = [];
  for (const path of [...lease].sort()) {
    const folder = path.replace(/\/$/, '');
    const found = /\.\w+$/.test(folder) ? [folder] : (await listFiles(join(appDir, folder)).catch(() => [])).filter((f) => /\.tsx?$/.test(f)).map((f) => `${folder}/${f}`);
    for (const file of found) { const text = await readFile(join(appDir, file), 'utf8').catch(() => null); if (text !== null) all.push([file, text]); }
  }
  // of a wide lease (the whole kit) only the files that are named
  const words = new Set(said.match(/\w+/g));
  const wide = all.length > 12;
  const shown = wide ? all.filter(([file]) => words.has(file.split('/').at(-1)!.replace(/\.\w+$/, ''))) : all;
  return shown.length ? [`# The files you may repair, as they stand now (no need to read them again)\n${wide ? 'Those the report names; the others of the folder are fine as they are.\n' : ''}${files(shown, FILES_ROOM)}`] : [];
}
