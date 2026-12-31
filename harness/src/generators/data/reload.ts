/** What the model says about filling, reloading and signing in, as settings of the runtime (contract.ts). Said nowhere: left out. */
import type { AppModel, CallRecord, SharedRecord } from '../../contracts/index.ts';
import { compare, sortedEntries } from '../shared/text.ts';
import { thingBehind } from './fields.ts';

export interface ReloadFacts { filledBy?: string; everyMinutes?: number; reloadAfter?: string[] }

export function reloadFacts(model: AppModel, value: SharedRecord): ReloadFacts {
  const facts: ReloadFacts = {};
  if (!value.reload_on.length) return facts;
  const filledBy = fillerOf(model, value);
  if (filledBy) facts.filledBy = filledBy;
  const minutes = value.reload_on.includes('every') ? /\bevery (?:(\d{1,4}) minutes|minute)\b/i.exec(value.reload_after.join(' ')) : null;
  if (minutes) facts.everyMinutes = Number(minutes[1] ?? 1);
  const after = value.reload_on.includes('call_ok') ? callsNamed(model, value.reload_after) : [];
  if (after.length) facts.reloadAfter = after;
  return facts;
}

/** The one read that needs nothing to be sent and whose answer names every field. Two such reads: the model does not say which. */
function fillerOf(model: AppModel, value: SharedRecord): string {
  const fields = Object.keys(value.fields);
  const fits = sortedEntries(model.calls).filter(([, call]) => call.method === 'GET' && fields.length > 1
    && !Object.values(call.in).some((field) => field.required && !field.of)
    && fields.every((name) => { const field = call.out[name]; return field !== undefined && !field.of && !field.with_error; }));
  return fits.length === 1 ? fits[0]![0] : '';
}

/** The book writes `after “Save my name”: …`: a call by its name, or the calls behind the button with that label. */
function callsNamed(model: AppModel, sentences: string[]): string[] {
  const found = new Set<string>();
  const byLabel = new Map<string, Set<string>>();
  for (const screen of Object.values(model.screens)) for (const action of Object.values(screen.actions)) {
    if (!Object.hasOwn(model.calls, action.call) || !model.calls[action.call]!.writes) continue;
    const label = action.label.trim().toLowerCase();
    byLabel.set(label, (byLabel.get(label) ?? new Set()).add(action.call));
  }
  for (const sentence of sentences) {
    const cause = sentence.split(':')[0]!; // what stands after the colon is what is loaded, not why
    for (const quoted of cause.matchAll(/[“"]([^”"]+)[”"]/g)) for (const call of byLabel.get(quoted[1]!.trim().toLowerCase()) ?? []) found.add(call);
    for (const word of cause.match(/[A-Za-z_]\w*/g) ?? []) if (/[A-Z_]/.test(word.slice(1)) && Object.hasOwn(model.calls, word) && model.calls[word]!.writes) found.add(word);
  }
  return [...found].sort(compare);
}

const TOKEN = /(^|_)(access|refresh|session|id)_?token$/i;

/** The thing a signed-in person is a row of, as `me` names it: its `id`, or a `member_id`, `user_id` … field. */
function personOfMe(model: AppModel): string {
  const fields = model.shared.me?.fields ?? {};
  return fields.id?.refers_to || ['user_id', 'member_id', 'person_id', 'account_id'].map((name) => fields[name]?.refers_to).find(Boolean) || '';
}

/** A write open to everybody whose answer names the person. One that is given a token only renews a sign-in. */
export function signsIn(model: AppModel, call: CallRecord): boolean {
  if (call.sign_in || !call.writes || Object.keys(call.in).some((name) => TOKEN.test(name))) return false;
  const person = personOfMe(model);
  return Object.entries(call.out).some(([name, field]) => {
    if (field.of || field.with_error || field.many || (field.type !== 'id' && field.type !== 'reference') || !field.ref.endsWith('.id')) return false;
    return name === 'user_id' || (person !== '' && thingBehind(model, field.ref) === person);
  });
}
