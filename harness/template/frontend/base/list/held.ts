/** Which rows keep their place for a moment after they are gone. Plain reckoning; the time is in held-rows.ts. */
export interface HeldRow<T> { key: string; item: T; leaving: boolean }
export interface Leaving<T> { key: string; item: T; /** the place it had */ at: number }

/** Rows that were touched and are gone now stay; one that came back is an ordinary row again. The same list when nothing changed. */
export function stillLeaving<T>(before: readonly T[], now: readonly T[], leaving: readonly Leaving<T>[], touched: ReadonlySet<string>, keyOf: (item: T) => string): readonly Leaving<T>[] {
  const there = new Set(now.map(keyOf));
  const gone = before.flatMap((item, at) => {
    const key = keyOf(item);
    return there.has(key) || !touched.has(key) ? [] : [{ key, item, at }];
  });
  const kept = leaving.filter((row) => !there.has(row.key) && !gone.some((other) => other.key === row.key));
  return gone.length === 0 && kept.length === leaving.length ? leaving : [...kept, ...gone];
}

export function withLeaving<T>(items: readonly T[], leaving: readonly Leaving<T>[], keyOf: (item: T) => string): HeldRow<T>[] {
  const rows: HeldRow<T>[] = items.map((item) => ({ key: keyOf(item), item, leaving: false }));
  for (const row of [...leaving].sort((a, b) => a.at - b.at)) {
    if (!rows.some((other) => other.key === row.key)) rows.splice(Math.min(row.at, rows.length), 0, { key: row.key, item: row.item, leaving: true });
  }
  return rows;
}
