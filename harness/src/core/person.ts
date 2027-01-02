/** Which of an app's things a signed-in person is a row of, by what the app model says. */
import type { AppModel, CallRecord } from '../contracts/index.ts';

const COMMON = /^(user|person|member|customer|account)$/i;
const OWN_ID = /^(user|person|account|member)_id$/;
const TOKEN = /(^|_)(access|refresh|session|id)_?token$/i;
// `signInWithCode`, `userSignUp`, `log-in` say it; `assignInstructor` and `catalogInfo` do not
const SAYS_SO = /(?:(?:^|[-_])(?:sign|log)|Sign|Log)[-_]?(?:[Ii]n|[Uu]p)(?![a-z])|^[Rr]egister$/;

const sortedKeys = (record: object): string[] => Object.keys(record).sort();

/** 'Task.doer.id' -> 'Task' when the thing exists and the path ends in its own ID. */
function idOf(model: AppModel, ref: string): string | null {
  const [thing = '', field = 'id'] = ref.split('.');
  return Object.hasOwn(model.things, thing) && field === 'id' ? thing : null;
}

/** A call that is given a token only renews a sign-in. */
const givenToken = (call: CallRecord): boolean => Object.keys(call.in ?? {}).some((given) => TOKEN.test(given));

/**
 * Whether the book says a call gets the phone in: it is open to everybody, writes, and is given no token. Then it is
 * named sign in or sign up, hands out a token, or its button goes on to a screen only a signed-in person opens.
 * A guest order does none of these.
 */
function letsIn(model: AppModel, name: string): boolean {
  const call = model.calls[name]!;
  if (call.sign_in || !call.writes || givenToken(call)) return false;
  const screens = model.screens ?? {};
  return SAYS_SO.test(name) || SAYS_SO.test(call.path?.split('/').at(-1) ?? '') || Object.keys(call.out).some((given) => TOKEN.test(given))
    || Object.values(screens).some((screen) => Object.values(screen.actions).some((a) => a.call === name && screens[a.leads_to]?.sign_in === 'needed'));
}

/** The rows a call answers with the ID of: the name it answers by, and the thing. */
function answered(model: AppModel, name: string): { as: string; thing: string }[] {
  return Object.entries(model.calls[name]!.out).flatMap(([as, field]) => {
    const row = !field.of && !field.with_error && !field.many && (field.type === 'id' || field.type === 'reference') && field.ref.endsWith('.id');
    const thing = row ? idOf(model, field.ref) : null;
    return thing ? [{ as, thing }] : [];
  });
}

function namesPerson(model: AppModel, name: string): boolean {
  const person = personThing(model);
  return answered(model, name).some((row) => row.as === 'user_id' || row.thing === person);
}

/** A write open to everybody that names the person and gets the phone in. */
export const signsIn = (model: AppModel, name: string): boolean => letsIn(model, name) && namesPerson(model, name);

/** Where the answer of a sign-in names the person, when one name of it clearly does: 'phone_id', 'member.id'. */
export function personIn(model: AppModel, name: string): string | null {
  if (!signsIn(model, name)) return null;
  const person = personThing(model);
  const own = answered(model, name).filter((row) => row.thing === person);
  return own.length === 1 ? own[0]!.as : null;
}

/** No new sign-in; a practice handler still answers it with a person, as it does a sign-in. */
export function renewsSignIn(model: AppModel, name: string): boolean {
  const call = model.calls[name]!;
  return !call.sign_in && call.writes && givenToken(call) && namesPerson(model, name);
}

/**
 * The shared value `me` says it outright when it has an `id`. A book may call that field by the role instead
 * (`member_id`) or keep no `me` at all, so the calls, the roles and the usual names are read after it.
 */
export function personThing(model: AppModel): string | null {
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
  const named = names.find((name) => roles.has(name.toLowerCase())) ?? names.find((name) => COMMON.test(name));
  if (named) return named;
  // an address alone says nothing (an order has one too): it takes a call that gets the phone in and answers that row
  const entered = sortedKeys(model.calls).filter((name) => letsIn(model, name)).flatMap((name) => answered(model, name).map((row) => row.thing));
  return entered.find((name) => Object.values(model.things[name]!.fields).some((f) => /e-?mail|phone_number/.test(f.name))) ?? entered[0] ?? null;
}
