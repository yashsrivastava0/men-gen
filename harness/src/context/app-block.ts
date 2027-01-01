/** Block 2, the app text: what every worker of every role must know. No task, no path of this machine (design 6.2). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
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

/** Exported signatures of the kit: comments and props, no bodies. Empty until the kit is written. */
async function kitSignatures(appDir: string): Promise<string> {
  const files = (await listFiles(join(appDir, 'frontend/kit'))).filter((f) => f.endsWith('.tsx'));
  const out: string[] = [];
  for (const file of files) {
    const found = signatures(file, await readFile(join(appDir, 'frontend/kit', file), 'utf8'));
    if (found.length) out.push(`${file}\n${found.join('\n')}`);
  }
  return out.join('\n\n');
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

interface Kept { kind?: string; revision?: number; how?: string; wish?: string; understanding?: string; at?: string; undone_by?: string | null }

/**
 * What earlier shared changes decided (the look's use of colour, how the kit is put together, what a call returns), so a
 * later worker keeps to it. The user's wishes come first: they win, and they are the last to be cut.
 */
async function decided(appDir: string): Promise<string> {
  const folder = join(appDir, 'shared/changes');
  const files = (await listFiles(folder)).filter((f) => f.endsWith('.json')).sort();
  const all = await Promise.all(files.map((f) => readFile(join(folder, f), 'utf8').then((t) => JSON.parse(t) as Kept).catch(() => null)));
  const kept = all.filter((n): n is Kept => !!n && !n.undone_by);
  const wished = (n: Kept) => (n.kind === 'user_wish' ? 0 : 1);
  kept.sort((a, b) => wished(a) - wished(b) || (a.revision ?? 0) - (b.revision ?? 0) || (a.at ?? '').localeCompare(b.at ?? ''));
  const said = (n: Kept): string => (n.wish ? `the user asked: ${oneLine(n.wish)} Meant: ${oneLine(n.understanding ?? '')}` : oneLine(n.how ?? ''));
  return kept.map(said).filter(Boolean).map((text) => `- ${text}`).join('\n');
}

export async function appBlock(model: AppModel, appDir: string, fixed: string): Promise<string> {
  const file = (path: string) => readFile(join(appDir, path), 'utf8').catch(() => '');
  const [base, runtime, kit, choices, rules] = await Promise.all([file('frontend/base/api.txt'), file('runtime/api-sheet.txt'), kitSignatures(appDir), decided(appDir), ruleSignatures(appDir)]);
  const components = kit ? [`${names(model.components).join(', ')}: written, their signatures stand under "The kit, as written".`]
    : names(model.components).map((c) => `- ${c}: ${oneLine(model.components[c]!.job)} States: ${model.components[c]!.states.join(', ') || 'one'}.`);
  const book = [
    'THE APP', ...facts(model), '', 'THE LOOK', ...look(model, !!kit), '', 'ROUTES (all there are)', ...routes(model), '',
    'COMPONENTS OF THE KIT', ...components, '',
    'CALLS (? may be missing, [] is a list; after | the failure codes; exact types in shared/generated/calls/<area>.ts)',
    cut(names(model.calls).map((c) => `- ${shortSignature(model, c)}`).join('\n'), ROOM.calls, 'shared/generated/calls/'),
    ...Object.entries(commonErrors(model)).map(([code, when]) => `everywhere ${code}: ${oneLine(when)}`), '',
    'THINGS (the saved data)', cut(names(model.things).map((t) => thingLine(model, t)).join('\n'), ROOM.types, 'shared/generated/types/'),
  ].join('\n');
  return clean([
    fence('the build book', 'the app', book), fixed,
    choices && `# Decided while building this app: keep to it\n${cut(choices, ROOM.decided, 'shared/changes/')}`,
    kit && `# The kit, as written (from '@kit')\n${cut(kit, ROOM.kit, 'frontend/kit/<Name>.tsx')}`,
    rules && `# The rules, as written (from '@rules')\n${cut(rules, ROOM.rules, 'shared/rules/<topic>.ts')}`,
    base && `# Base components (from '@kit')\n${cut(base, ROOM.base, 'frontend/base/api.txt')}`,
    runtime && `# The runtime, every public name\n${cut(runtime, ROOM.runtime, 'runtime/api-sheet.txt')}`,
  ].filter(Boolean).join('\n\n'));
}
