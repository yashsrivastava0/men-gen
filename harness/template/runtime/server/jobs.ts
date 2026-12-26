/** Timed work (design 3.5): due jobs in order, each in its own transaction, a limited number for each tick. */
import { describeError } from './log';
import type { Change } from './store/contract';
import { addSeconds, toMs } from './times';
import { type CallContext, record } from './wrapper';

const MOST = 50, TRIES = 3;
export interface Jobs { tick(): Promise<void>; advance(ms: number): Promise<void> }
export function createJobs(c: CallContext): Jobs {
  let turn: Promise<void> = Promise.resolve();
  const run = async (): Promise<void> => {
    const { rows } = await c.store.read((tx) => tx.list('_jobs', { where: { state: 'waiting', due: { lte: c.clock.now() } }, order: ['due'], limit: MOST }));
    for (const job of rows) {
      try {
        const module = await c.generated.handlers[String(job.call)]?.(), work = module?.jobs?.[String(job.job)];
        if (!work) throw new Error(`the call ${job.call} has no job "${job.job}" in \`export const jobs\``);
        const changes: Change[] = [], now = c.clock.now(), user = String(job.user ?? '');
        await c.store.write(async (tx) => {
          changes.length = 0;
          if (!(await tx.remove('_jobs', job.id))) return;
          const who = await c.people.find(tx, user);
          await work({ values: job.values as Record<string, unknown>, tx, now, me: { userId: who?.row.id ?? '', role: who?.role ?? '', name: String(who?.row.name ?? ''), phone: '' }, send: c.services.sendFor(tx, now), later: c.services.laterFor(tx, String(job.call), user) });
          await record(tx, changes, { actor: 'server', role: '', call: String(job.call), req: '', tap: '', screen: '', version: c.version, at: now });
        }, { watch: (x) => { if (!x.thing.startsWith('_')) changes.push(x); } });
        await c.services.deliver();
      } catch (error) {
        c.log.line('error', { call: job.call, outcome: 'crash', job: job.job, error: describeError(error) });
        const tries = Number(job.tries ?? 0) + 1;
        await c.store.write(async (tx) => { if (await tx.get('_jobs', job.id)) await tx.change('_jobs', job.id, { tries, state: tries >= TRIES ? 'failed' : 'waiting', due: addSeconds(c.clock.now(), 60) }); });
      }
    }
  };
  const inTurn = (fn: () => Promise<void>): Promise<void> => { turn = turn.catch(() => {}).then(fn); return turn; };
  return {
    tick: () => inTurn(run),
    /** goes from one due job to the next, so each runs at its own time */
    advance: (ms) => inTurn(async () => {
      const goal = c.clock.ms() + ms;
      for (;;) {
        const next = (await c.store.read((tx) => tx.list('_jobs', { where: { state: 'waiting' }, order: ['due'], limit: 1 }))).rows[0];
        if (!next || toMs(String(next.due)) > goal) break;
        c.clock.advance(Math.max(0, toMs(String(next.due)) - c.clock.ms()));
        await run();
      }
      c.clock.advance(Math.max(0, goal - c.clock.ms()));
    }),
  };
}
