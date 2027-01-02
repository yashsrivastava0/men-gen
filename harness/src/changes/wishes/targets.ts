/** What an operation sets, so that a change which sets the same again is said to reverse the one before. */
import type { ModelOp } from '../../contracts/index.ts';
import { canonicalJson } from '../../core/index.ts';

const NAMES = ['key', 'path', 'role', 'thing', 'screen', 'id', 'name', 'rule', 'call', 'choose', 'kind'];
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** True when the look had it already: a model likes to write the whole look again around the one value it changes. */
const had = (have: unknown, want: unknown): boolean => {
  if (isRecord(want)) return isRecord(have) && Object.entries(want).every(([k, v]) => had(have[k], v));
  return have !== undefined && canonicalJson(have) === canonicalJson(want);
};

/**
 * One for each value of a look that differs from the look `before`: a new menu reverses no colour, and a value that was only
 * written again is no change. Of any other operation, what it names, down to the field or the row.
 */
export function targetsOf(op: ModelOp, before: object = {}): string[] {
  const { op: name, why: _why, ...args } = op as ModelOp & Record<string, unknown>;
  if (name === 'look.set') {
    const look = before as Record<string, unknown>;
    return Object.entries(args).filter(([k, v]) => !had(look[k], v)).flatMap(([k, v]) => {
      const old = look[k];
      return isRecord(v) ? Object.keys(v).filter((sub) => !had(isRecord(old) ? old[sub] : undefined, v[sub])).map((sub) => `look ${k}.${sub}`) : [`look ${k}`];
    });
  }
  const named = Object.entries(args).filter(([k]) => NAMES.includes(k) && !(name === 'layout.set' && k === 'choose'));
  const inside = [isRecord(args.field) ? args.field.name : args.field, isRecord(args.values) ? args.values.id : undefined].filter((v) => v !== undefined);
  return [canonicalJson({ op: name, ...Object.fromEntries(named), ...(inside.length ? { inside } : {}) })];
}
