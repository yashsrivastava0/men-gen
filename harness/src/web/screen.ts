/** Everything the page shows about one screen: pictures, state, checklist, faults, and its sheet in plain words. */
import { join } from 'node:path';
import type { BuildPaths, Conductor, ScreenModel, StateStore } from '../contracts/index.ts';
import { readJson, redactDeep } from '../core/index.ts';
import { coverage } from './report.ts';
import { isPhonePicture, listShots, phoneShots, shotUrl } from './shots.ts';

export async function screenDetail(o: { paths: BuildPaths; state: StateStore; conductor: Conductor }, id: string): Promise<Record<string, unknown> | null> {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
  const tile = o.conductor.snapshot().tiles.find((t) => t.screen === id);
  if (!tile) return null;
  const model = await readJson<ScreenModel>(join(o.paths.live, 'shared/model/screens', `${id}.json`)).catch(() => null);
  const results = coverage(o.state.verifications().filter((v) => v.screen === id));
  const byItem = new Map(results.map((r) => [r.item, r]));
  const lines = Object.entries(model?.tests ?? {}).filter(([, t]) => !t.replaced_by).map(([key, t]) => {
    const item = byItem.has(key) ? key : key.startsWith(id) ? key : `${id}.${key}`;
    const result = byItem.get(item);
    byItem.delete(item);
    return { item, text: `${t.given} ${t.when} ${t.then}`.trim(), state: result?.state ?? 'not-run', message: result?.message ?? '' };
  });
  const rest = [...byItem.values()].map((r) => ({ item: r.item, text: r.check, state: r.state, message: r.message ?? '' }));
  const task = o.state.tasks().findLast((t) => t.screen === id && ['screen', 'example', 'fix', 'change'].includes(t.kind));
  return redactDeep({
    screen: id,
    title: tile.title,
    group: tile.group,
    state: tile.state,
    shot: shotUrl(tile.shot),
    shots: (await listShots(o.paths.shots, id)).filter((s) => !isPhonePicture(s.file)),
    phone: await phoneShots(o.paths, id),
    checklist: [...lines, ...rest],
    faults: o.state.faults().filter((f) => f.screen === id && f.status !== 'dropped')
      .map((f) => ({ id: f.id, check: f.check, message: f.message, status: f.status, attempts: f.attempts, expected: f.expected, got: f.got })),
    findings: o.state.findings().filter((f) => f.screen === id).map((f) => ({ note: f.note, weight: f.weight, status: f.status })),
    task: task ? { id: task.id, status: task.status, step: task.step, attempt: task.attempt, say: task.outcome?.say ?? '' } : null,
    sheet: model && {
      job: model.job,
      first_question: model.first_question,
      parts: model.order.parts.map((key) => ({ id: key, text: model.parts[key]?.what ?? '' })),
      actions: model.order.actions.map((key) => ({ id: key, text: `${model.actions[key]?.label ?? ''}: ${model.actions[key]?.does ?? ''}` })),
    },
  });
}
