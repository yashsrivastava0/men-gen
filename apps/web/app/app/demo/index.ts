import tableOrdering from "./scenarios/table-ordering.json";
import type { Scenario } from "./types";

/**
 * Every example scenario of the front-end demo. Add one by dropping a JSON file in scenarios/
 * and listing it here; the first one is the homepage example.
 */
export const SCENARIOS: readonly Scenario[] = [tableOrdering as Scenario];

export const HOME_SCENARIO: Scenario = SCENARIOS[0] as Scenario;

export function scenarioById(id: string | null | undefined): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

/**
 * Picks the example closest to what the person typed (demo only: the real product asks
 * Compass). Counts keyword hits; ties and no hits fall back to the homepage example.
 */
export function pickScenario(idea: string): Scenario {
  const text = ` ${idea.toLowerCase()} `;
  let best = HOME_SCENARIO;
  let bestScore = 0;
  for (const s of SCENARIOS) {
    const score = s.keywords.reduce((n, k) => (text.includes(k.toLowerCase()) ? n + 1 : n), 0);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}
