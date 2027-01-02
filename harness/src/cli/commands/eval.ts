/** `eval <app>`: the score card of a build as JSON, from the saved files. Also written to logs/eval.json. Changes nothing else. */
import { join } from 'node:path';
import type { TaskRecord } from '../../contracts/index.ts';
import { openTests, writeAtomic } from '../../core/index.ts';
import { appFolderName } from '../../compose/build-options.ts';
import type { CliContext } from '../context.ts';
import { EXIT, UsageError } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { readSaved, spendBy, type Saved } from '../saved-files.ts';
import { mustExist } from '../with-app.ts';

const usd = (micro: number): number => Math.round(micro / 100) / 10_000;
const count = <T>(list: T[], key: (item: T) => string): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const item of list) out[key(item)] = (out[key(item)] ?? 0) + 1;
  return out;
};
const main = (tasks: TaskRecord[], screen: string): TaskRecord | undefined => tasks.findLast((t) => t.screen === screen && (t.kind === 'screen' || t.kind === 'example'));

function screenRow(saved: Saved, screen: { id: string; title: string }) {
  const task = main(saved.tasks, screen.id);
  const all = saved.tasks.filter((t) => t.screen === screen.id);
  const calls = saved.ledger.filter((l) => l.task !== null && all.some((t) => t.id === l.task));
  const spent = spendBy(calls, []);
  const open = openTests(saved.tasks, saved.verifications).find((o) => o.screen === screen.id);
  return {
    screen: screen.id,
    title: screen.title,
    state: !task || task.status === 'pending' ? 'not built' : task.status,
    ...(open ? { failing_tests: open.failed.map((f) => f.id), of_tests: open.total } : {}), // done, but not right: these never count as passed
    tries: all.reduce((n, t) => n + t.done_failures, 0),
    restarts: all.reduce((n, t) => n + t.restarts, 0),
    turns: all.reduce((n, t) => n + t.used.turns, 0),
    seconds: Math.round(all.reduce((n, t) => n + t.used.active_ms, 0) / 1000),
    cost_usd: usd(spent[0]?.cost_micro_usd ?? 0),
    tokens: { input: spent[0]?.input ?? 0, cached: spent[0]?.cache_read ?? 0, written: spent[0]?.cache_write ?? 0, output: spent[0]?.output ?? 0 },
  };
}

export function scoreCard(saved: Saved) {
  const build = saved.build!;
  const screens = saved.screens.map((s) => screenRow(saved, s));
  const latest = [...new Map(saved.verifications.map((v) => [v.item, v])).values()]; // the newest result of each line
  const spent = saved.ledger.reduce((sum, l) => sum + l.cost_micro_usd, 0);
  const times = saved.log.map((l) => Date.parse(l.ts)).filter(Number.isFinite);
  return {
    app: build.app,
    phase: build.phase,
    status: build.status,
    paused_because: build.paused_because,
    screens: {
      total: screens.length,
      done: screens.filter((s) => s.state === 'done').length,
      placeholder: screens.filter((s) => s.state === 'placeholder').length,
      by_state: count(screens, (s) => s.state),
    },
    tasks: { total: saved.tasks.length, by_status: count(saved.tasks, (t) => t.status), by_role: count(saved.tasks, (t) => t.role) },
    tries: { failed_done: saved.tasks.reduce((n, t) => n + t.done_failures, 0), restarts: saved.tasks.reduce((n, t) => n + t.restarts, 0), worker_ends: count(saved.log.filter((l) => l.what === 'worker ended'), (l) => String(l.end)) },
    checks: { lines: latest.length, ...count(latest, (v) => (v.unsteady ? 'unsteady' : v.verdict)) },
    review: { findings: saved.findings.length, by_status: count(saved.findings, (f) => f.status), by_weight: count(saved.findings, (f) => f.weight) },
    faults: count(saved.faults, (f) => f.status),
    cost: {
      total_usd: usd(spent),
      calls: saved.ledger.length,
      failed_calls: saved.ledger.filter((l) => !l.ok).length,
      by_model: spendBy(saved.ledger, ['vendor', 'model']).map((s) => ({ vendor: s.vendor, model: s.model, calls: s.calls, usd: usd(s.cost_micro_usd), input: s.input, cached: s.cache_read, written: s.cache_write, output: s.output })),
      by_job: spendBy(saved.ledger, ['job']).map((s) => ({ job: s.job, calls: s.calls, usd: usd(s.cost_micro_usd) })),
    },
    time: {
      minutes_of_work: Math.round(saved.tasks.reduce((n, t) => n + t.used.active_ms, 0) / 6000) / 10,
      minutes_first_to_last: times.length ? Math.round((Math.max(...times) - Math.min(...times)) / 6000) / 10 : 0,
    },
    per_screen: screens,
  };
}

export async function evalApp(ctx: CliContext, o: { app: string }): Promise<number> {
  await mustExist(ctx, o.app);
  const root = join(ctx.buildsDir, appFolderName(o.app));
  const saved = await readSaved(root);
  if (!saved.build) throw new UsageError(`The build "${plain(o.app)}" was never started.`);
  const card = `${JSON.stringify(scoreCard(saved), null, 2)}\n`;
  await writeAtomic(join(root, 'logs', 'eval.json'), card);
  ctx.out(card.trimEnd());
  return EXIT.ok;
}
