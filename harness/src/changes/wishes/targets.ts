/** What an operation sets, so that a change which sets the same again is said to reverse the one before. */
import type { ModelOp } from '../../contracts/index.ts';
import { canonicalJson } from '../../core/index.ts';

const NAMES = ['key', 'path', 'role', 'thing', 'screen', 'id', 'name', 'rule', 'call', 'choose', 'kind'];
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** One for each value of a look: a new menu reverses no colour. Of any other operation, what it names, down to the field or the row. */
export function targetsOf(op: ModelOp): string[] {
  const { op: name, why: _why, ...args } = op as ModelOp & Record<string, unknown>;
  if (name === 'look.set') return Object.entries(args).flatMap(([k, v]) => (isRecord(v) ? Object.keys(v).map((sub) => `look ${k}.${sub}`) : [`look ${k}`]));
  const named = Object.entries(args).filter(([k]) => NAMES.includes(k) && !(name === 'layout.set' && k === 'choose'));
  const inside = [isRecord(args.field) ? args.field.name : args.field, isRecord(args.values) ? args.values.id : undefined].filter((v) => v !== undefined);
  return [canonicalJson({ op: name, ...Object.fromEntries(named), ...(inside.length ? { inside } : {}) })];
}
