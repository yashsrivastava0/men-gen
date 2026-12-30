/** The faults of a build, newest first, each with the fault file the gate wrote for it. Everything is redacted. */
import { realpath } from 'node:fs/promises';
import { join, sep } from 'node:path';
import type { FaultRecord } from '../contracts/index.ts';
import { redact, redactDeep } from '../core/index.ts';
import { readStart } from './files.ts';
import type { StudioFaults } from './types.ts';

const MOST = 60;
const REPORT_MAX = 6000;
const ID = /^[A-Za-z0-9_-]{1,80}$/;

async function reportOf(logs: string, id: string): Promise<string | null> {
  if (!ID.test(id)) return null;
  try {
    const folder = await realpath(join(logs, 'faults'));
    const real = await realpath(join(folder, `${id}.md`));
    if (!real.startsWith(folder + sep)) return null; // a link that leads out
    const read = await readStart(real, 64_000);
    // redact first, cut second: a key must not be cut in half and slip through
    return read ? redact(read.bytes.toString('utf8')).slice(0, REPORT_MAX) : null;
  } catch {
    return null; // none was written
  }
}

export async function studioFaults(faults: FaultRecord[], logs: string): Promise<StudioFaults> {
  const newest = [...faults].sort((a, b) => b.last_seen.localeCompare(a.last_seen)).slice(0, MOST);
  return {
    faults: await Promise.all(newest.map(async (f) => ({
      ...redactDeep({
        id: f.id, screen: f.screen, check: f.check, file: f.file, message: f.message, status: f.status,
        attempts: f.attempts, expected: f.expected, got: f.got, at: f.last_seen,
      }),
      report: await reportOf(logs, f.id),
    }))),
  };
}
