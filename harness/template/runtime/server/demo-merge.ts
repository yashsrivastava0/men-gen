/** New demo data into a running preview (design 3.7): only untouched demo rows change, deleted ones stay away, user rows win. */
import type { DemoSetName } from '../contract';
import { contentOf } from './demo';
import type { Dump, Store } from './store/contract';
import type { Generated } from './types';

export async function mergeDemo(g: Generated, store: Store, set: DemoSetName, now: string): Promise<{ left: string[] }> {
  const fresh = contentOf(g, { base: set }, now), old = await store.dump(), next: Dump = { ...old }, left: string[] = [];
  const markOf = new Map((old._marks ?? []).map((m) => [m.id, String(m.mark)]));
  for (const thing of Object.keys(g.tables)) {
    const own = (old[thing] ?? []).filter((r) => markOf.get(`${thing}/${r.id}`) !== 'demo'), taken = new Set(own.map((r) => r.id));
    const add = (fresh[thing] ?? []).filter((r) => {
      const free = !taken.has(r.id) && markOf.get(`${thing}/${r.id}`) !== 'gone';
      if (!free) left.push(`${thing}/${r.id}`);
      return free;
    });
    next[thing] = [...own, ...add];
  }
  // a demo row that something still points at stays, though the new demo data no longer has it
  for (let again = true; again;) {
    again = false;
    for (const [thing, spec] of Object.entries(g.tables)) for (const [name, f] of Object.entries(spec.fields)) {
      if (f.type !== 'reference' || !f.refersTo) continue;
      for (const row of [...next[thing]!]) for (const id of [row[name]].flat().filter(Boolean)) {
        if (next[f.refersTo]!.some((r) => r.id === id)) continue;
        const lost = (old[f.refersTo] ?? []).find((r) => r.id === id);
        if (lost) { next[f.refersTo]!.push(lost); again = true; }
      }
    }
  }
  const marks = Object.keys(g.tables).flatMap((thing) => next[thing]!.map((r) => ({ id: `${thing}/${r.id}`, thing, row: r.id, mark: markOf.get(`${thing}/${r.id}`) === 'user' ? 'user' : 'demo' })));
  next._marks = [...marks, ...(old._marks ?? []).filter((m) => m.mark === 'gone')];
  await store.reset(next);
  return { left };
}
