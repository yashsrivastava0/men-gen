import clinicAppointments from "./scenarios/clinic-appointments.json";
import siteSafety from "./scenarios/site-safety.json";
import tableOrdering from "./scenarios/table-ordering.json";
import yogaStudio from "./scenarios/yoga-studio.json";
import type { Scenario } from "./types";

/**
 * Every example scenario of the front-end demo. Add one by dropping a JSON file in scenarios/
 * and listing it here; the first one is the homepage example.
 */
export const SCENARIOS: readonly Scenario[] = [
  tableOrdering as Scenario,
  yogaStudio as Scenario,
  siteSafety as Scenario,
  clinicAppointments as Scenario,
];

export const HOME_SCENARIO: Scenario = SCENARIOS[0] as Scenario;

export function scenarioById(id: string | null | undefined): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A keyword as a whole word or phrase, also in the plural ("class" finds "classes", not "classic"). */
function keywordPattern(keyword: string): RegExp {
  const words = keyword.trim().toLowerCase().split(/\s+/).map(escapeRegex).join("\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${words}(?:s|es)?(?![\\p{L}\\p{N}])`, "u");
}

/** How well an idea matches a scenario: one point per keyword found, two for a phrase. */
export function scenarioScore(scenario: Scenario, idea: string): number {
  const text = idea.toLowerCase();
  return scenario.keywords.reduce((n, k) => {
    if (!keywordPattern(k).test(text)) return n;
    return n + (k.trim().includes(" ") ? 2 : 1);
  }, 0);
}

/**
 * Picks the example closest to what the person typed (demo only: the real product asks
 * Compass). Whole-word keyword hits decide; ties keep the earlier scenario, and an idea that
 * matches nothing falls back to the homepage example.
 */
export function pickScenario(idea: string): Scenario {
  let best = HOME_SCENARIO;
  let bestScore = 0;
  for (const s of SCENARIOS) {
    const score = scenarioScore(s, idea);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}
