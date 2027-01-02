/** Open faults become fix tasks: shared faults first, then one fixer for each screen (design 4.13). Pure. */
import type { FaultRecord, TaskRecord } from '../../contracts/index.ts';
import { overlap } from './start.ts';
import { byKey, FINAL, keyOf, type Action, type View } from './view.ts';

const UNSEEN = new Set(['2b', '3', '4', '5']);
const SHARED = /^(shared|frontend\/(kit|theme))\//;
export const areaOfFile = (file: string): 'look' | 'behaviour' => (file.startsWith('frontend/') ? 'look' : 'behaviour');
/** A broken kit part of the gallery names its place, not a file. */
const areaOfFault = (f: FaultRecord): 'look' | 'behaviour' => areaOfFile(f.file ?? (f.screen?.startsWith('kit.') ? 'frontend/kit/' : 'shared/'));
/** An error of the running preview (or its server staying down) that no screen of the app owns: no screen fixer can take it. */
const noScreen = (f: FaultRecord, v: View): boolean => (f.check === 'preview' || f.check === 'process') && !(f.screen && (!v.model || v.model.screens[f.screen]));

export function isShared(f: FaultRecord, all: FaultRecord[]): boolean {
  if (f.sorted_as === 'shared') return true;
  if (!f.file || !SHARED.test(f.file)) return false;
  return new Set(all.filter((o) => o.group === f.group).map((o) => o.screen)).size >= 2 || f.screen === null;
}

/** A shared file that came back to an old content, or a screen that passed and failed twice, fights with itself. */
export function oscillating(v: View): { file: string; screens: string[] } | null {
  const flips = new Map<string, number>();
  const last = new Map<string, string>();
  for (const r of v.verifications) {
    if (!r.screen || r.check !== 'recheck' || r.verdict === 'did-not-run') continue;
    if (last.get(r.screen) === 'pass' && r.verdict === 'fail') flips.set(r.screen, (flips.get(r.screen) ?? 0) + 1);
    last.set(r.screen, r.verdict);
  }
  const screens = [...flips].filter(([, n]) => n >= 2).map(([s]) => s).sort();
  const open = v.faults.filter((f) => f.status === 'open' && f.file && SHARED.test(f.file));
  const file = v.run.returnedFiles[0] ?? open.find((f) => f.screen && screens.includes(f.screen))?.file ?? null;
  if (!file || (screens.length === 0 && v.run.returnedFiles.length === 0)) return null;
  const touched = [...new Set([...screens, ...open.filter((f) => f.file === file && f.screen).map((f) => f.screen!)])].sort();
  return { file, screens: touched };
}

/** The file a task settles once for all its screens: made here (`frozen`) or by the request service (`freeze`). */
const settles = (t: TaskRecord): unknown => (t.brief.freeze as { file?: string } | undefined)?.file ?? t.brief.frozen;

export function repair(v: View): Action[] {
  const actions: Action[] = [];
  const phase = v.build.phase;
  const open = v.faults.filter((f) => f.status === 'open');
  const busy = v.tasks.filter((t) => !FINAL.has(t.status) && t.kind !== 'review');

  const fight = oscillating(v);
  if (fight && !byKey(v, `freeze:${fight.file}`) && !v.tasks.some((t) => settles(t) === fight.file)) {
    const needs = [fight.file, ...fight.screens.map((s) => `frontend/screens/${s}/`)];
    const holders = v.tasks.filter((t) => t.holds_lease && !FINAL.has(t.status) && overlap(t.lease, needs)).map((t) => t.id);
    actions.push({ do: 'create', task: {
      key: `freeze:${fight.file}`, kind: 'shared-fix', role: 'shared-fixer', phase, title: 'Settling two screens that need opposite things', area: areaOfFile(fight.file), screens: fight.screens,
      brief: { shared_fault: true, frozen: fight.file, faults: open.filter((f) => f.file === fight.file).map((f) => f.id), extra_paths: fight.screens.map((s) => `frontend/screens/${s}/`), strong: true, stop_first: holders },
    } });
    return actions;
  }

  // A fault group that used up its attempts is closed as unfixed and shown.
  const attempts = new Map<string, number>();
  for (const f of v.faults) attempts.set(f.group, (attempts.get(f.group) ?? 0) + f.attempts);
  // A repair that passed and did not help counts too: the preview finds such a fault again, without a failed `done`.
  // Found again after it was closed as fixed it has a new id: the key says that it is the same one.
  const keys = new Map(v.faults.map((f) => [f.id, f.key]));
  const names = (t: TaskRecord, f: FaultRecord): boolean => (t.brief.faults as string[] | undefined)?.some((id) => id === f.id || keys.get(id) === f.key) === true;
  const repairs = (f: FaultRecord): number => v.tasks.filter((t) => t.phase === phase && (t.status === 'done' || t.status === 'failed') && names(t, f)).length;
  // Before the first preview nobody looks on: a screen that fails on something else after each repair stops costing money too.
  const rounds = (f: FaultRecord): number => (!f.screen || !UNSEEN.has(phase) || isShared(f, open) ? 0 : v.tasks.filter((t) => t.phase === phase && (t.status === 'done' || t.status === 'failed') && keyOf(t).startsWith(`fix:${f.screen}#`)).length);
  const limit = v.settings.repairs.per_group;
  const spent = open.filter((f) => ((attempts.get(f.group) ?? 0) >= limit && !busy.some((t) => t.tries[f.id] !== undefined))
    || ((repairs(f) >= limit || rounds(f) >= v.settings.repairs.per_screen) && !busy.some((t) => names(t, f))));
  if (spent.length) actions.push({ do: 'close-faults', faults: spent.map((f) => f.id), status: 'unfixed' });

  const settling = new Set(busy.map(settles));
  const rest = open.filter((f) => !spent.includes(f) && !(f.file && settling.has(f.file))); // the settling task has those
  // one that a task has spent tries on stays with that task
  const shared = rest.filter((f) => isShared(f, rest) || (noScreen(f, v) && !busy.some((t) => t.tries[f.id] !== undefined)));
  for (const area of ['behaviour', 'look'] as const) {
    const faults = shared.filter((f) => areaOfFault(f) === area);
    if (faults.length === 0 || busy.some((t) => t.kind === 'shared-fix' && t.area === area)) continue;
    actions.push({ do: 'create', task: {
      key: nextKey(v, `shared-fix:${area}`), kind: 'shared-fix', role: 'shared-fixer', phase, title: 'Repairing a shared part', area, screens: [...new Set(faults.filter((f) => !noScreen(f, v)).map((f) => f.screen).filter((s): s is string => !!s))],
      brief: { shared_fault: true, faults: faults.map((f) => f.id) },
    } });
  }

  const sharedFiles = new Set(shared.flatMap((f) => f.file ?? []));
  const byScreen = new Map<string, FaultRecord[]>();
  for (const f of rest) {
    if (shared.includes(f) || noScreen(f, v) || !f.screen || (f.file && sharedFiles.has(f.file))) continue; // most of these vanish with the shared fix
    byScreen.set(f.screen, [...(byScreen.get(f.screen) ?? []), f]);
  }
  for (const [screen, faults] of byScreen) {
    const holder = busy.find((t) => t.screen === screen || (t.kind === 'fix' && t.screens.includes(screen)));
    if (holder) {
      const known = (holder.brief.faults as string[] | undefined) ?? [];
      const fresh = faults.filter((f) => !known.includes(f.id)).map((f) => f.id);
      if (holder.kind === 'fix' && fresh.length) actions.push({ do: 'join-faults', task: holder.id, faults: fresh });
      continue;
    }
    // a screen that stood only in the copy of a change that was given up, or that a change took out: nothing to repair
    const gone = v.model !== null && screen.startsWith('SCR-') && !v.model.screens[screen];
    if (gone || byKey(v, `screen:${screen}`)?.status === 'placeholder') {
      actions.push({ do: 'close-faults', faults: faults.map((f) => f.id), status: 'dropped' });
      continue;
    }
    const record = v.model?.screens[screen];
    actions.push({ do: 'create', task: {
      key: nextKey(v, `fix:${screen}`), kind: 'fix', role: 'fixer', phase, title: `Repairing ${record?.title ?? screen}`, screen, group: record?.group ?? null,
      brief: { faults: faults.map((f) => f.id), paths: [`frontend/screens/${screen}/`] },
    } });
  }

  // A waiting repair whose faults are all gone is not needed any more.
  for (const t of v.tasks) {
    const mine = t.brief.faults as string[] | undefined;
    if (t.kind === 'fix' && t.status === 'pending' && mine?.length && !mine.some((id) => open.some((f) => f.id === id) || (t.brief.left_open && v.faults.some((f) => f.id === id && f.status === 'unfixed')))) {
      actions.push({ do: 'end', task: t.id, status: 'cancelled', say: 'The fault went away with a shared repair.' });
    }
  }
  return actions;
}

/** Repairs may come back for the same screen, so each one has a number. */
function nextKey(v: View, base: string): string {
  return `${base}#${v.tasks.filter((t) => String(t.brief.key ?? '').startsWith(`${base}#`)).length + 1}`;
}
