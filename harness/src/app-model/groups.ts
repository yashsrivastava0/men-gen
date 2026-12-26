/** Which screens one worker takes, in which order, and which are built first (design 2.11). Same model, same answer. */
import type { AppModel, GroupRecord, ScreenModel } from '../contracts/index.ts';

const MOST = 7;
const LEAST = 3;
const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Every screen a button, another way, a failure or a moment of this screen opens. */
export function jumpsOf(screen: ScreenModel): string[] {
  const to = new Set<string>();
  for (const a of Object.values(screen.actions)) {
    to.add(a.leads_to);
    a.other_ways.forEach((w) => to.add(w.leads_to));
    Object.values(a.failures).forEach((f) => to.add(f.leads_to));
  }
  Object.values(screen.moments).forEach((m) => to.add(m.leads_to));
  to.delete('');
  to.delete(screen.id);
  return [...to].sort(byId);
}

/** screen -> the screens it is linked with, either way, with the number of links */
function linksOf(model: AppModel): Map<string, Map<string, number>> {
  const links = new Map(Object.keys(model.screens).sort(byId).map((id) => [id, new Map<string, number>()]));
  const link = (a: string, b: string) => {
    if (a === b || !links.has(a) || !links.has(b)) return;
    for (const [x, y] of [[a, b], [b, a]] as const) links.get(x)!.set(y, (links.get(x)!.get(y) ?? 0) + 1);
  };
  for (const scr of Object.values(model.screens)) {
    scr.opened_from.forEach((from) => link(from, scr.id));
    jumpsOf(scr).forEach((to) => link(scr.id, to));
  }
  return links;
}

interface Cluster { root: string; screens: string[]; parent: Map<string, string>; far: Map<string, number> }

export function planGroups(model: AppModel): Record<string, GroupRecord> {
  const ids = Object.keys(model.screens).sort(byId);
  if (!ids.length) return {};
  const links = linksOf(model);
  // spreading follows the way a person goes: from a screen to the ones it opens
  const near = (id: string) => ids.filter((to) => to !== id && (model.screens[to]!.opened_from.includes(id) || jumpsOf(model.screens[id]!).includes(to)));
  const clusters: Cluster[] = [];
  const owner = new Map<string, Cluster>();
  const seed = (screens: string[]) => {
    const fresh = screens.filter((s) => links.has(s) && !owner.has(s));
    if (!fresh.length) return;
    const cluster: Cluster = { root: fresh[0]!, screens: fresh, parent: new Map(), far: new Map() };
    fresh.forEach((s, i) => { owner.set(s, cluster); cluster.far.set(s, i ? 1 : 0); if (i) cluster.parent.set(s, fresh[0]!); });
    clusters.push(cluster);
  };
  if (ids.length < LEAST) seed(ids);
  else {
    seed(ids.filter((id) => model.screens[id]!.sign_in === 'not_needed'));
    for (const role of Object.keys(model.roles).sort(byId)) for (const place of model.roles[role]!.main_places) seed([place]);
  }
  // all seeds spread at once, one level at a time; the earlier seed wins a tie
  let edge = clusters.map((c) => [...c.screens]);
  while (edge.some((e) => e.length)) {
    edge = clusters.map((cluster, i) => {
      const next: string[] = [];
      for (const from of edge[i]!) for (const to of near(from)) {
        if (owner.has(to)) continue;
        owner.set(to, cluster);
        cluster.screens.push(to);
        cluster.parent.set(to, from);
        cluster.far.set(to, cluster.far.get(from)! + 1);
        next.push(to);
      }
      return next.sort(byId);
    });
  }
  const lost = ids.filter((id) => !owner.has(id)); // nothing links them to a seed
  if (lost.length) seed(lost);
  const split = clusters.flatMap(splitUp);
  mergeSmall(split, links);
  const groups: Record<string, GroupRecord> = {};
  split.forEach((c, i) => {
    groups[`G${i + 1}`] = { root: c.root, name: model.screens[c.root]!.title || model.screens[c.root]!.name, screens: orderInside(model, c) };
  });
  return groups;
}

/** Over 7: whole sub-trees in ID order until the next would pass 7; the rest forms the next group. */
function splitUp(cluster: Cluster): Cluster[] {
  if (cluster.screens.length <= MOST) return [cluster];
  const children = (id: string) => cluster.screens.filter((s) => cluster.parent.get(s) === id).sort(byId);
  const tree = (id: string): string[] => [id, ...children(id).flatMap(tree)];
  const out: Cluster[] = [];
  let open: string[] = [];
  const close = () => { if (open.length) out.push(part(open)); open = []; };
  const part = (screens: string[]): Cluster => ({ root: screens[0]!, screens, parent: cluster.parent, far: cluster.far });
  const take = (id: string) => {
    const whole = tree(id);
    if (open.length + whole.length <= MOST) { open.push(...whole); return; }
    if (whole.length <= MOST) { close(); open.push(...whole); return; }
    if (open.length >= MOST) close();
    open.push(id);
    children(id).forEach(take);
  };
  take(cluster.root);
  close();
  return out;
}

function mergeSmall(clusters: Cluster[], links: Map<string, Map<string, number>>): void {
  const between = (a: Cluster, b: Cluster) => a.screens.reduce((sum, s) => sum + b.screens.reduce((n, t) => n + (links.get(s)!.get(t) ?? 0), 0), 0);
  for (let i = 0; i < clusters.length;) {
    const small = clusters[i]!;
    let best = -1;
    let most = 0;
    if (small.screens.length < LEAST) clusters.forEach((other, j) => {
      const n = j === i || other.screens.length + small.screens.length > MOST ? 0 : between(small, other);
      if (n > most) { most = n; best = j; }
    });
    if (best < 0) { i += 1; continue; }
    const target = clusters[best]!;
    small.screens.forEach((s) => target.far.set(s, (small.far.get(s) ?? 0) + 1));
    target.screens.push(...small.screens);
    clusters.splice(i, 1);
    i = 0;
  }
}

/** Root, then distance, then how many screens open from it (more first), then ID. */
function orderInside(model: AppModel, c: Cluster): string[] {
  const opens = (id: string) => jumpsOf(model.screens[id]!).length;
  const rest = c.screens.filter((s) => s !== c.root);
  return [c.root, ...rest.sort((a, b) => (c.far.get(a) ?? 0) - (c.far.get(b) ?? 0) || opens(b) - opens(a) || byId(a, b))];
}

/** A screen added later joins the group it links to most; the others stay. Full or unlinked: a group of its own. */
export function groupForNew(model: AppModel, screen: string): string | null {
  const links = linksOf(model).get(screen) ?? new Map<string, number>();
  let best: string | null = null;
  let most = 0;
  for (const [id, group] of Object.entries(model.groups)) {
    const n = group.screens.reduce((sum, s) => sum + (links.get(s) ?? 0), 0);
    if (n > most && group.screens.length < MOST) { most = n; best = id; }
  }
  return best;
}

const componentsOn = (model: AppModel, id: string): Set<string> => new Set([
  ...Object.values(model.screens[id]!.layouts[model.screens[id]!.layout]?.zones ?? {}).flatMap((z) => z.components),
  ...Object.entries(model.components).filter(([, c]) => c.used_on.includes(id)).map(([name]) => name),
]);

/** The main role's first screen, then one detail screen and one form, preferring what it opens and what shows new components. */
export function pickExamples(model: AppModel): string[] {
  const ids = Object.keys(model.screens).sort(byId);
  if (!ids.length) return [];
  const roles = Object.values(model.roles).sort((a, b) => b.main_places.length - a.main_places.length);
  const first = roles.map((r) => r.first_screen).find((s): s is string => !!s && s in model.screens) ?? ids[0]!;
  const picked = [first];
  const kindOf = (id: string) => `${model.screens[id]!.family} ${model.screens[id]!.kind}`.toLowerCase();
  const isForm = (id: string) => /form|edit|write|create|new|sheet/.test(kindOf(id)) || Object.keys(model.screens[id]!.inputs).length >= 2;
  const isDetail = (id: string) => !isForm(id) && (/detail|page|view|show|item|one/.test(kindOf(id)) || model.screens[id]!.needs.length > 0);
  for (const fits of [isDetail, isForm]) {
    const seen = new Set(picked.flatMap((p) => [...componentsOn(model, p)]));
    const opened = new Set(picked.flatMap((p) => jumpsOf(model.screens[p]!)));
    const score = (id: string) => (opened.has(id) ? 100 : 0) + (kindOf(id) !== kindOf(first) ? 20 : 0)
      + [...componentsOn(model, id)].filter((c) => !seen.has(c)).length;
    const best = ids.filter((id) => !picked.includes(id) && fits(id)).sort((a, b) => score(b) - score(a) || byId(a, b))[0];
    if (best) picked.push(best);
  }
  if (picked.length < 2) { const other = ids.find((id) => !picked.includes(id)); if (other) picked.push(other); }
  return picked;
}

/** Outside the examples, the screen with the most parts, buttons and calls. */
export function pickHardScreen(model: AppModel): string | null {
  const examples = model.examples.length ? model.examples : pickExamples(model);
  const weight = (scr: ScreenModel) => Object.keys(scr.parts).length + Object.keys(scr.inputs).length + Object.keys(scr.actions).length
    + new Set(Object.values(scr.actions).map((a) => a.call).filter(Boolean)).size;
  return Object.values(model.screens).filter((s) => !examples.includes(s.id)).sort((a, b) => weight(b) - weight(a) || byId(a.id, b.id))[0]?.id ?? null;
}

/** Calls in the order they are built: readers before writers of the same area, areas with the most screens first. */
export function callOrder(model: AppModel): string[] {
  const reach = new Map<string, Set<string>>();
  for (const c of Object.values(model.calls)) c.screens.forEach((s) => reach.set(c.area, (reach.get(c.area) ?? new Set<string>()).add(s)));
  const size = (area: string) => reach.get(area)?.size ?? 0;
  return Object.keys(model.calls).sort((a, b) => {
    const [x, y] = [model.calls[a]!, model.calls[b]!];
    return size(y.area) - size(x.area) || byId(x.area, y.area) || Number(x.writes) - Number(y.writes) || byId(x.id, y.id) || byId(a, b);
  });
}
