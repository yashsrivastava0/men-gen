/** One field of a thing or a call as a TypeScript type and as a Zod schema (design 2.7, 3.6). */
import type { AppModel, CallField, FieldType } from '../../contracts/index.ts';
import { quote, union, importLine } from '../shared/text.ts';

export interface Shape { type: FieldType; choices: string[]; limits: string; unit: string; thing: string }

/**
 * The thing whose whole row an answer's value is, or ''. The book types it `reference` at Task.id and names it `task`;
 * with named parts under it the model holds it as a `record`. `doer` and `sent_order` are IDs.
 */
export function wholeRow(field: CallField, name: string): string {
  const reference = field.type === 'reference' || (field.type === 'record' && field.book_type === 'reference');
  if (!reference || !field.ref.endsWith('.id')) return '';
  const thing = field.ref.split('.')[0]!;
  return thing.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase() === name ? thing : '';
}

/** Types only: `IdOf<'Task'>` takes any plain text, but never the ID of another thing. */
export function typeOf(shape: Shape): string {
  switch (shape.type) {
    case 'id': case 'reference': return shape.thing ? `IdOf<${quote(shape.thing)}>` : 'string';
    case 'whole_number': case 'number': case 'money': return 'number';
    case 'yes_no': return 'boolean';
    case 'choice': return shape.choices.length ? union(shape.choices) : 'string';
    case 'record': case 'place': return 'Record<string, unknown>';
    case 'other': return 'unknown';
    default: return 'string';
  }
}

export function zodOf(shape: Shape): string {
  switch (shape.type) {
    case 'id': case 'reference': return 'f.id';
    case 'whole_number': return `f.whole${numberLimits(shape.limits)}`;
    case 'money': return 'f.whole';
    case 'number': return `f.number${numberLimits(shape.limits)}`;
    case 'yes_no': return 'f.yesNo';
    case 'choice': return shape.choices.length ? `z.enum([${[...new Set(shape.choices)].map(quote).join(', ')}])` : 'f.text';
    case 'date': return 'f.date';
    case 'moment': return 'f.moment';
    case 'time': return 'f.time';
    case 'record': case 'place': return 'f.record';
    case 'other': return 'f.other';
    default: return `f.text${textLimits(shape.limits)}`;
  }
}

/** Only a limit that is a plain range is code; every other limit is prose for the rules worker. */
function range(limits: string): [number, number] | null {
  const found = /^\s*(\d{1,9})\s*(?:to|-|–)\s*(\d{1,9})(?=\s*(?:$|[;,.]|characters|letters|digits))/i.exec(limits);
  if (!found) return null;
  const low = Number(found[1]);
  const high = Number(found[2]);
  return low <= high ? [low, high] : null;
}
function numberLimits(limits: string): string {
  const found = range(limits);
  return found ? `.min(${found[0]}).max(${found[1]})` : '';
}
function textLimits(limits: string): string {
  // spaces around the text are often dropped first, so only the upper limit of a plain range is safe here
  const found = /^\s*\d{1,9}\s*(?:to|-|–)\s*\d{1,9}\s*(?:characters|letters)/i.test(limits) ? range(limits) : null;
  return found && !/space|drop/i.test(limits) ? `.refine((text) => [...text].length <= ${found[1]}, ${quote(`at most ${found[1]} letters`)})` : '';
}

/** 'Task.doer' -> the thing behind it: Task for Task.id, Parent for Task.doer. */
export function thingBehind(model: AppModel, ref: string): string {
  const [name = '', field = 'id'] = ref.split('.');
  const thing = Object.hasOwn(model.things, name) ? model.things[name] : undefined;
  if (!thing) return '';
  if (field === 'id') return name;
  const target = thing.fields[field]?.refers_to ?? '';
  return Object.hasOwn(model.things, target) ? target : '';
}

/** The formats every schema shares; written once as schemas/formats.ts. */
export const FORMATS = [
  importLine('{ z }', 'zod'),
  '',
  'const realDay = (text: string) => {',
  "  const [year = 0, month = 0, day = 0] = text.split('-').map(Number);",
  '  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;',
  '  return month >= 1 && month <= 12 && day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;',
  '};',
  '',
  '/** A date is never a moment; a moment is UTC; money is a whole number of the smallest unit. */',
  'export const f = {',
  '  id: z.string().min(1),',
  '  text: z.string(),',
  '  whole: z.int(),',
  '  number: z.number(),',
  '  yesNo: z.boolean(),',
  "  date: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).refine(realDay, 'no such day'),",
  "  moment: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d+)?Z$/).refine((text) => realDay(text.slice(0, 10)), 'no such day'),",
  '  time: z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$/),',
  '  record: z.record(z.string(), z.unknown()),',
  '  other: z.unknown(),',
  '};',
];
