/** The art director: keeps the book's look and makes letters readable where the contrast is too low (design 7.13). */
import type { AppModel, ModelOp, TaskRecord } from '../../contracts/index.ts';
import { signName, signShapes } from '../../core/index.ts';
import { lookProblems, rgb } from '../../generators/app/contrast.ts';
import { answer, type PracticeAnswer } from './types.ts';

const STEPS = 40;
const KEPT = 'PRACTICE.kept';
const KEPT_TEXTS = ['The look of the book is kept as it is.', 'The look of the book is kept as it is, once more.'] as const;

/** The first thing of the app that the icon library has a sign for. */
function iconFor(model: AppModel): string {
  const words = [model.app.name, ...Object.keys(model.things)].flatMap((name) => signName(name).split('-'));
  return words.find((word) => signShapes(word)) ?? 'star';
}

export function artDirector(model: AppModel, task?: TaskRecord): PracticeAnswer {
  const colours = structuredClone(model.look.colours);
  const changed = new Set<string>();
  // each round moves the letters of one unreadable pair to the first shade that can be read, else to black or white
  for (let round = 0; round < STEPS; round += 1) {
    const problem = lookProblems({ colours }).find((p) => p.code === 'contrast' && p.mode && !changed.has(`${p.front}/${p.mode}/${p.back}`));
    if (!problem || !problem.mode) break;
    changed.add(`${problem.front}/${problem.mode}/${problem.back}`);
    colours[problem.front] = { ...colours[problem.front]!, [problem.mode]: readable(colours[problem.front]![problem.mode], colours, problem.front, problem.mode) };
  }
  const roles = [...new Set([...changed].map((c) => c.split('/')[0]!))].filter((role) => JSON.stringify(colours[role]) !== JSON.stringify(model.look.colours[role])).sort();
  // the coloured top and the free bar are not the book's: a practice build shows them, so that every test runs on them too
  const ours = model.look.navigation.kind !== 'none' && !model.look.top ? { top: { style: 'band' as const, pattern: 'tiles' as const, strength: 0.12 }, bar: { form: 'floating' as const, mark: 'pill' as const }, app_icon: iconFor(model) } : {};
  const fixes: ModelOp[] = roles.length
    ? [{ op: 'look.set', why: 'these letters could not be read on their ground', ...ours, colours: Object.fromEntries(roles.map((role) => [role, { light: colours[role]!.light, dark: colours[role]!.dark }])) }]
    : [];
  // an art director must set the look (`done` refuses otherwise): where nothing needs a repair, that it is kept is written into it
  const how = model.look.patterns[KEPT]?.how === KEPT_TEXTS[0] ? KEPT_TEXTS[1] : KEPT_TEXTS[0];
  const keep: ModelOp = { op: 'look.set', why: 'a practice run keeps the look of the book', ...ours, patterns: { [KEPT]: { topic: 'look', name: 'kept', how } } };
  const modelOps: ModelOp[] = task?.model_ops.length ? [] : fixes.length ? fixes : [keep];
  const left = lookProblems({ colours }).map((p) => p.message);
  return answer([], roles.length ? `The look of the book stays; ${roles.join(', ')} can be read now.` : 'The look of the book stays as it is.', {
    decisions: roles.map((role) => `${role} is ${colours[role]!.light} in light and ${colours[role]!.dark} in dark.`),
    questions: left,
  }, modelOps);
}

/** The nearest shade of the same colour, darker or lighter, that can be read on every ground it stands on. */
function readable(colour: string, colours: AppModel['look']['colours'], role: string, mode: 'light' | 'dark'): string {
  const from = rgb(colour);
  if (!from) return colour;
  const worst = (shade: string): number => Math.min(21, ...lookProblems({ colours: { ...colours, [role]: { ...colours[role]!, [mode]: shade } } })
    .filter((p) => p.front === role && p.mode === mode).map((p) => p.ratio ?? 21));
  const shades = Array.from({ length: STEPS }, (_, i) => (i + 1) / STEPS)
    .flatMap((t) => [0, 255].map((to) => `#${from.map((v) => Math.round(v + (to - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase()}`));
  return shades.find((shade) => worst(shade) === 21) ?? [...shades].sort((a, b) => worst(b) - worst(a))[0]!;
}
