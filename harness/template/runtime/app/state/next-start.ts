/** What failed and is done again when the app opens (`atNextStart`): data, not a function; one user's; gone after a clear answer. */
import { type Kept, keyOf, type Place, readJson } from './kept';
export interface StoredJob { call: string; values: Record<string, unknown>; mark: string }
interface Ports { phone: Kept; place(): Place; user(): string | null; send(job: StoredJob): Promise<{ ok: boolean; code: string }> }
export function createNextStart(ports: Ports) {
  const key = (user: string | null) => keyOf(ports.place(), user, 'next_start');
  const read = (user: string | null): StoredJob[] => {
    const list = readJson(ports.phone, key(user), () => {});
    return Array.isArray(list) ? (list as StoredJob[]).filter((j) => typeof j?.call === 'string' && typeof j.mark === 'string') : [];
  };
  const write = (user: string | null, jobs: StoredJob[]) => { if (jobs.length > 0) ports.phone.write(key(user), JSON.stringify(jobs)); else ports.phone.remove(key(user)); };
  return {
    add(job: StoredJob) { const u = ports.user(); write(u, [...read(u).filter((j) => j.mark !== job.mark), job]); },
    jobs: () => read(ports.user()),
    drop: (user: string | null) => write(user, []),
    async run() {
      const u = ports.user();
      for (const job of read(u)) {
        const r = await ports.send(job);
        if (ports.user() !== u) return;
        if (r.ok || r.code !== '') write(u, read(u).filter((j) => j.mark !== job.mark));
      }
    },
  };
}
