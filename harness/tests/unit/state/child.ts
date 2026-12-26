/** Run by the crash tests in its own process: holds the lock, or writes until it is killed. */
import { buildPaths } from '../../../src/core/index.ts';
import { createState } from '../../../src/state/index.ts';
import { task } from '../workspace/setup.ts';

const [mode, builds] = process.argv.slice(2);
const state = await createState(buildPaths(builds!, 'app'));
await state.lock();
console.log('locked');
if (mode === 'hold') setInterval(() => globalThis.gc?.(), 50); // the lock must survive a caller that forgot it
for (let n = 1; mode === 'write'; n += 1) {
  const row = { n, filler: 'x'.repeat(20_000) };
  state.emit('log', { n });
  state.log({ kind: 'decision', result: 'ok', n });
  await Promise.all([
    state.saveTask(task('tsk_1', { attempt: n })), state.transcript('cnv_1').append(row), state.transcript('cnv_1').append(row),
    state.ledger.add({ ts: '', build: 'b', phase: '4', task: 'tsk_1', role: 'screen', job: 'screen', conversation: null, model: 'm', vendor: 'v', level: 'low', input: 0, output: 0, cache_read: 0, cache_write: 0, reasoning: 0, cost_micro_usd: 1, ok: true }),
    state.addPublication({ id: `pub_${n % 3}`, state: 'committed', tasks: [], commit: String(n), previous_commit: '', revision: null, app_version: null, at: '' }),
  ]);
  console.log(`saved ${n}`);
}
