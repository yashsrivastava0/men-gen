/** What a change may never do silently: go against a written rule, take a screen out, lose what the user entered (design 8.5). */
import type { AppModel } from '../../contracts/index.ts';
import { canonicalJson } from '../../core/index.ts';
import { againstRules, DELETE_IT, KEEP_IT, LEAVE_IT, loses, removes } from './say.ts';

/** `losses` are "Task.minutes" or "Task", the names the database migration uses. */
export interface Serious { rules: string[]; screens: string[]; losses: string[] }

/** Compared by code from the model before and after; the names of the operations are not trusted. */
export function seriousIn(before: AppModel, after: AppModel): Serious {
  const meaning = (r: AppModel['rules'][string] | undefined) => r && canonicalJson([r.text, r.exceptions, r.figures, r.formula, r.expected]);
  return {
    rules: Object.entries(before.rules).filter(([id, r]) => r.by === 'book' && meaning(r) !== meaning(after.rules[id])).map(([id]) => id),
    screens: Object.keys(before.screens).filter((id) => !after.screens[id]),
    losses: Object.entries(before.things).flatMap(([name, t]) => (after.things[name] ? Object.keys(t.fields).filter((f) => !after.things[name]!.fields[f]).map((f) => `${name}.${f}`) : [name])),
  };
}

export const join = (a: Serious, b: Partial<Serious>): Serious => ({
  rules: [...new Set([...a.rules, ...(b.rules ?? [])])], screens: [...new Set([...a.screens, ...(b.screens ?? [])])], losses: [...new Set([...a.losses, ...(b.losses ?? [])])],
});
export const without = (a: Serious, b: Serious): Serious => ({
  rules: a.rules.filter((x) => !b.rules.includes(x)), screens: a.screens.filter((x) => !b.screens.includes(x)), losses: a.losses.filter((x) => !b.losses.includes(x)),
});
export const NOTHING: Serious = { rules: [], screens: [], losses: [] };

export function questionFor(model: AppModel, s: Serious, extra: { text: string; options: string[] } | null): { text: string; options: string[] } | null {
  const why = [s.rules.length ? againstRules(model, s.rules) : '', s.screens.length ? removes(model, s.screens) : '', s.losses.length ? loses(model, s.losses) : ''].filter(Boolean).join(' ');
  if (!why) return extra;
  if (s.losses.length) return { text: why, options: [KEEP_IT, DELETE_IT, LEAVE_IT] };
  return { text: `${why} ${extra?.text ?? 'Shall I do it?'}`, options: [...(extra?.options ?? ['Yes, change it']).slice(0, 3), LEAVE_IT] };
}
