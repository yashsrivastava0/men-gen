/** Requirement 15: the conductor's own lines about a task name its screen and try. */
import { expect, it } from 'vitest';
import { live, newDisk, play } from './pretend.ts';

async function linesOf(kind: 'stalled' | 'paused', why?: string): Promise<Record<string, unknown>[]> {
  const lines: Record<string, unknown>[] = [];
  let once = true;
  const l = live(newDisk(), {
    log: (line) => void lines.push(line), ...(why ? { why } : {}),
    worker: (_spec, key) => (once && key === 'screen:SCR-002' ? ((once = false), kind) : null),
  });
  await play(l);
  return lines;
}

it('a try that code counts at a limit leaves a line with screen and try', async () => {
  expect((await linesOf('stalled')).find((l) => l['kind'] === 'check')).toMatchObject({ result: 'fail', screen: 'SCR-002', role: 'screen', try: 1 });
});
it('a lost worker is logged with its screen', async () => {
  expect((await linesOf('paused', 'restart: it crashed')).find((l) => l['what'] === 'worker lost')).toMatchObject({ screen: 'SCR-002', why: 'it crashed' });
});
