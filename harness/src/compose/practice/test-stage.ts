/** The demo person of a screen's tests, and for each value the screen needs a row that this person may see. */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { needsOf } from '../../generators/app/routes.ts';
import { placesOf } from './once.ts';
import { demoSets } from './once.ts';
import { personThing, scopeOf, stateField } from './sense.ts';

export interface Row { thing: string; values: Record<string, unknown> }
export type Pick = (thing: string, not?: string | null) => Row | undefined;
export interface Stage { user: string | null; pick: Pick; values: Record<string, unknown> }

export const needsOfScreen = (model: AppModel, id: string) => needsOf(placesOf(model).find((p) => p.screen.id === id)!);

export function stage(model: AppModel, s: ScreenModel): Stage {
  const rows: Row[] = demoSets(model).sets.typical;
  const person = personThing(model);
  const roles = s.who.map((r) => model.roles[r]?.name.toLowerCase());
  const people = rows.filter((r) => r.thing === person);
  const who = people.find((r) => Object.values(r.values).some((v) => typeof v === 'string' && roles.includes(v.toLowerCase()))) ?? people[0];
  const pick: Pick = (thing, not = null) => {
    const record = model.things[thing];
    if (!record) return undefined;
    const scope = scopeOf(model, thing);
    const state = stateField(record);
    return rows.find((r) => r.thing === thing && (!scope || !who || r.values[scope.field] === (scope.mine ? who.values[scope.mine] : who.values['id']))
      && (!state || !/^(deleted|removed|gone)$/.test(String(r.values[state]))) && (!state || !not || r.values[state] !== not));
  };
  const values: Record<string, unknown> = {};
  for (const need of needsOfScreen(model, s.id)) {
    if (!need.required) continue;
    const thing = Object.keys(model.things).sort().find((t) => need.name.replace(/_?id$/, '') === t.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase());
    values[need.name] = (thing ? pick(thing)?.values['id'] : undefined) ?? '';
  }
  return { user: s.sign_in === 'not_needed' ? null : String(who?.values['id'] ?? '') || null, pick, values };
}
