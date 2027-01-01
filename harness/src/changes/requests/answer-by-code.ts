/** A field or a text is a named operation: code checks it and publishes it, no model is called (design 4.11, 2.6). */
import type { AppModel, ModelOp, RequestItem } from '../../contracts/index.ts';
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
  if (there) return { kind: 'already', say: `The text ${key} already exists: "${there.text}". Use t('${key}').` };
  const words = d.words && typeof d.words === 'object' && !Array.isArray(d.words) ? (d.words as Record<string, unknown>) : { [main]: text(d.words ?? d.text) || list(d.words)[0] || item.what };
  return { kind: 'ops', use: `t('${key}')`, ops: [{ op: 'word.add', key, text: words, why: item.why }] };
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
