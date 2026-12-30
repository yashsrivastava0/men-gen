/** Two shared changes that undo each other: the part is frozen and one strong fixer takes it (design 4.13, oscillation). */
import type { TaskRecord } from '../../contracts/index.ts';
import { FINAL_STATUSES } from '../../contracts/index.ts';
import { contains, sha256 } from '../../core/index.ts';
import type { ChangesDeps } from '../deps.ts';

export interface Frozen { file: string; why: string; screens: string[] }

/** Worked out from the saved revisions every time, so it survives a restart. */
export async function frozenParts(deps: ChangesDeps): Promise<Frozen[]> {
  const notes = deps.state.revisions().filter((n) => n.kind === 'shared_note' && n.commit);
  const history = new Map<string, { hash: string; screens: string[] }[]>();
  const frozen = new Map<string, Frozen>();
  for (const note of notes) {
    for (const file of note.files) {
      const body = await deps.workspace.showFile(deps.paths.live, note.commit, file);
      if (body === null) continue;
      const rows = history.get(file) ?? [];
      const hash = sha256(body);
      const earlier = rows.findIndex((r) => r.hash === hash);
      if (earlier >= 0 && rows.slice(earlier + 1).some((r) => r.hash !== hash)) {
        frozen.set(file, { file, why: 'it went back to a content it had before', screens: [...new Set([...rows.flatMap((r) => r.screens), ...note.requests])] });
      }
      rows.push({ hash, screens: note.requests });
      history.set(file, rows);
    }
  }
  for (const [screen, files] of flippedScreens(deps)) {
    for (const file of files) if (!frozen.has(file)) frozen.set(file, { file, why: `${screen} failed again after passing twice`, screens: [screen] });
  }
  return [...frozen.values()];
}

/** pass, fail, pass, fail, with a shared change just before each fail. */
function flippedScreens(deps: ChangesDeps): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const items = new Map<string, { screen: string; verdict: string; at: string }[]>();
  for (const v of deps.state.verifications()) {
    if (!v.screen || v.unsteady || v.verdict === 'did-not-run') continue;
    const rows = items.get(v.item) ?? [];
    if (rows.at(-1)?.verdict !== v.verdict) rows.push({ screen: v.screen, verdict: v.verdict, at: v.at });
    items.set(v.item, rows);
  }
  const notes = deps.state.revisions().filter((n) => n.kind === 'shared_note');
  for (const rows of items.values()) {
    const last = rows.slice(-4);
    if (last.length < 4 || last[3]!.verdict !== 'fail') continue;
    const between = (a: string, b: string) => notes.filter((n) => n.at > a && n.at <= b);
    const first = between(last[0]!.at, last[1]!.at);
    const second = between(last[2]!.at, last[3]!.at);
    if (!first.length || !second.length) continue;
    const files = second.flatMap((n) => n.files).filter((f) => first.some((n) => n.files.includes(f)));
    if (files.length) out.set(rows[0]!.screen, [...new Set(files)]);
  }
  return out;
}

export function freezeTasks(deps: ChangesDeps, frozen: Frozen[]): Partial<TaskRecord>[] {
  const tasks = deps.state.tasks();
  return frozen
    // `brief.frozen` is the conductor's own task for the same thing (conductor/decide/repair): one for each file
    .filter((f) => !tasks.some((t) => (t.brief.freeze as { file?: string } | undefined)?.file === f.file || t.brief.frozen === f.file))
    .map((f) => {
      const lease = [f.file, ...f.screens.map((s) => `frontend/screens/${s}/`)];
      return {
        kind: 'fix', role: 'fixer', priority: 0, title: `Settle ${f.file} once for all its screens`, screens: f.screens, lease,
        brief: {
          freeze: f, strong: true, areas: [],
          stop_first: tasks.filter((t) => t.holds_lease && !FINAL_STATUSES.includes(t.status) && t.lease.some((l) => lease.some((x) => contains(x, l) || contains(l, x)))).map((t) => t.id),
          goal: 'Shared changes undid each other here. Make one version that every named screen works with.',
        },
      };
    });
}
