/** The light of the day. The background, the glass and the text colours follow it. */
export type Phase = "dawn" | "day" | "golden" | "night";
/** What the visitor chose: follow their clock, or one fixed light. */
export type TimeMode = "auto" | Phase;

export const PHASES: readonly Phase[] = ["dawn", "day", "golden", "night"] as const;

export const PHASE_LABEL: Record<Phase, string> = {
  dawn: "Morning",
  day: "Day",
  golden: "Golden hour",
  night: "Night",
};

export function isPhase(value: unknown): value is Phase {
  return typeof value === "string" && (PHASES as readonly string[]).includes(value);
}

/** Same rule as public/phase.js: 05:00-08:00 morning, 08:00-17:00 day, 17:00-19:30 golden hour, else night. */
export function phaseAt(date: Date): Phase {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 19.5) return "golden";
  return "night";
}

export function resolvePhase(mode: TimeMode, now: Date = new Date()): Phase {
  return mode === "auto" ? phaseAt(now) : mode;
}

/**
 * A ?tod= value in the address wins over everything (used for screenshots and demos). It is
 * remembered for the rest of the tab's session, so in-app links keep the same light.
 */
export function phaseFromUrl(search: string): Phase | null {
  const value = new URLSearchParams(search).get("tod");
  try {
    if (isPhase(value)) {
      sessionStorage.setItem("mobigen-tod", value);
      return value;
    }
    const kept = sessionStorage.getItem("mobigen-tod");
    return isPhase(kept) ? kept : null;
  } catch {
    return isPhase(value) ? value : null;
  }
}
