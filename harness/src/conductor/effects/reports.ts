/** The report of a fault the conductor opened itself (design 7.17): the same parts as the gate's. */
import { join } from 'node:path';
import type { FaultRecord, TaskRecord } from '../../contracts/index.ts';
import { appLogLines, earlierTries, messageOf, writeAtomic } from '../../core/index.ts';
import { FINAL } from '../decide/view.ts';
import type { Parts } from '../parts.ts';

export interface ReportOptions {
  /** console lines of the run that found them */
  seen?: string[];
  /** the task whose work was judged; none for a check of the whole app */
  task?: TaskRecord;
  /** false when the app does not build: there is nothing to take a picture of */
  picture?: boolean;
}

const changed = (t: TaskRecord | undefined): string => (t?.files ?? []).map((f) => `${f.action} ${f.path}`).join('\n');

/** A report that cannot be written is logged and stops nothing. */
export async function writeReports(p: Parts, faults: FaultRecord[], o: ReportOptions = {}): Promise<void> {
  const { d } = p;
  const pictures = new Map<string, string | undefined>();
  for (const f of faults) {
    try {
      const same = new Set(d.state.faults().filter((x) => x.key === f.key).map((x) => x.id));
      const tasks = d.state.tasks().filter((t) => FINAL.has(t.status));
      const before = tasks.filter((t) => (t.brief.faults as string[] | undefined)?.some((id) => same.has(id)));
      const touched = tasks.findLast((t) => t.files?.some((x) => f.screen !== null && x.path.startsWith(`frontend/screens/${f.screen}/`)))
        ?? tasks.findLast((t) => t.files?.length);
      const earlier = [
        ...(await Promise.all([...same].map((id) => earlierTries(d.paths.logs, id)))).flat(),
        ...before.map((t) => `${t.title}: ${t.outcome?.notes?.summary || t.outcome?.say || t.status}`),
      ];
      if (f.screen && o.picture !== false && !pictures.has(f.screen)) pictures.set(f.screen, await picture(p, f.screen, f.id, o.task));
      const shot = f.screen ? pictures.get(f.screen) : undefined;
      await writeAtomic(join(d.paths.logs, 'faults', `${f.id}.md`), d.checks.report(f, {
        task: o.task ?? null, tries: o.task?.tries[f.id] ?? 0, triesMax: d.config.settings.tries.per_fault,
        log: [...(o.seen ?? []), ...(await appLogLines(d.paths.logs, f.screen))].slice(-20), diff: changed(o.task ?? touched), earlier, ...(shot ? { shot } : {}),
      }));
    } catch (error) {
      d.state.log({ kind: 'error', result: 'fail', what: 'fault report not written', fault: f.id, why: messageOf(error) });
    }
  }
}

/** A picture of the screen as it failed, under the fault's name; none when no browser can take one. */
async function picture(p: Parts, screen: string, fault: string, task: TaskRecord | undefined): Promise<string | undefined> {
  const { d } = p;
  const appDir = task?.copy ?? d.paths.live;
  try {
    const seen = await d.trials.look({
      task: task ?? ({ id: 'tsk_report' } as TaskRecord), model: p.memory.model ?? await d.models.load(appDir), testsDir: d.paths.live, appDir, screen, device: 'web-small', signal: AbortSignal.timeout(90_000),
    });
    if (!seen.picture) return undefined;
    await writeAtomic(join(d.paths.shots, screen, `${fault}.png`), Buffer.from(seen.picture.base64, 'base64'));
    return `shots/${screen}/${fault}.png`;
  } catch {
    return undefined;
  }
}
