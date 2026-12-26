/** Finds and kills process groups that outlived a crashed harness, without hitting a process that got the same number later. */
import { spawnSync } from 'node:child_process';
import { uptime } from 'node:os';

export interface ProcessNote { pid: number; started: number; name: string }
interface Seen { pid: number; group: number; started: number }

function running(): Seen[] {
  const list = spawnSync('/bin/ps', ['-axo', 'pid=,pgid=,lstart='], { encoding: 'utf8', env: { LC_ALL: 'C', TZ: 'UTC' }, maxBuffer: 20_000_000 });
  if (list.status !== 0) return [];
  return list.stdout.split('\n').flatMap((line) => {
    const m = /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(line);
    return m ? [{ pid: Number(m[1]), group: Number(m[2]), started: Date.parse(`${m[3]} UTC`) }] : [];
  });
}

/** The start time has whole seconds, so two seconds of difference still mean the same process. */
function stillThere(notes: ProcessNote[]): number[] {
  const all = running();
  const booted = Date.now() - uptime() * 1000;
  return notes.filter((note) => {
    if (note.started < booted) return false;
    const leader = all.find((p) => p.pid === note.pid);
    if (leader) return leader.group === note.pid && Math.abs(leader.started - note.started) <= 2_000;
    return all.some((p) => p.group === note.pid && p.started >= note.started - 2_000);
  }).map((note) => note.pid);
}

export function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ESRCH' && code !== 'EPERM') throw error; // EPERM: only dead ones are left in the group
  }
}

export async function killNoted(notes: ProcessNote[]): Promise<number> {
  const found = stillThere(notes);
  for (const pid of found) signalGroup(pid, 'SIGKILL');
  for (let i = 0; i < 50 && stillThere(notes).length > 0; i += 1) await new Promise((r) => setTimeout(r, 50));
  return found.length;
}
