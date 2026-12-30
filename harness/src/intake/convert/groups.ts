/** Groups of 3 to 7 screens, the example screens and the first hard screen (design 2.11). Code only: same input, same groups. */
import type { GroupRecord, RoleRecord, ScreenModel } from '../../contracts/index.ts';

const MAX = 7;
const MIN = 3;
type Screens = Record<string, ScreenModel>;

/** From a screen to the ones it opens. */
function linksOf(screens: Screens): Map<string, string[]> {
  const links = new Map(Object.keys(screens).sort().map((id) => [id, new Set<string>()]));
  const add = (a: string, b: string) => {
    if (a === b || !links.has(a) || !links.has(b)) return;
    links.get(a)!.add(b);
  };
  for (const s of Object.values(screens)) {
    s.opened_from.forEach((from) => add(from, s.id));
    Object.values(s.moments).forEach((m) => add(s.id, m.leads_to));
    for (const a of Object.values(s.actions)) {
      [a.leads_to, ...a.other_ways.map((o) => o.leads_to), ...Object.values(a.failures).map((f) => f.leads_to)].forEach((to) => add(s.id, to));
    }
  }
  return new Map([...links].map(([id, set]) => [id, [...set].sort()]));
}

export function groups(screens: Screens, roles: Record<string, RoleRecord>): Record<string, GroupRecord> {
  const ids = Object.keys(screens).sort();
  const links = linksOf(screens);
  const owner = new Map<string, { group: number; parent: string; depth: number }>();
  const gettingIn = ids.filter((id) => screens[id]!.sign_in === 'not_needed');
  const main = [...new Set(Object.values(roles).flatMap((r) => r.main_places))].filter((id) => !gettingIn.includes(id));
  const seeds = [gettingIn, ...main.map((id) => [id])].filter((seed) => seed.length > 0);
  if (seeds.length === 0 && ids[0]) seeds.push([ids[0]]);
  seeds.forEach((seed, group) => seed.forEach((id) => owner.set(id, { group, parent: id === seed[0] ? '' : seed[0]!, depth: id === seed[0] ? 0 : 1 })));
  let front = seeds.map((seed) => seed);
  for (let depth = 1; front.some((f) => f.length); depth += 1) {
    front = front.map((from, group) => from.flatMap((id) => (links.get(id) ?? []).filter((next) => {
      if (owner.has(next)) return false;
      owner.set(next, { group, parent: id, depth: depth + 1 });
      return true;
    })));
  }
  const members = seeds.map((seed, group) => ({ root: seed[0]!, ids: ids.filter((id) => owner.get(id)?.group === group) }));
  const lost = ids.filter((id) => !owner.has(id));
  if (lost[0]) members.push({ root: lost[0], ids: lost });

  const sized = merge(members.flatMap((m) => split(m, owner)), links);
  const opens = (id: string) => Object.values(screens).filter((s) => s.opened_from.includes(id)).length;
  return Object.fromEntries(sized.map((g, i) => [`G${i + 1}`, {
    root: g.root, name: screens[g.root]!.title,
    screens: [g.root, ...g.ids.filter((id) => id !== g.root)
      .sort((a, b) => (owner.get(a)?.depth ?? 0) - (owner.get(b)?.depth ?? 0) || opens(b) - opens(a) || (a < b ? -1 : 1))],
  }]));
}

interface Part { root: string; ids: string[] }

/** Whole sub-trees in ID order until the next would pass the limit; the rest is the next group. */
function split(group: Part, owner: Map<string, { parent: string }>): Part[] {
  if (group.ids.length <= MAX) return [group];
  const tree = (id: string): string[] => [id, ...group.ids.filter((x) => owner.get(x)?.parent === id).flatMap(tree)];
  const first: Part = { root: group.root, ids: [group.root] };
  const rest: Part[] = [];
  for (const child of group.ids.filter((x) => x !== group.root && (owner.get(x)?.parent || group.root) === group.root)) {
    const branch = tree(child);
    const last = rest.at(-1);
    if (rest.length === 0 && first.ids.length + branch.length <= MAX) first.ids.push(...branch);
    else if (branch.length > MAX) rest.push(...split({ root: child, ids: branch }, owner));
    else if (last && last.ids.length + branch.length <= MAX) last.ids.push(...branch);
    else rest.push({ root: child, ids: branch });
  }
  return [first, ...rest];
}

/** A small group joins the one it links to most, when the two fit together. */
function merge(all: Part[], links: Map<string, string[]>): Part[] {
  const out = all.map((g) => ({ root: g.root, ids: [...g.ids] }));
  const between = (a: string[], b: string[]) => a.flatMap((id) => links.get(id) ?? []).filter((id) => b.includes(id)).length;
  for (const small of [...out]) {
    if (small.ids.length >= MIN) continue;
    const best = out.filter((g) => g !== small && g.ids.length + small.ids.length <= MAX)
      .map((g) => ({ g, n: between(small.ids, g.ids) + between(g.ids, small.ids) }))
      .sort((a, b) => b.n - a.n)[0];
    if (!best || best.n === 0) continue;
    best.g.ids.push(...small.ids);
    out.splice(out.indexOf(small), 1);
  }
  return out;
}

const weight = (s: ScreenModel) => Object.keys(s.parts).length + Object.keys(s.actions).length
  + new Set(Object.values(s.actions).map((a) => a.call).filter(Boolean)).size;

/** The main role's first screen, one detail screen and one form that it opens. */
export function examples(screens: Screens, roles: Record<string, RoleRecord>): string[] {
  const ids = Object.keys(screens).sort();
  const first = Object.values(roles).map((r) => r.first_screen).find((id) => id && screens[id]) ?? ids[0];
  if (!first) return [];
  const near = new Set(Object.values(screens[first]!.actions).flatMap((a) => [a.leads_to, ...a.other_ways.map((o) => o.leads_to)]));
  const pick = (test: (s: ScreenModel) => boolean) => [...ids.filter((id) => near.has(id)), ...ids]
    .find((id) => id !== first && test(screens[id]!));
  const detail = pick((s) => /detail/.test(s.family));
  const form = pick((s) => /form|edit|write|create/.test(s.family));
  return [...new Set([first, detail, form].filter((id): id is string => !!id))];
}

export function hardScreen(screens: Screens, picked: string[]): string | null {
  return Object.values(screens).filter((s) => !picked.includes(s.id))
    .sort((a, b) => weight(b) - weight(a) || (a.id < b.id ? -1 : 1))[0]?.id ?? null;
}
