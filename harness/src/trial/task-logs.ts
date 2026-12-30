/** What the trials of one task said, for the tool `logs` (design 5.3). Kept in memory: a slot is emptied after use. */
import { short } from './common.ts';

export const SOURCES = ['server', 'console', 'app', 'bundler', 'build'] as const;
export type Source = (typeof SOURCES)[number];
const KEEP = 2000;

export class TaskLogs {
  private readonly lines = new Map<string, string[]>();
  private readonly read = new Map<string, number>();
  private readonly tried = new Set<string>();

  add(task: string, source: Source, lines: string[]): void {
    // the app's own lines come out of the server among its own (POST /_log); they are the source 'app'
    if (source === 'server' && lines.some((l) => l.includes('"source":"app"'))) {
      this.add(task, 'app', lines.filter((l) => l.includes('"source":"app"')));
      lines = lines.filter((l) => !l.includes('"source":"app"'));
    }
    this.tried.add(task);
    const key = `${task}|${source}`;
    const all = [...(this.lines.get(key) ?? []), ...lines.filter((l) => l.trim())];
    const cut = Math.max(0, all.length - KEEP);
    this.lines.set(key, all.slice(cut));
    this.read.set(key, Math.max(0, (this.read.get(key) ?? 0) - cut));
  }

  text(task: string, o: { source: string; contains?: string; request_id?: string; lines?: number }): string {
    if (!SOURCES.includes(o.source as Source)) return `error bad_args: there is no source '${o.source}'. Use one of: ${SOURCES.join(', ')}`;
    if (!this.tried.has(task)) return 'error not_found: this task has no trial yet. Run try, look or tap first';
    const key = `${task}|${o.source === 'bundler' ? 'build' : o.source}`;
    const all = this.lines.get(key) ?? [];
    const asks = [o.contains, o.request_id].filter((t): t is string => Boolean(t));
    const fresh = asks.length ? all.filter((l) => asks.every((a) => l.includes(a))) : all.slice(this.read.get(key) ?? 0);
    if (!asks.length) this.read.set(key, all.length);
    if (!fresh.length) return `${o.source}: nothing ${asks.length ? `with ${asks.join(' and ')}` : 'new since the last call'}`;
    const isError = (l: string) => /error|fail|refused|crash|exception/i.test(l);
    const max = Math.min(100, Math.max(1, o.lines ?? 100));
    const sorted = [...fresh.filter(isError), ...fresh.filter((l) => !isError(l))];
    const more = sorted.length > max ? [`[${sorted.length - max} more lines. Use contains to narrow]`] : [];
    return [...sorted.slice(0, max).map((l) => `${o.source}: ${short(l, 500)}`), ...more].join('\n');
  }

  forget(task: string): void {
    this.tried.delete(task);
    for (const source of SOURCES) {
      this.lines.delete(`${task}|${source}`);
      this.read.delete(`${task}|${source}`);
    }
  }
}
