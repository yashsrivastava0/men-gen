/**
 * The light of the meadow: day or night, as in ChatGPT's V3 "Living Meadow". The background, the
 * glass and the text colours follow it through <html data-phase>.
 */
export type Phase = "day" | "night";

export const PHASES: readonly Phase[] = ["day", "night"] as const;

export const PHASE_LABEL: Record<Phase, string> = {
  day: "Day",
  night: "Night",
};

export function isPhase(value: unknown): value is Phase {
  return typeof value === "string" && (PHASES as readonly string[]).includes(value);
}

/** Session storage key of a ?tod= light given in the address (public/phase.js uses the same). */
const OVERRIDE_KEY = "mobigen-tod";
/** The visitor used the sun and moon button in this page load: their choice beats the address. */
let visitorChose = false;

/**
 * A ?tod=day or ?tod=night in the address wins over the saved choice (screenshots and demos). It is
 * kept for the rest of the tab's session, so in-app links keep the same light, until the visitor
 * changes the light themselves (clearPhaseOverride).
 */
export function phaseFromUrl(search: string): Phase | null {
  if (visitorChose) return null;
  const value = new URLSearchParams(search).get("tod");
  try {
    if (isPhase(value)) {
      sessionStorage.setItem(OVERRIDE_KEY, value);
      return value;
    }
    const kept = sessionStorage.getItem(OVERRIDE_KEY);
    return isPhase(kept) ? kept : null;
  } catch {
    return isPhase(value) ? value : null;
  }
}

/** The visitor chose a light with the sun and moon button: the address no longer decides. */
export function clearPhaseOverride(): void {
  visitorChose = true;
  try {
    sessionStorage.removeItem(OVERRIDE_KEY);
  } catch {
    // storage blocked: nothing was kept
  }
}
