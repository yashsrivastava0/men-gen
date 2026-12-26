/** Looks at the model after all operations of one call: shape, references, names. Only what this call broke counts. */
import type { AppModel } from '../../contracts/index.ts';
import { checkModel } from '../check.ts';
import { jumpsOf } from '../groups.ts';
import { referencesOf, targetExists } from '../references.ts';
import { modelSchema } from '../schema.ts';
import { refuse, same, type Draft } from './draft.ts';

export function judge(before: AppModel, draft: Draft, last: number): void {
  const after = draft.model;
  const exists = targetExists(after);
  const users = new Map<string, Set<string>>();
  for (const ref of referencesOf(after)) {
    const gone = [ref.to, ref.to.split('.').slice(0, 2).join('.'), ref.to.split('.')[0]!].find((id) => draft.dropped.has(id));
    if (gone && !exists(ref)) users.set(gone, (users.get(gone) ?? new Set<string>()).add(`${ref.from} (${ref.at})`));
  }
  for (const [gone, from] of users) {
    draft.index = draft.dropped.get(gone)!;
    refuse('in_use', `${gone.replace('|', ': ')} is still used by ${[...from].slice(0, 20).join(', ')}${from.size > 20 ? ` and ${from.size - 20} more` : ''}. Change those in the same call, then remove it.`);
  }
  draft.index = last;
  const shape = modelSchema.safeParse(after);
  if (!shape.success) refuse('bad_args', `The model would have a wrong shape: ${shape.error.issues.slice(0, 3).map((i) => `${i.path.map(String).join('.')}: ${i.message}`).join('; ')}`);
  const old = new Set(checkModel(before).map((f) => f.why));
  const fresh = checkModel(after).filter((f) => !old.has(f.why));
  if (fresh.length) refuse('broken_reference', fresh.slice(0, 5).map((f) => f.why).join(' '));
  const opened = new Set([...Object.values(after.screens).flatMap(jumpsOf), ...Object.values(after.roles).flatMap((r) => [r.first_screen ?? '', ...r.main_places])]);
  for (const [id, scr] of Object.entries(after.screens)) {
    if (!before.screens[id] && !opened.has(id) && !scr.from_outside.length) draft.warn(`Nothing opens ${id} yet. Add a button that leads to it before the change is judged.`);
  }
}

/** A changed button or part whose test lines were not touched: a stale line would fail a correct screen. */
export function staleTests(before: AppModel, draft: Draft): string[] {
  const out: string[] = [];
  for (const [id, scr] of Object.entries(draft.model.screens)) {
    const old = before.screens[id];
    if (!old || !Object.keys(scr.tests).length || !same(old.tests, scr.tests)) continue;
    const changed = [...Object.keys(scr.parts), ...Object.keys(scr.actions)].filter((e) => {
      const was = old.parts[e] ?? old.actions[e];
      return was && !same(was, scr.parts[e] ?? scr.actions[e]);
    });
    if (changed.length) out.push(`${changed.join(', ')} changed, but no test line of ${id} did. Replace the lines that say the old way.`);
  }
  return out;
}
