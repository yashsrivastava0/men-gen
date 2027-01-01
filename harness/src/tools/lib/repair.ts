/**
 * Arguments whose meaning is clear are put right instead of refused: a wasted turn costs more than this file.
 * Only the form changes (names, lists, JSON sent as text, a fence around a file); what cannot be read one way stays and is refused.
 */
import type { Args } from './types.ts';

export interface Prop { type?: string; enum?: readonly string[]; items?: Prop; description?: string; properties?: Record<string, Prop> }

/** Names other tools use for the same thing. Taken only where the tool does not know the name itself. */
const ALIASES: Record<string, readonly string[]> = {
  path: ['file', 'file_path', 'filepath', 'filePath', 'filename', 'file_name'],
  paths: ['files'],
  content: ['contents', 'text', 'file_text', 'code', 'body'],
  edits: ['replacements', 'changes'],
  oldText: ['old_text', 'old_string', 'oldString', 'old_str', 'old', 'search', 'find'],
  newText: ['new_text', 'new_string', 'newString', 'new_str', 'new', 'replace', 'replacement'],
  pattern: ['query', 'regex', 'search'],
};
const WRAPPERS = ['arguments', 'args', 'input', 'parameters', 'params'];

const isObject = (v: unknown): v is Args => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A whole text in code fences: the fences are the chat's, not the file's. */
export function unfence(text: string): string {
  const inside = /^\s*```[\w.+-]*[ \t]*\n([\s\S]*?)\n?```\s*$/.exec(text)?.[1];
  return inside === undefined || inside.includes('\n```') ? text : `${inside}\n`;
}

function parsed(text: string): unknown {
  try { return JSON.parse(unfence(text)) as unknown; } catch { return undefined; }
}

function oneOf(value: string, known: readonly string[]): string {
  if (known.includes(value)) return value;
  const plain = (t: string) => t.toLowerCase().replace(/[\s_-]+/g, '');
  const same = known.filter((k) => plain(k) === plain(value));
  return same.length === 1 ? same[0]! : value;
}

function value(given: unknown, want: Prop): unknown {
  let v = given;
  if (typeof v === 'string' && (want.type === 'array' || want.type === 'object')) {
    const read = parsed(v);
    if (read && typeof read === 'object') v = read;
  }
  if (want.type === 'array') {
    if (v !== undefined && v !== null && !Array.isArray(v)) {
      if (want.items?.type === 'object' && !isObject(v)) return v;
      v = v === '' ? [] : [v];
    }
    return Array.isArray(v) && want.items ? v.map((x) => value(x, want.items!)) : v;
  }
  if (want.type === 'object' && isObject(v) && want.properties) return named(v, want.properties);
  if (typeof v === 'string') {
    if ((want.type === 'number' || want.type === 'integer') && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
    if (want.type === 'boolean' && /^(true|false)$/i.test(v.trim())) return v.trim().toLowerCase() === 'true';
    if (want.enum) return oneOf(v.trim(), want.enum);
  }
  if (want.type === 'string' && (typeof v === 'number' || typeof v === 'boolean')) return String(v);
  if (want.type === 'string' && Array.isArray(v) && v.length === 1 && typeof v[0] === 'string') return v[0];
  return v;
}

/** Other names for the known ones, then each value in the form its field wants. An empty optional field is left out. */
function named(given: Args, props: Record<string, Prop>): Args {
  const out: Args = { ...given };
  for (const name of Object.keys(props)) {
    if (out[name] !== undefined) continue;
    const other = ALIASES[name]?.find((a) => !(a in props) && out[a] !== undefined);
    if (other) {
      out[name] = out[other];
      delete out[other];
    }
  }
  for (const [name, want] of Object.entries(props)) {
    if (out[name] === null || out[name] === undefined) delete out[name];
    else out[name] = value(out[name], want);
  }
  return out;
}

export function repairArgs(schema: Record<string, unknown>, raw: unknown): unknown {
  const props = (schema.properties ?? {}) as Record<string, Prop>;
  let given = typeof raw === 'string' ? parsed(raw) ?? raw : raw ?? {};
  if (!isObject(given)) return given;
  const keys = Object.keys(given);
  if (keys.length === 1 && WRAPPERS.includes(keys[0]!) && !(keys[0]! in props)) {
    const inner = given[keys[0]!];
    const read = typeof inner === 'string' ? parsed(inner) : inner;
    if (isObject(read)) given = read;
  }
  return named(given as Args, props);
}
