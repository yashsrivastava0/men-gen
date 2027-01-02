/**
 * A look given in a slightly other shape than the record has, put right when its meaning is clear. In the first live build
 * 7 of 16 calls of the art director were refused only for the shape: fonts as names with values, `size` for `points`,
 * `ms` for `duration_ms`, a sentence for `character`. What is missing comes from the look that stands, then from the job's usual value.
 */
import type { AppModel } from '../../contracts/index.ts';
import { signName } from '../../core/index.ts';

type Row = Record<string, unknown>;
type Look = AppModel['look'];
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);

const TYPE: Record<string, [points: number, weight: number, lineHeight: number]> = {
  display: [34, 600, 1.15], title: [24, 600, 1.25], body: [16, 400, 1.45], label: [14, 600, 1.3], note: [13, 400, 1.35],
};
const TIMES: Record<string, number> = { press: 100, confirm: 180, enter: 240 };
const PATTERNS = ['checks', 'stripes', 'tiles', 'dots', 'grid', 'waves', 'rays'];
const EASINGS = ['ease-in-out', 'ease-out', 'spring', 'linear'];

/** { body: {…} } and { body: 'Inter' } as [{ role: 'body', … }] */
function rows(value: unknown, name: string, short: string): unknown {
  if (!isRow(value)) return value;
  return Object.entries(value).map(([key, one]) => (isRow(one) ? { [name]: key, ...one } : { [name]: key, [short]: one }));
}
function renamed(row: Row, names: Record<string, string>): Row {
  return Object.fromEntries(Object.entries(row).map(([key, v]) => (names[key] && !(names[key] in row) ? [names[key], v] : [key, v])));
}
/** "16", "16px" and "1.4" are numbers */
const number = (v: unknown): unknown => (typeof v === 'string' && /^\d+(\.\d+)?\s*(px|pt|ms)?$/.test(v.trim()) ? parseFloat(v) : v);

function font(given: unknown, look: Look): unknown {
  if (!isRow(given)) return given;
  const row = renamed(given, { size: 'points', font_size: 'points', name: 'role', lineHeight: 'line_height', used_for: 'note' });
  const role = String(row['role'] ?? '');
  const now = look.fonts.find((f) => f.role === role);
  const [points, weight, lineHeight] = TYPE[role] ?? TYPE['body']!;
  const full: Row = { points: now?.points ?? points, weight: now?.weight ?? weight, line_height: now?.line_height ?? lineHeight, note: now?.note ?? '', ...row };
  for (const key of ['points', 'weight', 'line_height', 'tracking']) if (key in full) full[key] = number(full[key]);
  return full;
}

function motion(given: unknown, look: Look): unknown {
  if (!isRow(given)) return given;
  const row = renamed(given, { ms: 'duration_ms', duration: 'duration_ms', curve: 'easing', reduced: 'without_motion', reduced_motion: 'without_motion', still: 'without_motion' });
  const name = String(row['name'] ?? '');
  const now = look.motion.find((m) => m.name === name);
  const ms = number(row['duration_ms'] ?? now?.duration_ms ?? TIMES[name] ?? 400);
  const said = `${String(row['easing'] ?? '')} ${String(row['how_fast'] ?? '')}`.toLowerCase().replaceAll('_', '-');
  const easing = EASINGS.find((one) => said.includes(one)) ?? now?.easing ?? 'ease-out';
  return {
    what: now?.what ?? name, why: now?.why ?? '', how_fast: `${String(ms)} ms, ${easing}`,
    without_motion: now?.without_motion ?? 'The end state is there at once.', ...row, duration_ms: ms, easing,
  };
}

/** The arguments of look.set in the shape of the record. What is not clear stays as it was, and is refused with the example. */
export function lookShape(given: Row, look: Look): Row {
  const out = { ...given };
  for (const key of ['corner', 'button_corner', 'spacing']) if (key in out) out[key] = number(out[key]);
  const fonts = rows(out['fonts'], 'role', 'family');
  if (Array.isArray(fonts)) {
    const list = fonts.map((one) => font(one, look));
    // names with values change those roles; a list replaces all of them
    out['fonts'] = isRow(out['fonts']) ? [...look.fonts.filter((f) => !list.some((one) => isRow(one) && one['role'] === f.role)), ...list] : list;
  }
  const styles = rows(out['motion'], 'name', 'what');
  if (Array.isArray(styles)) out['motion'] = styles.map((one) => motion(one, look));
  const { character, navigation, parts, patterns } = out;
  if (typeof character === 'string') out['character'] = { ...look.character, in_short: character };
  else if (isRow(character)) out['character'] = { ...look.character, ...character };
  if (typeof out['top'] === 'string') out['top'] = /plain|none/.test(out['top']) ? { style: 'plain' } : { style: 'band', pattern: PATTERNS.find((one) => String(given['top']).includes(one)) ?? 'none' };
  else if (isRow(out['top'])) out['top'] = { style: 'band', ...look.top, ...out['top'] };
  if (typeof out['app_icon'] === 'string') out['app_icon'] = signName(out['app_icon']);
  if (typeof out['bar'] === 'string') out['bar'] = { form: /float|pill|free/.test(out['bar']) ? 'floating' : 'strip', mark: /pill/.test(out['bar']) ? 'pill' : 'line' };
  else if (isRow(out['bar'])) out['bar'] = { form: 'strip', mark: 'line', ...look.bar, ...out['bar'] };
  if (typeof navigation === 'string') out['navigation'] = { kind: navigation };
  if (isRow(parts)) {
    out['parts'] = Object.fromEntries(Object.entries(parts).map(([key, one]) => {
      const now = look.parts[key] ?? { looks: '', states: '' };
      return [key, typeof one === 'string' ? { ...now, looks: one } : isRow(one) ? { ...now, ...one } : one];
    }));
  }
  if (isRow(patterns)) out['patterns'] = Object.fromEntries(Object.entries(patterns).map(([key, one]) => [key, typeof one === 'string' ? { topic: 'look', name: key, how: one } : one]));
  return out;
}
