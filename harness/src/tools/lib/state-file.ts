/**
 * A starting state (tests/<screen>/states/<name>.json) in the form its readers want. In the first live build all three writers
 * gave `delay` and `fail` as { "listDrinks": 8000 }: the meaning is clear, so it is put in order here, once for every reader.
 */
type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const SLOW_MS = 8000;

/** { listDrinks: 8000 }, { call, ms }, ["listDrinks"] and "listDrinks" as [{ call, ms }] */
function calls(value: unknown, key: 'ms' | 'code', otherwise: unknown): unknown {
  const one = (v: unknown): unknown => (typeof v === 'string' ? { call: v, [key]: otherwise } : v);
  if (typeof value === 'string') return [one(value)];
  if (Array.isArray(value)) return value.map(one);
  if (!isRow(value)) return value;
  if ('call' in value) return [value];
  return Object.entries(value).map(([call, v]) => (isRow(v) ? { call, ...v } : { call, [key]: v }));
}

/** { Order: { 'ord-1': { … } } } and { Order: { id, … } } as { Order: [{ id, … }] } */
function rows(value: unknown): unknown {
  if (!isRow(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([thing, list]) => {
    if (!isRow(list)) return [thing, list];
    const byId = Object.keys(list).length > 0 && Object.values(list).every(isRow);
    return [thing, byId ? Object.entries(list).map(([id, row]) => ({ id, ...(row as Row) })) : [list]];
  }));
}

export const isStateFile = (path: string): boolean => /^tests\/.*\/states\/[^/]+\.json$/.test(path);

/** The text in the right form, and what was put right; null when there is nothing to do. What is not clear, `check` names. */
export function stateFile(text: string): { text: string; said: string } | null {
  let state: unknown;
  try { state = JSON.parse(text); } catch { return null; }
  if (!isRow(state)) return null;
  const fixed: Row = { ...state };
  if ('delay' in state) fixed['delay'] = calls(state['delay'], 'ms', SLOW_MS);
  if ('fail' in state) fixed['fail'] = calls(state['fail'], 'code', '!');
  if ('rows' in state) fixed['rows'] = rows(state['rows']);
  if (typeof state['route'] === 'string') fixed['route'] = { name: state['route'] };
  const changed = Object.keys(fixed).filter((key) => JSON.stringify(fixed[key]) !== JSON.stringify(state[key]));
  if (!changed.length) return null;
  return { text: `${JSON.stringify(fixed, null, 2)}\n`, said: `Put into its right form: ${changed.map((key) => `"${key}": ${JSON.stringify(fixed[key]).slice(0, 160)}`).join(', ')}.` };
}
