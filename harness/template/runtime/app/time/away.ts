/** Remembers when the app was out of sight, for `awaySince(moment)`: the longest such time in seconds. */
export function createAway(now: () => number) {
  const started = now();
  const spans: { from: number; to: number }[] = [];
  let hiddenAt: number | null = null;
  return {
    hide() { if (hiddenAt === null) hiddenAt = now(); },
    show() { if (hiddenAt !== null) { spans.push({ from: hiddenAt, to: now() }); hiddenAt = null; } },
    since(moment: string): number {
      const from = Date.parse(moment);
      if (Number.isNaN(from)) return 0;
      if (Math.floor(from / 1000) < Math.floor(started / 1000)) return Infinity; // the app was closed since then
      const all = hiddenAt === null ? spans : [...spans, { from: hiddenAt, to: now() }];
      const longest = all.reduce((most, s) => Math.max(most, s.to - Math.max(s.from, from)), 0);
      return Math.floor(longest / 1000);
    },
  };
}
