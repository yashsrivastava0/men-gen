/** Every demo row that no store would take, all at once: the store itself stops at the first. */
import type { DemoSetName } from '../contract';
import { contentOf, loadState } from './demo';
import { openStore } from './store';
import { referencesOf } from './store/checks';
import type { Generated } from './types';

export async function demoProblems(made: Generated, at: string): Promise<string[]> {
  const out = new Set<string>();
  for (const base of ['typical', 'full', 'broken', 'empty'] as DemoSetName[]) {
    try {
      const content = contentOf(made, { base }, at);
      let missing = 0;
      for (const [thing, rows] of Object.entries(content)) for (const row of rows) for (const ref of referencesOf(made.tables[thing]!, row)) {
        const there = content[ref.to] ?? [];
        if (there.some((r) => r.id === ref.id)) continue;
        missing += 1;
        out.add(`set "${base}": ${thing} "${row.id}" points with \`${ref.field}\` at ${ref.to} "${ref.id}", which is not in this set. ${there.length ? `Its ${ref.to} rows: ${there.slice(0, 20).map((r) => r.id).join(', ')}` : `It has no ${ref.to} rows`}.`);
      }
      if (missing) continue;
      const store = await openStore('memory', { tables: made.tables, shapeVersion: made.shapeVersion, appId: made.app.slug, appVersion: 'check', folder: '', flush: false });
      try { await loadState(made, store, { base }, at, 0); } finally { await store.close(); }
    } catch (error) {
      out.add(`set "${base}": ${(error instanceof Error ? error.message : String(error)).replace(/^error \w+: /, '')}`);
    }
  }
  return [...out];
}
