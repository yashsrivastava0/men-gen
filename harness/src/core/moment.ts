/** The one special moment of a main journey: where it stands and in which style. The check asks for it, the starting code of a screen says it. */
import type { AppModel, JourneyRecord } from '../contracts/index.ts';

/** The styles every app has; the one beside them is the special one. */
const EVERYDAY = ['enter', 'press', 'confirm', 'swap'];

export const specialStyle = (model: AppModel): string => model.look.motion.find((style) => !EVERYDAY.includes(style.name))?.name ?? 'special';

export function mainJourneys(model: AppModel): [string, JourneyRecord][] {
  const taken = new Set<string>();
  return Object.entries(model.journeys).sort(([a], [b]) => a.localeCompare(b)).filter(([, journey]) => {
    const fresh = journey.who.filter((role) => !taken.has(role));
    fresh.forEach((role) => taken.add(role));
    return fresh.length > 0;
  });
}

/** The screen where "done when" comes true: where the last step leads, else the screen of the last step. */
export function momentScreen(model: AppModel, journey: JourneyRecord): string | null {
  const last = journey.steps.at(-1);
  if (!last) return null;
  const to = model.screens[last.screen]?.actions[last.action]?.leads_to;
  const screen = to && model.screens[to] ? to : last.screen;
  return model.screens[screen] ? screen : null;
}
