/** A change of looks on the page: before and after, and Keep or Undo, because no test proves a look (design 8.5). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BuildPaths, ChangeRecord, Conductor, StateStore } from '../contracts/index.ts';

export interface LookCard {
  before: string | null; after: string | null; // picture addresses; null when no picture could be taken
  changed: boolean | null;
  size: { before: string; after: string } | null;
  decided: 'kept' | 'undone' | null;
  can_undo: boolean; // only the newest version: a newer one may rest on it
}
interface SavedPlan { reading?: { kind?: string } | null; undone_by?: string | null; proof?: { screen: string; before: string; after: string; changed: boolean; size?: { before: string; after: string } } | null }

/** What the user's click is remembered as, in the conversation. */
const SAID = { keep: 'Keep it.', undo: 'Undo it.' };
const RUNNING = ['planning', 'asking', 'building', 'publishing'];

/** The card of one finished change; null when it is no change of looks. */
export function lookOf(o: { paths: BuildPaths; state: Pick<StateStore, 'chat'> }, change: ChangeRecord, now: { version: string; changes: ChangeRecord[] }): LookCard | null {
  if (change.status !== 'done' || !/^[A-Za-z0-9_]+$/.test(change.id)) return null;
  let plan: SavedPlan;
  try {
    plan = JSON.parse(readFileSync(join(o.paths.state, 'change-plans', `${change.id}.json`), 'utf8')) as SavedPlan;
  } catch {
    return null; // no plan: nothing is known about this change
  }
  if (plan.reading?.kind !== 'look') return null;
  const said = o.state.chat().filter((m) => m.from === 'user' && m.change === change.id).slice(1).map((m) => m.text); // the first is the wish
  const p = plan.proof;
  const url = (file: string) => `/api/shot/${p!.screen}/${encodeURIComponent(file)}`;
  return {
    before: p ? url(p.before) : null,
    after: p ? url(p.after) : null,
    changed: p ? p.changed : null,
    size: p?.size ?? null,
    decided: said.includes(SAID.undo) || plan.undone_by ? 'undone' : said.includes(SAID.keep) ? 'kept' : null,
    can_undo: change.after_version === now.version && !now.changes.some((c) => RUNNING.includes(c.status)),
  };
}

export function createLookActions(o: { paths: BuildPaths; state: Pick<StateStore, 'chat' | 'say'>; conductor: Conductor }) {
  const busy = new Set<string>();
  return async (what: 'keep' | 'undo', id: string): Promise<{ ok: boolean; say: string }> => {
    const s = o.conductor.snapshot();
    const change = s.changes.find((c) => c.id === id);
    const card = change && lookOf(o, change, { version: s.build.app_version, changes: s.changes });
    if (!change || !card) return { ok: false, say: 'There is no change of looks to decide about.' };
    if (card.decided) return { ok: false, say: card.decided === 'kept' ? 'You already kept it.' : 'It is already undone.' };
    if (busy.has(id)) return { ok: false, say: 'This is being done.' };
    if (what === 'undo' && !card.can_undo) return { ok: false, say: 'There is a newer version since. Say what to change instead.' };
    busy.add(id);
    try {
      const answer = what === 'keep' ? { ok: true, say: `Kept. It stays in ${change.after_version}.` }
        : await o.conductor.act({ do: 'restore', version: change.before_version, data: 'keep' });
      if (answer.ok) await o.state.say({ from: 'user', text: SAID[what], change: id });
      return answer;
    } finally {
      busy.delete(id);
    }
  };
}
