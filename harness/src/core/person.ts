/** Which of an app's things a signed-in person is a row of, by what the app model says. */
import type { AppModel } from '../contracts/index.ts';

const COMMON = /^(user|person|member|customer|account)$/i;
const OWN_ID = /^(user|person|account|member)_id$/;

const sortedKeys = (record: object): string[] => Object.keys(record).sort();

/** 'Task.doer.id' -> 'Task' when the thing exists and the path ends in its own ID. */
function idOf(model: AppModel, ref: string): string | null {
  const [thing = '', field = 'id'] = ref.split('.');
  return Object.hasOwn(model.things, thing) && field === 'id' ? thing : null;
}

/**
 * The shared value `me` says it outright when it has an `id`. A book may call that field by the role instead
 * (`member_id`) or keep no `me` at all, so the calls, the roles and the usual names are read after it.
 */
export function personThing(model: AppModel, { byContact = true } = {}): string | null {
  const roles = new Set(Object.values(model.roles).map((role) => role.name.toLowerCase()));
  const me = model.shared['me']?.fields ?? {};
  for (const name of ['id', ...sortedKeys(me).filter((n) => OWN_ID.test(n) || roles.has(n.replace(/_id$/, '').toLowerCase()))]) {
    const thing = me[name]?.refers_to;
    if (thing && Object.hasOwn(model.things, thing)) return thing;
  }
  const calls = sortedKeys(model.calls).map((name) => model.calls[name]!);
  for (const call of calls) {
    for (const [name, field] of Object.entries(call.out)) {
      const thing = idOf(model, field.ref);
      if (thing && OWN_ID.test(name.split('.').at(-1)!)) return thing;
    }
  }
  const own = calls.find((call) => call.method === 'GET' && call.path === '/me');
  const mine = own && idOf(model, own.out.id?.ref ?? '');
  if (mine) return mine;
  const names = sortedKeys(model.things);
  return names.find((name) => roles.has(name.toLowerCase()))
    ?? names.find((name) => COMMON.test(name))
    ?? (byContact ? names.find((name) => Object.values(model.things[name]!.fields).some((f) => /e-?mail|phone_number/.test(f.name))) : null) ?? null;
}
