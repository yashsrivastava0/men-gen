/** Block 2, the app text: what a worker of this kind must know of the app. No task, no path of this machine (design 6.2). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, RoleName, TaskRecord } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
import { kitLines } from './kit-lines.ts';
import { concerns } from './notes.ts';
import { commonErrors, shortSignature, thingLine } from './records.ts';
import { signatures } from './signatures.ts';
import { clean, cut, fence, line, oneLine } from './text.ts';

const names = (records: Record<string, unknown>) => Object.keys(records).sort();
/** Tokens of the parts that grow with the app (design 6.3); past these the full text is read from its file. */
const ROOM = { calls: 6000, types: 4000, decided: 6000, kit: 8000, base: 6000, runtime: 7000, rules: 3000 };

/** Once the kit is written it carries how its parts look, so the book's description of them is not said again. */
function look(model: AppModel, built: boolean): string[] {
  const l = model.look;
  return [
    ...line('look', `${l.name}: ${l.idea}`), ...line('character', l.character.in_short),
    ...line('must hold', l.character.must_hold.join('; ')), ...line('must not', l.character.must_not.join('; ')),
    ...names(l.colours).map((c) => `colour ${c}: ${oneLine(l.colours[c]!.used_for)}`),
    ...l.fonts.map((f) => `font ${f.role}: ${f.family} ${f.points}/${f.line_height}, weight ${f.weight}. ${oneLine(f.note)}`),
    `corner ${l.corner}, spacing ${l.spacing}. ${oneLine(l.spacing_text)}`,
    ...line('shapes', l.shapes), ...line('depth', l.depth), ...line('icons', l.icons), ...line('pictures', l.pictures),
    ...l.motion.map((m) => `motion ${m.name} (${m.duration_ms} ms, ${m.easing}): ${oneLine(m.what)} ${built ? '' : `${oneLine(m.why)} `}Without motion: ${oneLine(m.without_motion)}`),
    ...names(l.patterns).filter((p) => !(built && l.patterns[p]!.topic === 'component')).map((p) => `pattern ${l.patterns[p]!.name}: ${oneLine(l.patterns[p]!.how)}`),
    ...line('built into the kit, use its parts', built ? names(l.patterns).filter((p) => l.patterns[p]!.topic === 'component').map((p) => l.patterns[p]!.name).join(', ') : ''),
  ];
}

function facts(model: AppModel): string[] {
  const a = model.app;
  return [
    `${a.name}. Languages: ${a.languages.join(', ')}. Currency: ${a.currency ?? 'not decided'}. Country: ${a.country ?? 'not decided'}.`,
    ...a.about.map(oneLine),
    ...names(model.roles).map((r) => `person ${model.roles[r]!.name}: ${model.roles[r]!.who.map(oneLine).join(' ')} First screen ${model.roles[r]!.first_screen ?? 'none'}. Main places: ${model.roles[r]!.main_places.join(', ') || 'none'}.`),
    ...names(model.everywhere).map((e) => `${e} (${model.everywhere[e]!.topic}): ${oneLine(model.everywhere[e]!.text)}`),
  ];
}

const routes = (model: AppModel) => names(model.screens).map((id) => {
  const s = model.screens[id]!;
  const values = s.needs.map((n) => n.name + (n.required ? '' : '?')).join(', ');
  return `- go.${s.name}(${values ? `{ ${values} }` : ''})  ${id} "${s.title}"${s.main ? ', main place' : ''}`;
});

/** The written parts of the kit, one tag with its props each. Empty until a part is written: a stub says nothing. */
async function writtenKit(appDir: string): Promise<{ text: string; names: string[] }> {
  const files = (await listFiles(join(appDir, 'frontend/kit')).catch(() => [])).filter((f) => f.endsWith('.tsx')).sort();
  const found = await Promise.all(files.map(async (file) => ({ name: file.replace(/^.*\/|\.tsx$/g, ''), lines: kitLines(file, await readFile(join(appDir, 'frontend/kit', file), 'utf8')) })));
  const written = found.filter((f) => f.lines.length);
  return { text: written.flatMap((f) => f.lines).join('\n'), names: written.map((f) => f.name) };
}

/** Exported signatures of the written rules, so a screen or a handler need not open them to use them. Stubs say nothing. */
async function ruleSignatures(appDir: string): Promise<string> {
  const folder = join(appDir, 'shared/rules');
  const out: string[] = [];
  for (const file of (await listFiles(folder).catch(() => [])).filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'examples.ts' && !f.includes('.test.')).sort()) {
    const text = await readFile(join(folder, file), 'utf8');
    const found = /^export const isStub = true;/m.test(text) ? [] : signatures(file, text);
    if (found.length) out.push(`${file}\n${found.join('\n')}`);
  }
  return out.join('\n\n');
}

interface Kept { kind?: string; area?: string; files?: string[]; revision?: number; how?: string; wish?: string; understanding?: string; at?: string; undone_by?: string | null }

/**
 * What earlier shared changes decided (the look's use of colour, how the kit is put together, what a call returns), so a
 * later worker keeps to it. The user's wishes come first: they win, and they are the last to be cut.
 */
async function decided(appDir: string, role: RoleName | undefined): Promise<string> {
  const folder = join(appDir, 'shared/changes');
  const files = (await listFiles(folder)).filter((f) => f.endsWith('.json')).sort();
  const all = await Promise.all(files.map((f) => readFile(join(folder, f), 'utf8').then((t) => JSON.parse(t) as Kept).catch(() => null)));
  const kept = all.filter((n): n is Kept => !!n && !n.undone_by && (!role || concerns(n, role)));
  const wished = (n: Kept) => (n.kind === 'user_wish' ? 0 : 1);
  kept.sort((a, b) => wished(a) - wished(b) || (a.revision ?? 0) - (b.revision ?? 0) || (a.at ?? '').localeCompare(b.at ?? ''));
  const said = (n: Kept): string => (n.wish ? `the user asked: ${oneLine(n.wish)} Meant: ${oneLine(n.understanding ?? '')}` : oneLine(n.how ?? ''));
  return kept.map(said).filter(Boolean).map((text) => `- ${text}`).join('\n');
}

/** The part of a list whose headings `at` finds, each with the lines under it. */
const parted = (text: string, at: RegExp): string[] => text.split(at).filter((part) => part.trim());

/** What of the base a screen takes its look from; the rest is named, and found in the file when a screen needs it. */
const BASE_OF_SCREENS = /^(READY PARTS|LAYOUT|PRESS|INPUT|LIST|OVERLAY|STATES|MEDIA|EFFECTS|MOTION)\b/;
function baseFor(audience: Audience, base: string): string {
  if (audience !== 'screen') return base;
  const parts = parted(base, /^(?=[A-Z]{3,}(?: PARTS)?(?: \(|\s{2,}\(|$))/m);
  const rest = parts.filter((p) => !BASE_OF_SCREENS.test(p)).flatMap((p) => [...p.matchAll(/^(?:.*?   )?<([A-Z]\w+)/gm)].map((m) => m[1]!));
  return [...parts.filter((p) => BASE_OF_SCREENS.test(p)).map((p) => p.trimEnd()),
    ...(rest.length ? [`MORE (one grep for the name in frontend/base/api.txt shows its props): ${[...new Set(rest)].join(', ')}`] : [])].join('\n\n');
}

/** Chapters of the runtime sheet by reader; chapter 8 (the phone) only for an app that uses an ability of the phone. */
const CHAPTERS: Partial<Record<Audience, number[]>> = { screen: [3, 4, 5, 6, 7, 8, 9], server: [2, 11, 12], rules: [10], kit: [5, 7] };
function runtimeFor(audience: Audience, sheet: string, model: AppModel): string {
  const wanted = CHAPTERS[audience];
  if (!wanted) return sheet;
  const [chapters = '', added = ''] = sheet.split(/^(?=LIBRARIES THE OWNER ADDED)/m); // no chapter of the runtime: for everybody who writes code
  return [...parted(chapters, /^(?=\d+\. [A-Z])/m).filter((part) => {
    const n = Number(/^(\d+)\. /.exec(part)?.[1] ?? 0);
    return wanted.includes(n) && !(n === 8 && !Object.keys(model.phone).length);
  }), ...(added ? [added] : [])].map((part) => part.trimEnd()).join('\n\n');
}

/** The house rules are written once, in sections that say whom they are for. */
function rulesFor(audience: Audience, fixed: string): string {
  const [everybody = '', ...sections] = fixed.split(/^## for: /m);
  return [everybody.trimEnd(), ...sections.flatMap((section) => {
    const at = section.indexOf('\n');
    return audience === 'all' || section.slice(0, at).split(' ').includes(audience) ? [section.slice(at + 1).trimEnd()] : [];
  })].join('\n');
}

/** Who reads the app text. Each is given what its work touches: a small model loses its way in the rest. */
export type Audience = 'screen' | 'server' | 'rules' | 'rows' | 'tests' | 'kit' | 'look' | 'eyes' | 'all';
const READER: Partial<Record<TaskRecord['role'], Audience>> = {
  screen: 'screen', example: 'screen', calls: 'server', backend: 'server', rules: 'rules', data: 'rows',
  'test-writer': 'tests', kit: 'kit', 'art-director': 'look', reviewer: 'eyes',
};
/** whose notes an audience is told of */
const ROLE_OF: Partial<Record<Audience, RoleName>> = { screen: 'screen', server: 'calls', rules: 'rules', rows: 'data', tests: 'test-writer', kit: 'kit', look: 'art-director', eyes: 'reviewer' };
export function audienceOf(task: TaskRecord): Audience {
  if (task.role !== 'fixer') return READER[task.role] ?? 'all';
  const paths = Array.isArray(task.brief['paths']) ? (task.brief['paths'] as string[]) : [];
  if (paths.every((p) => p.startsWith('frontend/screens/')) && (paths.length || task.screen)) return 'screen';
  return paths.length && paths.every((p) => p.startsWith('shared/calls/')) ? 'server' : 'all';
}

type Topic = 'look' | 'routes' | 'parts' | 'calls' | 'things' | 'decided' | 'kit' | 'rules' | 'base' | 'runtime';
const TOPICS: Record<Audience, Topic[]> = {
  screen: ['look', 'routes', 'parts', 'decided', 'kit', 'rules', 'base', 'runtime'],
  server: ['things', 'decided', 'rules', 'runtime'],
  rules: ['things', 'decided', 'runtime'],
  rows: ['things', 'decided'],
  tests: ['routes', 'calls', 'things', 'decided'],
  kit: ['look', 'decided', 'kit', 'base', 'runtime'],
  look: ['look', 'decided'],
  eyes: ['look', 'routes', 'decided'],
  all: ['look', 'routes', 'parts', 'calls', 'things', 'decided', 'kit', 'rules', 'base', 'runtime'],
};

export async function appBlock(model: AppModel, appDir: string, fixed: string, audience: Audience = 'all'): Promise<string> {
  const file = (path: string) => readFile(join(appDir, path), 'utf8').catch(() => '');
  const has = (topic: Topic) => TOPICS[audience].includes(topic);
  const [base, runtime, kit, choices, rules] = await Promise.all([file('frontend/base/api.txt'), file('runtime/api-sheet.txt'), writtenKit(appDir), decided(appDir, ROLE_OF[audience]), ruleSignatures(appDir)]);
  const open = names(model.components).filter((c) => !kit.names.includes(c));
  const section = (topic: Topic, title: string, lines: string[]): string[] => (has(topic) && lines.length ? ['', title, ...lines] : []);
  const book = [
    'THE APP', ...facts(model),
    ...section('look', 'THE LOOK', look(model, kit.names.length > 0)),
    ...section('routes', 'ROUTES (all there are)', routes(model)),
    ...section('parts', kit.names.length ? 'COMPONENTS OF THE KIT NOT WRITTEN YET' : 'COMPONENTS OF THE KIT', open.map((c) => `- ${c}: ${oneLine(model.components[c]!.job)} States: ${model.components[c]!.states.join(', ') || 'one'}.`)),
    ...section('calls', 'CALLS (? may be missing, [] is a list; after | the failure codes; exact types in shared/generated/calls/<area>.ts)', [
      cut(names(model.calls).map((c) => `- ${shortSignature(model, c)}`).join('\n'), ROOM.calls, 'shared/generated/calls/'),
      ...Object.entries(commonErrors(model)).map(([code, when]) => `everywhere ${code}: ${oneLine(when)}`)]),
    ...section('things', 'THINGS (the saved data)', [cut(names(model.things).map((t) => thingLine(model, t)).join('\n'), ROOM.types, 'shared/generated/types/')]),
  ].join('\n');
  return clean([
    fence('the build book', 'the app', book), rulesFor(audience, fixed),
    has('decided') && choices && `# Decided while building this app: keep to it\n${cut(choices, ROOM.decided, 'shared/changes/')}`,
    has('kit') && kit.text && `# The kit, as written (from '@kit'). Use these first\n${cut(kit.text, ROOM.kit, 'frontend/kit/<Name>.tsx')}`,
    has('rules') && rules && `# The rules, as written (from '@rules')\n${cut(rules, ROOM.rules, 'shared/rules/<topic>.ts')}`,
    has('base') && base && `# Base components (from '@kit')\n${cut(baseFor(audience, base), ROOM.base, 'frontend/base/api.txt')}`,
    has('runtime') && runtime && `# The runtime: every public name you may use\n${cut(runtimeFor(audience, runtime, model), ROOM.runtime, 'runtime/api-sheet.txt')}`,
  ].filter(Boolean).join('\n\n'));
}
