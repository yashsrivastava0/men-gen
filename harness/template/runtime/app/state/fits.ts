/** Does a stored field still fit its kind? A bad field is dropped alone, so a draft keeps the rest (shared state rule 2). */
import type { FieldKind, SharedSpec } from '../../contract';
const text = (v: unknown) => typeof v === 'string';
const tests: Record<FieldKind, (v: unknown) => boolean> = {
  id: text, text, long_text: text, reference: text, choice: text,
  whole_number: (v) => Number.isInteger(v),
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  money: (v) => Number.isInteger(v) || (typeof v === 'object' && v !== null && Number.isInteger((v as { amount?: unknown }).amount)),
  yes_no: (v) => typeof v === 'boolean',
  date: (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v),
  moment: (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v)),
  time: (v) => typeof v === 'string' && /^\d{2}:\d{2}/.test(v),
  picture: (v) => text(v) || (typeof v === 'object' && v !== null),
  file: (v) => text(v) || (typeof v === 'object' && v !== null),
  place: (v) => text(v) || (typeof v === 'object' && v !== null),
  record: (v) => typeof v === 'object' && v !== null,
  other: () => true,
};
export function keepWhatFits(spec: SharedSpec, stored: unknown): { value: Record<string, unknown> | null; dropped: string[] } {
  if (stored === null || stored === undefined) return { value: null, dropped: [] };
  if (typeof stored !== 'object' || Array.isArray(stored)) return { value: null, dropped: ['*'] };
  const value: Record<string, unknown> = {};
  const dropped: string[] = [];
  for (const [name, v] of Object.entries(stored)) {
    const field = spec.fields[name];
    const fits = field && (v === null || (field.many ? Array.isArray(v) && v.every(tests[field.type]) : tests[field.type](v)));
    if (fits) value[name] = v; else dropped.push(name);
  }
  return { value: Object.keys(value).length > 0 ? value : null, dropped };
}
