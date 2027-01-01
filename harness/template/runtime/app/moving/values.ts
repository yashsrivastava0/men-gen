/** The values of a route: text from the address into real values, and back into an address. Pure (design 3.2). */
import type { FieldKind, RouteSpec } from '../../contract';

export type Values = Record<string, unknown>;
export interface Parsed { values: Values; wrong: string[] /* names that are missing or do not fit */ }

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** One value of the address as its real type; `undefined` when it does not fit. */
export function parseValue(type: FieldKind, raw: unknown): unknown {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (v === undefined || v === null || v === '') return undefined;
  switch (type) {
    case 'whole_number':
    case 'number': {
      const n = typeof v === 'number' ? v : Number(String(v));
      if (!Number.isFinite(n)) return undefined;
      return type === 'whole_number' && !Number.isInteger(n) ? undefined : n;
    }
    case 'yes_no':
      if (typeof v === 'boolean') return v;
      return v === 'true' ? true : v === 'false' ? false : undefined;
    case 'date':
      return isRealDay(String(v)) ? String(v) : undefined;
    case 'moment':
      return MOMENT.test(String(v)) && !Number.isNaN(Date.parse(String(v))) ? String(v) : undefined;
    case 'time':
      return TIME.test(String(v)) ? String(v) : undefined;
    case 'money':
    case 'place':
    case 'record':
    case 'picture':
    case 'file':
      if (typeof v !== 'string') return v;
      return v.startsWith('{') || v.startsWith('[') ? readJson(v) : v;
    default:
      return String(v);
  }
}

function isRealDay(text: string): boolean {
  if (!DAY.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

function readJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** Only the values the route needs; anything else in the address is dropped. */
export function parseValues(needs: RouteSpec['needs'], raw: Values): Parsed {
  const values: Values = {};
  const wrong: string[] = [];
  for (const need of needs) {
    const given = raw[need.name];
    const value = parseValue(need.type, given);
    if (value !== undefined) values[need.name] = value;
    else if (need.required || (given !== undefined && given !== null && given !== '')) wrong.push(need.name);
  }
  return { values, wrong };
}

/** The route file of a main screen inside app/(main), as the generator names it: `/a/:id` is `a/[id]`, `/` is `index`. */
export const tabName = (path: string): string => path.slice(1).replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, '[$1]') || 'index';

function asText(value: unknown): string {
  return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
}

/** `/tasks/:task_id` + values -> `/tasks/task-1?from=x`. Values that are no part of the path go behind the `?`. */
export function addressOf(path: string, values: Values = {}): string {
  const used = new Set<string>();
  const filled = path.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_all, name: string) => {
    used.add(name);
    const v = values[name];
    return v === undefined || v === null ? '-' : encodeURIComponent(asText(v));
  });
  const rest = Object.keys(values)
    .filter((k) => !used.has(k) && values[k] !== undefined && values[k] !== null)
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(asText(values[k]))}`);
  return rest.length ? `${filled}?${rest.join('&')}` : filled;
}

/** A bar has room for about twelve letters a place. A longer page title drops its "this week", which the page itself says. */
export function barName(title: string): string {
  return title.length <= 12 ? title : title.replace(/\s+(this (week|month|year)|today|tonight)$/i, '');
}

/** A bar that would only show the page one is on leads nowhere and is left out. */
export const barLeads = (places: readonly string[], route: string): boolean => places.length > 1 || (places.length === 1 && places[0] !== route);
