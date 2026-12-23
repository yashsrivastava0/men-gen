/**
 * How long ago, in plain words: "just now", "2 minutes ago", "yesterday", "3 weeks ago", then a date
 * ("4 Nov 2026").
 */
export function timeAgo(at: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return plural(Math.max(1, m), "minute");
  const h = Math.floor(m / 60);
  if (h < 24) return plural(h, "hour");
  const d = Math.floor(h / 24);
  if (d === 1) return "yesterday";
  if (d < 7) return plural(d, "day");
  if (d < 30) return plural(Math.floor(d / 7), "week");
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Newest first. */
export const sortByUpdated = <T extends { updatedAt: number }>(projects: readonly T[]): T[] =>
  [...projects].sort((a, b) => b.updatedAt - a.updatedAt);
