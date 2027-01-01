/** All waiting requests of one area become one fixer task; two askers of the same thing get one change (design 4.11, 4 to 6). */
import type { AppModel, ModelOp, RequestRecord, SharedArea, TaskRecord } from '../../contracts/index.ts';
import { FINAL_STATUSES } from '../../contracts/index.ts';
import { contains, listFiles } from '../../core/index.ts';
import type { ChangesDeps } from '../deps.ts';
import { list } from '../deps.ts';
import { callAdditions, callSignature } from './answer-by-code.ts';
import { AREA_LEASE, keyOf, nameOf, sortItem, targetOf } from './sort.ts';

export interface Wanted { key: string; kind: string; area: SharedArea; name: string; what: string; why: string; book_ref: string | null; detail: Record<string, unknown>; requests: string[]; screens: string[] }

export const ANSWER_FORMAT =
  'In done, write one line of `decisions` for each wanted item: "<key>: use <how a screen uses it>". An item you could not do: undo its edits and write "<key>: not done, <why>". One bad item must not hold back the others.';

const isArea = (a: string): a is SharedArea => a === 'look' || a === 'behaviour';
export const areasOf = (r: RequestRecord): SharedArea[] => [...new Set(r.items.map(sortItem).filter(isArea))];

/** Fixer tasks that carried this request and ended without an answer for it. */
export function failedTasksOf(tasks: TaskRecord[], request: string): TaskRecord[] {
  return tasks.filter((t) => list(t.brief.requests).includes(request) && ['failed', 'blocked', 'cancelled'].includes(t.status));
}

export function wantedOf(requests: RequestRecord[]): Wanted[] {
  const byKey = new Map<string, Wanted>();
  for (const r of requests) {
    for (const item of r.items) {
      const area = sortItem(item);
      if (!isArea(area)) continue;
      const key = keyOf(item);
      const there = byKey.get(key);
      if (there) {
        if (!there.requests.includes(r.id)) there.requests.push(r.id);
        if (r.screen && !there.screens.includes(r.screen)) there.screens.push(r.screen);
        if (!there.why.includes(item.why)) there.why += ` | ${item.why}`;
        continue;
      }
      byKey.set(key, { key, kind: item.kind, area, name: nameOf(item), what: item.what, why: item.why, book_ref: item.book_ref ?? null, detail: item.detail ?? {}, requests: [r.id], screens: r.screen ? [r.screen] : [] });
    }
  }
  return [...byKey.values()];
}

/** The area less what other tasks hold. A folder that is held in part is replaced by its free children. */
export async function freeLease(deps: ChangesDeps, areas: SharedArea[]): Promise<string[]> {
  const held = deps.state.tasks().filter((t) => t.holds_lease && !FINAL_STATUSES.includes(t.status)).flatMap((t) => t.lease);
  const free: string[] = [];
  for (const folder of areas.flatMap((a) => AREA_LEASE[a])) {
    if (held.some((h) => contains(h, folder))) continue;
    const inside = held.filter((h) => contains(folder, h));
    if (!inside.length) {
      free.push(folder);
      continue;
    }
    const children = new Set((await listFiles(`${deps.paths.live}/${folder}`)).map((f) => (f.includes('/') ? `${folder}${f.split('/')[0]}/` : `${folder}${f}`)));
    for (const child of children) if (!inside.some((h) => contains(h, child) || contains(child, h))) free.push(child);
  }
  return free;
}

/** Design 4.11: one task per area, or one for both when a request needs both; an item that sank a batch goes alone. */
export async function batchRequests(deps: ChangesDeps, open: RequestRecord[], model: AppModel): Promise<Partial<TaskRecord>[]> {
  const tasks = deps.state.tasks();
  const running = tasks.filter((t) => t.role === 'shared-fixer' && !t.brief.by_code && !FINAL_STATUSES.includes(t.status) && t.status !== 'blocked');
  const busy = new Set(running.flatMap((t) => list(t.brief.areas)));
  const alone = open.filter((r) => failedTasksOf(tasks, r.id).length > 0);
  const together = open.filter((r) => !alone.includes(r));
  const mixed = together.some((r) => areasOf(r).length > 1);
  const groups: RequestRecord[][] = mixed ? [together] : (['behaviour', 'look'] as const).map((a) => together.filter((r) => areasOf(r)[0] === a));
  groups.push(...alone.map((r) => [r]));

  const out: Partial<TaskRecord>[] = [];
  const held = tasks.filter((t) => t.holds_lease && !FINAL_STATUSES.includes(t.status)).flatMap((t) => t.lease);
  const canTouch = (path: string) => !held.some((h) => contains(h, path) || contains(path, h));
  for (const all of groups) {
    const targets = (r: RequestRecord) => r.items.filter((i) => isArea(sortItem(i))).map(targetOf);
    const group = all.filter((r) => targets(r).every(canTouch)); // the others wait until their folder is free
    if (!group.length) continue;
    const areas = [...new Set(group.flatMap(areasOf))].sort(); // behaviour before look: the fixed order
    if (!areas.length || areas.some((a) => busy.has(a))) continue;
    const lease = await freeLease(deps, areas);
    for (const t of group.flatMap(targets)) if (!lease.some((l) => contains(l, t))) lease.push(t);
    if (!lease.length) continue;
    areas.forEach((a) => busy.add(a));
    const wanted = wantedOf(group);
    const items = group.flatMap((r) => r.items);
    const ops = [...items.map((i) => callSignature(model, i)).filter((o): o is ModelOp => o !== null), ...callAdditions(model, items)];
    const unique = [...new Map(ops.map((o) => [`${o.op}:${String(o.name ?? o.call ?? o.key)}`, o])).values()];
    const checked = unique.filter((op) => deps.models.apply(model, [op], { actor: 'request', by: 'harness', add_only: true, user_change: false }).ok);
    out.push({
      kind: 'shared-fix', role: 'shared-fixer', area: areas.length === 1 ? areas[0]! : 'behaviour', priority: 0, lease,
      title: `Shared ${areas.join(' and ')}: ${wanted.map((w) => w.name).join(', ')}`,
      screens: [...new Set(wanted.flatMap((w) => w.screens))],
      model_ops: checked,
      brief: {
        requests: group.map((r) => r.id), wanted, areas, order: ['operations', ...areas], operations: checked,
        minutes: Math.min(deps.config.settings.task.minutes_max, 10 + 5 * wanted.length), answer_format: ANSWER_FORMAT,
        rules: 'Add or correct only. Do not remove or rename an export, a model ID or a demo set.',
      },
    });
  }
  return out;
}
