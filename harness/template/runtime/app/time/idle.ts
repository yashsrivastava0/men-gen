/** The "app is idle" signal (design 3.2): counts everything still busy, by name. Endless loops are never counted. */
export function createIdle(realTimer: (fn: () => void, ms: number) => unknown = setTimeout) {
  const busy = new Map<string, number>();
  const watchers = new Set<() => void>();
  const tell = () => { for (const w of [...watchers]) w(); };
  const names = () => [...busy.entries()].map(([n, c]) => (c > 1 ? `${n} (${c})` : n));
  /** Reports the start of something; the returned function reports its end, once. */
  const begin = (name: string): (() => void) => {
    busy.set(name, (busy.get(name) ?? 0) + 1);
    let open = true;
    return () => {
      if (!open) return;
      open = false;
      const left = (busy.get(name) ?? 1) - 1;
      if (left > 0) busy.set(name, left); else busy.delete(name);
      tell();
    };
  };
  return {
    begin,
    names,
    /** Kit motion: endless loops (a shimmer) do not count. */
    trackMotion: (name: string, o: { endless?: boolean } = {}) => (o.endless ? () => {} : begin(`motion ${name}`)),
    idle(timeoutMs = 10_000): Promise<{ idle: boolean; waitingFor: string[] }> {
      return new Promise((resolve) => {
        let over = false;
        const finish = (idle: boolean) => { if (over) return; over = true; watchers.delete(look); resolve({ idle, waitingFor: idle ? [] : names() }); };
        // Two quiet turns: an answer that has just arrived may start the next call or a redraw.
        const look = () => { if (busy.size === 0) realTimer(() => { if (busy.size === 0) realTimer(() => { if (busy.size === 0) finish(true); }, 0); }, 0); };
        watchers.add(look);
        look();
        realTimer(() => finish(false), timeoutMs);
      });
    },
  };
}
export type Idle = ReturnType<typeof createIdle>;
