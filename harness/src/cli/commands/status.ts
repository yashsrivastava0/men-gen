/** `status <app> [--json]`: where a build is. Changes nothing. */
import type { BuildSnapshot, QuestionRecord } from '../../contracts/index.ts';
import type { CliContext } from '../context.ts';
import { money } from '../context.ts';
import { EXIT } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { savedSnapshot } from '../saved-snapshot.ts';
import { findRunning } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';

/** With its ID, so that `answer` can name it. */
export const questionLine = (q: QuestionRecord): string => `Question ${plain(q.text)}  ${q.options.map(plain).join(' / ')}  [${q.id}]`;

/** Said first, and wherever a build is called finished. */
export const unprovenLines = (s: BuildSnapshot): string[] => [
  ...(s.honest.unproven?.length ? [`Not proven by tests: ${s.honest.unproven.map(plain).join(', ')}`] : []),
  ...(s.honest.failing ?? []).map((line) => `Not right yet: ${plain(line)}`),
];

export function statusLines(s: BuildSnapshot): string[] {
  const done = s.tiles.filter((t) => t.state === 'done').length;
  const phase = s.phases.find((p) => p.phase === s.build.phase);
  const working = s.tasks.filter((t) => t.status === 'running' || t.status === 'publishing');
  const stuck = s.tasks.filter((t) => !t.again && (t.status === 'blocked' || t.status === 'needs_user' || t.status === 'failed'));
  const open = s.questions.filter((q) => q.answer === null);
  return [
    `${plain(s.build.name)}  ${s.build.app_version}  ${s.build.status.replace('_', ' ')}${s.build.paused_because ? `: ${plain(s.build.paused_because)}` : ''}`,
    ...unprovenLines(s),
    `Phase    ${s.build.phase}${phase ? `  ${plain(phase.name)}` : ''}`,
    `Screens  ${done} of ${s.tiles.length} done${s.honest.placeholders.length ? `, ${s.honest.placeholders.length} placeholder` : ''}`,
    `Money    ${money(s.spent_micro_usd)} of ${money(s.budget_micro_usd)}`,
    ...(s.preview.url ? [`Preview  ${s.preview.url}`] : []),
    ...working.map((t) => `Working  ${plain(t.title)}: ${plain(t.step)}`),
    ...stuck.map((t) => `Stuck    ${plain(t.title)} (${t.status.replace('_', ' ')})  ${t.id}${t.why ? `\n         ${plain(t.why)}` : ''}`),
    ...open.map(questionLine),
  ];
}

export async function status(ctx: CliContext, o: { app: string; json: boolean }): Promise<number> {
  await mustExist(ctx, o.app);
  const print = (snapshot: BuildSnapshot) => {
    if (o.json) ctx.out(JSON.stringify(snapshot, null, 2));
    else for (const line of statusLines(snapshot)) ctx.out(line);
    return EXIT.ok;
  };
  const running = await findRunning(ctx.buildsDir, o.app);
  if (running) return print((await running.get<{ snapshot: BuildSnapshot }>('/api/snapshot')).snapshot);
  return withApp(ctx, o.app, async (harness) => print(await savedSnapshot(harness)));
}
