/** Is a starting state (template/runtime/contract.ts, StartingState) well formed, and do its names exist in the model? */
import { z } from 'zod';
import type { AppModel } from '../contracts/index.ts';

const values = z.record(z.string(), z.unknown());
const State = z.strictObject({
  about: z.string().optional(), base: z.enum(['typical', 'full', 'broken', 'empty']), now: z.string().optional(), user: z.string().nullable().optional(),
  rows: z.record(z.string(), z.array(values)).optional(), remove: z.record(z.string(), z.array(z.string())).optional(), shared: z.record(z.string(), values).optional(),
  route: z.strictObject({ name: z.string(), values: values.optional() }).optional(), internet: z.enum(['on', 'off', 'server_down']).optional(),
  fail: z.array(z.strictObject({ call: z.string(), code: z.string(), times: z.number().optional() })).optional(), delay: z.array(z.strictObject({ call: z.string(), ms: z.number() })).optional(),
  device: z.strictObject({ size: z.enum(['small', 'large']).optional(), look: z.enum(['light', 'dark']).optional(), text_scale: z.number().optional(), reduced_motion: z.boolean().optional(), permissions: z.record(z.string(), z.enum(['granted', 'denied', 'undetermined'])).optional() }).optional(),
});

export function stateProblems(text: string, model: AppModel): string[] {
  let read: unknown;
  try { read = JSON.parse(text); } catch { return ['The starting state is not valid JSON. Correct it.']; }
  const parsed = State.safeParse(read);
  if (!parsed.success) return parsed.error.issues.slice(0, 5).map((i) => `The starting state is not valid at ${i.path.join('.') || 'the top'}: ${i.message}.`);
  const state = parsed.data;
  const out: string[] = [];
  for (const [thing, rows] of Object.entries(state.rows ?? {})) {
    const t = model.things[thing];
    if (!t) { out.push(`There is no thing "${thing}". Known: ${Object.keys(model.things).sort().join(', ')}.`); continue; }
    for (const [field, value] of rows.flatMap((r) => Object.entries(r))) {
      const f = t.fields[field];
      if (!f) { if (field !== 'id' && field !== 'state') out.push(`${thing} has no field "${field}".`); continue; }
      if (typeof value === 'string' && f.choices.length && !f.many && !f.choices.includes(value)) out.push(`${thing}.${field} may not be "${value}". Choices: ${f.choices.join(', ')}.`);
      if (value !== null && !f.many && ((/^(money|whole_number|number)$/.test(f.type) && typeof value !== 'number') || (f.type === 'yes_no' && typeof value !== 'boolean'))) out.push(`${thing}.${field} is ${f.type}, not ${typeof value}.`);
    }
  }
  for (const name of Object.keys(state.shared ?? {})) if (!model.shared[name]) out.push(`There is no shared value "${name}".`);
  for (const f of [...(state.fail ?? []), ...(state.delay ?? [])]) if (!model.calls[f.call]) out.push(`There is no call "${f.call}".`);
  if (state.route && !Object.values(model.screens).some((s) => s.name === state.route!.name)) out.push(`There is no screen "${state.route.name}".`);
  return out;
}
