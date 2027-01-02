/** What a test writer would otherwise go and find: which lines want a test, the rules behind them, and the rows that are saved. */
import type { AppModel, CallField, DemoRow, TaskRecord } from '../contracts/index.ts';
import { ruleText } from './records.ts';
import { fence, oneLine, tokensOf } from './text.ts';
import { callsOf } from './used.ts';

const ROWS_ROOM = 2500;
/** What the runtime answers by itself, or what guards nothing: not signed in, wrong form, no such thing, a broken server. */
const NO_TEST = new Set([401, 404, 422, 500]);

/** The calls of a task of tests, by name; none for a screen or a journey. */
export const areaCalls = (model: AppModel, task: Pick<TaskRecord, 'area'>): string[] => (task.area && !/^(rules|journeys)\b/.test(task.area)
  ? Object.keys(model.calls).filter((c) => model.calls[c]!.area === task.area!.replace(/^calls\//, '')).sort() : []);

const rulesOf = (model: AppModel, calls: string[]) => Object.keys(model.rules).sort().filter((id) => model.rules[id]!.calls.some((c) => calls.includes(c)));

/** One line for each test, with the ID its title starts with. */
export function callTests(model: AppModel, calls: string[]): string {
  const writes = calls.filter((c) => model.calls[c]!.writes);
  return [
    ...writes.map((c) => {
      const call = model.calls[c]!;
      const codes = Object.keys(call.errors).filter((code) => !NO_TEST.has(call.errors[code]!.status)).sort();
      return `- ${call.id} ${c}: what it saves${codes.length ? `; then one each for ${codes.join(', ')}, with nothing saved` : ''}`;
    }),
    ...rulesOf(model, calls).map((id) => `- ${id}: its figures and its limit, if no test above shows them already`),
  ].join('\n');
}

const DAY = 86_400_000;
/** Days of the rows are told as distances, because the world moves them to the day its clock stands at. */
function moved(value: unknown, storyDay: string): unknown {
  const m = typeof value === 'string' ? /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}).*)?$/.exec(value) : null;
  if (!m) return typeof value === 'string' && value.length > 50 ? `${oneLine(value).slice(0, 47)}…` : value;
  const days = Math.round((Date.parse(m[1]!) - Date.parse(storyDay)) / DAY);
  return `day${days < 0 ? '' : '+'}${days}${m[2] ? ` ${m[2]}` : ''}`;
}

/** The things some calls name, and those their rows point at. */
export function thingsOf(model: AppModel, calls: string[]): string[] {
  const named = calls.flatMap((c) => [...Object.values(model.calls[c]!.in), ...Object.values(model.calls[c]!.out)]).map((f: CallField) => f.ref.split('.')[0]!).filter((t) => model.things[t]);
  const near = named.flatMap((t) => Object.values(model.things[t]!.fields).map((f) => f.refers_to).filter((t2) => model.things[t2]));
  return [...new Set([...named, ...near])];
}

/** The everyday rows, one line each: a test needs their IDs and figures. */
function rows(model: AppModel, calls: string[], ofCalls: boolean): string {
  let room = ROWS_ROOM;
  const lines = thingsOf(model, calls).flatMap((thing) => {
    const all = model.demo.rows.filter((r) => r.thing === thing && r.set === 'typical');
    const out: string[] = [];
    const say = (r: DemoRow) => `  ${Object.entries(r.values).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k} ${JSON.stringify(moved(v, model.app.story_day))}`).join(', ')}`;
    for (const r of all) {
      const text = say(r);
      room -= tokensOf(text);
      if (room < 0) { out.push(`  and ${all.length - out.length} more in shared/generated/demo/${thing}.ts`); break; }
      out.push(text);
    }
    return out.length ? [`${thing}:`, ...out] : [];
  });
  if (!lines.length) return '';
  return `# The rows of the base "typical" (day+0 is the day of \`now\`)\n${ofCalls ? 'These are all: tests/calls is given no others.' : 'More may stand beside them (shared/demo/index.ts): never write down how many rows there are or which number is the highest, work it out from world.data.'}\n${fence('the build book', 'demo rows', lines.join('\n'))}`;
}

export function forTests(task: TaskRecord, model: AppModel): string[] {
  if (task.role !== 'test-writer') return [];
  const calls = areaCalls(model, task);
  const rules = rulesOf(model, calls);
  const screens = (task.screen ? [task.screen] : task.area ? [] : task.screens).filter((id) => model.screens[id]);
  const shown = calls.length ? calls : [...new Set(screens.flatMap((id) => callsOf(model, model.screens[id]!)))].sort();
  return [
    rules.length ? `# The rules these calls keep\n${fence('the build book', 'rules', rules.flatMap((id) => ruleText(model, id)).join('\n'))}` : '',
    rows(model, shown, calls.length > 0),
  ].filter(Boolean);
}
