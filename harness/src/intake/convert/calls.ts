/** Server calls: fields, area, what a second send does, refresh and time limit (design 2.5, 3.5). */
import type { CallField, CallRecord, RepeatKind } from '../../contracts/index.ts';
import type { BookCall } from '../book-schema.ts';
import { byKey, fieldType, screensOf, snake, type Scope } from './scope.ts';

const DEFAULT_LIMIT_MS = 10_000;

export function calls(scope: Scope): Record<string, CallRecord> {
  const areas = areasOf(scope.book.operations);
  return byKey(scope.book.operations, (o) => o.name, (o) => {
    const ins = fields(scope, o.ins);
    const outs = fields(scope, o.outs, true);
    const writes = o.method !== 'GET' && !/only reads|asked as often/i.test(o.second_call);
    const { repeat, key } = repeatOf(o, writes);
    const every = /every (\d+) (second|minute)/.exec(o.live);
    const refresh = !writes && every ? Number(every[1]) * (every[2] === 'minute' ? 60_000 : 1000) : 0;
    const limit = timeLimit(scope, o.name);
    scope.guessed.push(`${o.name}: area ${areas.get(o.name)}, ${writes ? 'writes' : 'only reads'}, a second send: ${repeat}${key ? ` (${key})` : ''}, `
      + `waits ${limit / 1000} s${refresh ? `, asks again every ${refresh / 1000} s` : ''}`);
    return {
      id: o.id, method: o.method, path: o.path, area: areas.get(o.name)!, does: o.does, sign_in: o.sign_in, who: o.who,
      whose: o.whose, in: ins.record, in_order: ins.order, out: outs.record, out_order: outs.order,
      errors: byKey(o.errors, (e) => e.code, (e) => ({ status: e.status, when: e.when })),
      reloads: o.reloads, screens: screensOf(scope, o.screens), second_call: o.second_call, all_or_nothing: o.all_or_nothing,
      paging: o.paging, live: refresh > 0, live_text: o.live, writes, repeat, key_field: key, time_limit_ms: limit,
      refresh_ms: refresh, by: 'book',
    };
  });
}

/** Names of a number of things. */
const COUNT = /(^|_)(count|number_of_\w+|how_many\w*)$/;

/**
 * Key of a field: its whole path ("tasks.title"); `of` is the key of its parent. The name is the last piece.
 * `answer`: a value typed as a thing ("bookings: Booking, many") is whole rows of it, so its fields are listed under it
 * and the generated types and screens know what a row holds. A list the book spells out stays as it is.
 */
function fields(scope: Scope, values: BookCall['ins'], answer = false): { record: Record<string, CallField>; order: string[] } {
  const parentKey = (of: string, seen: string[] = []): string => {
    const parent = values.find((v) => v.name === of && !seen.includes(v.of));
    return parent?.of ? `${parentKey(parent.of, [...seen, of])}.${of}` : of;
  };
  const record: Record<string, CallField> = {};
  for (const v of values) {
    const of = v.of ? parentKey(v.of) : '';
    const key = of ? `${of}.${v.name}` : v.name;
    const spelled = values.some((x) => x.of === v.name);
    const thing = answer && !spelled ? scope.book.things.find((t) => t.name === v.type) : undefined;
    // `closed_report_count: id of Report`: the book points at what is counted, and the value is a number
    const counts = v.type === 'id' && !v.many && !spelled && COUNT.test(v.name);
    record[key] = {
      type: spelled || thing ? 'record' : counts ? 'whole_number' : fieldType(v.type), book_type: v.type, required: v.required,
      many: v.many || v.type === 'list', ref: counts ? '' : v.ref, of, means: v.means, with_error: v.with_error, choices: choicesOf(scope, v.ref),
    };
    // straight under this value's own key: a field of the thing may have the name of another value
    for (const f of thing?.fields ?? []) {
      const ref = `${thing!.name}.${f.name}`;
      record[`${key}.${f.name}`] = {
        type: fieldType(f.type), book_type: f.type, required: f.required, many: f.many || f.type === 'list', ref, of: key, means: f.means,
        with_error: '', choices: choicesOf(scope, ref),
      };
    }
  }
  return { record, order: Object.keys(record) };
}

function choicesOf(scope: Scope, ref: string): string[] {
  const [thing, name] = ref.split('.');
  return scope.book.things.find((t) => t.name === thing)?.fields.find((f) => f.name === name)?.choices ?? [];
}

function repeatOf(o: BookCall, writes: boolean): { repeat: RepeatKind; key: string } {
  if (!writes) return { repeat: 'none', key: '' };
  const key = o.ins.find((v) => !v.of && /_key$|^send_id$|^save_id$/.test(v.name) && !o.path.includes(`{${v.name}}`)
    && (o.second_call.includes(v.name) || /same key/.test(o.second_call)));
  if (key) return { repeat: 'key', key: key.name };
  return { repeat: o.method === 'DELETE' ? 'delete' : 'state', key: '' };
}

function timeLimit(scope: Scope, call: string): number {
  const texts = scope.book.works.flatMap((w) => w.actions).filter((a) => a.operation === call).map((a) => a.answer_lost);
  const seconds = texts.map((t) => Number(/after (\d+) seconds/i.exec(t)?.[1] ?? 0)).filter((x) => x >= 3 && x <= 60);
  return seconds.length ? Math.max(...seconds) * 1000 : DEFAULT_LIMIT_MS;
}

/** The first piece of the path; an area with one call joins the area that shares most of its things. */
function areasOf(all: BookCall[]): Map<string, string> {
  const area = new Map(all.map((o) => [o.name, snake(o.path.split('/')[1] ?? '') || 'app']));
  const thingsOf = (o: BookCall) => new Set([...o.ins, ...o.outs].map((v) => v.ref.split('.')[0]!).filter(Boolean));
  const size = (name: string) => [...area.values()].filter((a) => a === name).length;
  for (const o of all) {
    const own = area.get(o.name)!;
    if (size(own) > 1) continue;
    const mine = thingsOf(o);
    const score = new Map<string, number>();
    for (const other of all) {
      const at = area.get(other.name)!;
      if (at !== own) score.set(at, (score.get(at) ?? 0) + [...thingsOf(other)].filter((t) => mine.has(t)).length);
    }
    const best = [...score].filter(([, points]) => points > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    if (best) area.set(o.name, best[0]);
  }
  return area;
}
