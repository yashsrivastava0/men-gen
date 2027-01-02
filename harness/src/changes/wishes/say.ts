/** Plain sentences for the app's owner. No internal name ever appears here. */
import type { AppModel, ImpactReport } from '../../contracts/index.ts';

export const LEAVE_IT = 'Leave it as it is';
export const KEEP_IT = 'Do it, and keep what I entered';
export const DELETE_IT = 'Do it, and delete what I entered for good';
const titles = (model: AppModel, ids: string[]) => ids.map((id) => model.screens[id]?.title).filter((t): t is string => !!t);
const join = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const short = (names: string[]) => (names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : join(names));

export function touches(model: AppModel, understanding: string, impact: ImpactReport): string {
  const names = titles(model, impact.screens.map((s) => s.id));
  const also = names.length ? ` This touches ${short(names)}.` : '';
  const gone = titles(model, impact.removed);
  return `${understanding.replace(/([^.!?])$/, '$1.')}${also}${gone.length ? ` ${join(gone)} will be gone.` : ''}`;
}

export const againstRules = (model: AppModel, rules: string[]) => `This goes against a rule your plan wrote down: ${rules.map((r) => `“${model.rules[r]?.text ?? ''}”`).join(' ')}`;
export const removes = (model: AppModel, ids: string[]) => `This takes ${join(titles(model, ids))} out of the app. Your entries are kept.`;
export const loses = (model: AppModel, what: string[]) => {
  const names = what.map((w) => {
    const [thing, field] = w.split('.') as [string, string | undefined];
    const label = model.things[thing]?.label || thing;
    return field ? `“${field.replaceAll('_', ' ')}” of ${label}` : label;
  });
  return `This takes ${join(names)} out of the app. You may have entered something there. If you keep it, it can come back later; deleting cannot be undone.`;
};
export const tooBig = 'I can add this only after my planning step has written it, because it needs its own plan first. I will keep it for later.';
export const BUILD_IT = 'Yes, build it';
export const NOT_NOW = 'Keep it for later';
/** The short plan of a big new piece, as its owner reads it before anything is built: what is added, from the model. */
export function specText(before: AppModel, after: AppModel, understanding: string): string {
  const added = <T>(a: Record<string, T>, b: Record<string, T>): [string, T][] => Object.entries(b).filter(([id]) => !a[id]);
  const screens = added(before.screens, after.screens).map(([, s]) => `- New screen “${s.title}”: ${s.job}`);
  const things = added(before.things, after.things).map(([name, t]) => `- New data: ${t.label || name}, with ${short(Object.keys(t.fields).filter((f) => f !== 'id').map((f) => f.replaceAll('_', ' ')))}`);
  const fields = Object.entries(before.things).flatMap(([name, t]) => added(t.fields, after.things[name]?.fields ?? {}).map(([f]) => `- ${t.label || name} also keeps: ${f.replaceAll('_', ' ')}`));
  const buttons = Object.values(before.screens).flatMap((s) => added(s.actions, after.screens[s.id]?.actions ?? {}).map(([, a]) => `- New button “${after.words[after.app.languages[0] ?? 'en']?.[a.word]?.text ?? a.does}” on “${s.title}”`));
  const rules = added(before.rules, after.rules).map(([, r]) => `- New rule: ${r.text}`);
  return [`${understanding.replace(/([^.!?])$/, '$1.')} This is more than a small change, so here is the plan first:`, ...screens, ...things, ...fields, ...buttons, ...rules, 'It takes longer and costs more than a small change. Shall I build it?'].join('\n');
}
export const keptForLater = 'I kept it for later.';
export const noPlan = 'I could not write a plan for it that your app can take.';
export const notPossible = (instead: string) => `I cannot add this now. ${instead}`.trim();
/** No test proves a look, so that is said and the user decides (design 8.5). */
export const doneText = (understanding: string, version: string, proven: string, look = false) => {
  const how = look ? `No test proves a look. ${proven === 'measured' ? 'I compared before and after and it changed' : 'I could not show by pictures that it changed'}, so have a look, then keep it or undo it.`
    : `${proven === 'test' ? 'Tests prove it.' : 'No test proves this one, so please have a look.'} You can undo it.`;
  return `${version} is ready. ${understanding.replace(/([^.!?])$/, '$1.')} ${how}`;
};
export const stillEmpty = (names: string[]) => ` ${join(names)} ${names.length > 1 ? 'are' : 'is'} not built yet, so this change does not show there.`;
export const heldText = (why: string) => `This change is on hold and your app is as it was. ${why} You can try again or drop it.`;
