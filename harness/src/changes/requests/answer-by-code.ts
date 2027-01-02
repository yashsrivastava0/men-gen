/** A field or a text is a named operation: code checks it and publishes it, no model is called (design 4.11, 2.6). */
import type { AppModel, CallRecord, ModelOp, RequestItem } from '../../contracts/index.ts';
import { list, text } from '../deps.ts';

export type CodeAnswer =
  | { kind: 'already'; say: string }
  | { kind: 'ops'; ops: ModelOp[]; use: string }
  | { kind: 'refused'; say: string };

/** Sign-in codes are kept by the server (template/runtime/server/services/codes.ts): an app has no table for them. */
const CODES = 'The server keeps sign-in codes itself, with their time: send.code({ to, by }) answers { ok, id, digits }, send.codesSent({ to, minutes }) counts what went out, and send.checkCode({ to, code, minutes, tries }) answers \'ok\' | \'wrong\' | \'expired\' | \'too_many\'. Add no thing or field for codes.';

/** A worker that asks for what the fixed runtime already does is told how, at once: no model could add it there. */
export function runtimeAnswer(name: string): string | null {
  if (/^(send\.)?(code|sendCode|checkCode|codesSent)$/.test(name) && name.startsWith('send.')) return CODES;
  if (/^(send\.(mail|sms|push|payment|social|link|file)|later(\.cancel)?)$/.test(name)) {
    return `${name} is part of the fixed runtime, which nobody may change. Use it as "A CALL HANDLER" of the runtime list says.`;
  }
  return null;
}

export function answerByCode(model: AppModel, item: RequestItem): CodeAnswer {
  const d = item.detail ?? {};
  if (item.kind === 'field') {
    const thing = text(d.thing);
    const given = d.field && typeof d.field === 'object' ? (d.field as Record<string, unknown>) : { name: d.field ?? d.name, type: d.type };
    const name = text(given.name);
    const record = model.things[thing];
    if (!record || !name) {
      const forCodes = /code|otp/i.test(`${thing} ${name}`);
      return { kind: 'refused', say: `No thing called "${thing}" in the app. Use one of: ${Object.keys(model.things).join(', ')}.${forCodes ? ` ${CODES}` : ''}` };
    }
    const there = record.fields[name];
    const type = text(given.type) || 'text';
    if (there && there.type !== type && given.type) return { kind: 'refused', say: `${thing}.${name} already exists with the type ${there.type}. Use it as it is.` };
    if (there) return { kind: 'already', say: `${thing}.${name} already exists (${there.type}). Use it.` };
    return {
      kind: 'ops', use: `${thing}.${name} (${type}, may be empty)`,
      ops: [{ op: 'field.add', thing, field: { ...given, name, type, required: false }, why: item.why }],
    };
  }
  const key = text(d.key);
  const main = model.app.languages[0] ?? 'en';
  if (!key) return { kind: 'refused', say: 'A text needs a key. Ask again with detail.key and detail.words.' };
  const there = model.words[main]?.[key];
  if (there) return { kind: 'already', say: `The text ${key} already exists: "${there.text}". Use say('${key}').` };
  const words = d.words && typeof d.words === 'object' && !Array.isArray(d.words) ? (d.words as Record<string, unknown>) : { [main]: text(d.words ?? d.text) || list(d.words)[0] || item.what };
  return { kind: 'ops', use: `say('${key}')`, ops: [{ op: 'word.add', key, text: words, why: item.why }] };
}

/** The signature of a new call, decided by code; the behaviour fixer writes its handler. Null: too little was given. */
export function callSignature(model: AppModel, item: RequestItem): ModelOp | null {
  const d = item.detail ?? {};
  const name = text(d.name);
  if (item.kind !== 'call' || !name || model.calls[name]) return null;
  const input = fieldsOf(d.input ?? d.in);
  const output = fieldsOf(d.output ?? d.out);
  if (!input || !output) return null;
  const reads = /^(list|get|show|find|load|read)/i.test(name);
  const path = text(d.path) || `/${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;
  return { op: 'call.add', name, method: text(d.method) || (reads ? 'GET' : 'POST'), path, does: item.what, in: input, out: output, errors: errorsOf(d.failures ?? d.errors), why: item.why };
}

/** A failure code named in the words of a request: "add the failure code class_started (409, …)". */
const NAMED_CODE = /(?:failure|error|refusal)(?:\s+code)?s?\s+[`'"“(]?([a-z][a-z0-9]*(?:_[a-z0-9]+)+)/gi;

interface Addition { errors: Record<string, { status: number; when: string }>; in: Record<string, unknown>; out: Record<string, unknown> }

/** What a request wants a call that exists to have more: failures, inputs, outputs. Empty records: nothing named. */
export function additionsTo(call: CallRecord, item: RequestItem): Addition {
  const d = item.detail ?? {};
  const status = Number(/\b([45]\d\d)\b/.exec(item.what)?.[1] ?? 409);
  const given = d.errors ?? d.failures ?? d.error ?? d.failure ?? d.code;
  const errors = Object.fromEntries(Object.entries({
    ...Object.fromEntries([...item.what.matchAll(NAMED_CODE)].map((m) => [m[1]!.toLowerCase(), { status, when: m[1]!.replaceAll('_', ' ') }])),
    ...(errorsOf(typeof given === 'string' ? [given] : given) as Addition['errors']),
  }).filter(([code]) => /^[a-z][a-z0-9_]*$/.test(code) && !call.errors?.[code]));
  const more = (value: unknown, there: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(fieldsOf(value) ?? {}).filter(([k]) => !there[k]));
  return { errors, in: more(d.input ?? d.in, call.in ?? {}), out: more(d.output ?? d.out, call.out ?? {}) };
}

/** Is this a request for the call itself (it exists: "use it"), or for something it does not do yet? */
export function asksForMore(call: CallRecord, item: RequestItem): boolean {
  const add = additionsTo(call, item);
  if (Object.keys({ ...add.errors, ...add.in, ...add.out }).length) return true;
  if (list(item.detail?.reloads).some((name) => !call.reloads?.includes(name))) return true;
  return /\b(chang(e|es|ed|ing)|reloads?|refus\w+|fail(s|ure|ures)?\b|mark(ed|s)?\b|signs? (\w+ ){0,3}in\b|also (answer|return|take|give|set)\w*|instead of)\b/i.test(item.what);
}

/** The signature of a call that grows, and the book's new sentence under every button that makes the call; code does both. */
export function callAdditions(model: AppModel, items: RequestItem[]): ModelOp[] {
  const calls = new Map<string, Addition & { why: string; say: Record<string, string> }>();
  for (const item of items) {
    const name = text(item.detail?.name);
    const call = item.kind === 'call' ? model.calls[name] : undefined;
    if (!call) continue;
    const add = additionsTo(call, item);
    const kept = calls.get(name) ?? { errors: {}, in: {}, out: {}, why: item.why, say: {} };
    // the sentence a person reads: a given one, else the first quoted line that begins like a sentence
    const sentence = text(item.detail?.words ?? item.detail?.say ?? item.detail?.sentence) || /["“'‘]([A-ZÀ-Þ][^"“”'‘’]*\s[^"“”‘’]*?[.!?])["”'’]/.exec(item.what)?.[1] || '';
    const codes = Object.keys(add.errors);
    if (sentence && codes.length === 1) kept.say[codes[0]!] = sentence;
    calls.set(name, { ...kept, errors: { ...kept.errors, ...add.errors }, in: { ...kept.in, ...add.in }, out: { ...kept.out, ...add.out } });
  }
  return [...calls].flatMap(([name, c]) => {
    const parts = Object.fromEntries((['errors', 'in', 'out'] as const).filter((k) => Object.keys(c[k]).length).map((k) => [k, c[k]]));
    if (!Object.keys(parts).length) return [];
    const words = Object.entries(c.say).flatMap(([code, sentence]) => Object.values(model.screens).flatMap((s) => Object.entries(s.actions ?? {})
      .filter(([, action]) => action.call === name)
      .map(([key]) => ({ op: 'word.add', key: `${s.name}.${key.replace(/^SCR-\w+\./, '')}.${code}`, text: { [model.app.languages[0] ?? 'en']: sentence }, why: c.why } as ModelOp))));
    return [{ op: 'call.change', call: name, ...parts, why: c.why } as ModelOp, ...words];
  });
}

/** {"minutes": "whole_number"} or {"minutes": {"type": "whole_number"}} */
function fieldsOf(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeof v === 'string' ? { type: v } : v]));
}

/** ["tasks_full"] or {"tasks_full": "when"} or the full form */
function errorsOf(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) return Object.fromEntries(list(value).map((code) => [code, { status: 409, when: code.replaceAll('_', ' ') }]));
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeof v === 'string' ? { status: 409, when: v } : v]));
}
