/** Repairs and checks arguments against the tool's own schema, with a short plain message instead of the whole input. */
import { fail } from './errors.ts';
import { repairArgs } from './repair.ts';
import type { Prop } from './repair.ts';
import type { Args } from './types.ts';

const kindOf = (v: unknown) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);

export function checkArgs(name: string, schema: Record<string, unknown>, raw: unknown): Args {
  const input = repairArgs(schema, raw) as Args;
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('bad_args', `${name} needs named arguments`, 'Send an object.');
  const props = (schema.properties ?? {}) as Record<string, Prop>;
  const wrong: string[] = [];
  for (const [key, want] of Object.entries(props)) {
    if (input[key] === null || input[key] === undefined) {
      delete input[key];
      if ((schema.required as string[] | undefined)?.includes(key)) wrong.push(`${key} is missing`);
      continue;
    }
    const value = input[key];
    const type = want.type === 'integer' ? 'number' : want.type;
    if (type && kindOf(value) !== type) wrong.push(`${key} must be ${want.type === 'array' ? 'a list' : `of type ${want.type}`}`);
    else if (want.enum && !want.enum.includes(String(value))) wrong.push(`${key} must be one of ${want.enum.join(', ')}`);
    else if (Array.isArray(value) && want.items?.type && value.some((v) => kindOf(v) !== want.items!.type)) wrong.push(`every entry of ${key} must be of type ${want.items.type}`);
  }
  if (wrong.length) fail('bad_args', `${name}: ${wrong.join('; ')}`, 'Correct it and call again.');
  return input;
}

export const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
export const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
