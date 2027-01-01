/**
 * One special moment on each main journey (M5): where the journey comes true, something moves in the look's own special
 * style. A main journey is the first one of a role, since a book marks none. Only asked in prompts until now.
 */
import { join } from 'node:path';
import type { AppModel, JourneyRecord, Problem } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';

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

type Read = (path: string) => Promise<string | null>;

/** Does a file of this screen, or a part of the app it takes from @kit, move in the style? */
async function movesThere(appDir: string, screen: string, style: string, read: Read): Promise<boolean> {
  const moves = new RegExp(`motion=(["']${style}["']|\\{[^}\\n]*["']${style}["'])|useMotion\\(\\s*["']${style}["']`);
  const dir = `frontend/screens/${screen}`;
  for (const file of (await listFiles(join(appDir, dir))).filter((name) => /\.tsx?$/.test(name))) {
    const text = await read(`${dir}/${file}`);
    if (text === null) continue;
    if (moves.test(text)) return true;
    const taken = [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]@kit['"]/g)].flatMap((found) => found[1]!.split(',').map((name) => name.trim().split(/\s+/)[0]!));
    for (const name of taken.filter(Boolean)) if (moves.test((await read(`frontend/kit/${name}.tsx`)) ?? '')) return true;
  }
  return false;
}

/** `screens`: those being checked; `isStarter`: a stub or a placeholder, which is reported by other checks. */
export async function momentProblems(model: AppModel, appDir: string, screens: ReadonlySet<string>, read: Read, isStarter: (text: string) => boolean): Promise<Problem[]> {
  const style = specialStyle(model);
  const out: Problem[] = [];
  for (const [id, journey] of mainJourneys(model)) {
    const where = momentScreen(model, journey);
    if (!where || !screens.has(where)) continue;
    const main = await read(`frontend/screens/${where}/Screen.tsx`);
    if (main === null || isStarter(main)) continue;
    let found = false;
    for (const screen of new Set([where, ...journey.steps.map((step) => step.screen)])) found ||= await movesThere(appDir, screen, style, read);
    if (found) continue;
    out.push({
      check: 'BK-moment', file: `frontend/screens/${where}/Screen.tsx`, line: null, symbol: id, screen: where,
      message: `The journey "${journey.name}" comes true on this screen and nothing on its way moves in the "${style}" style. Give the one thing that shows it, once: <Appear motion="${style}">…</Appear> from @kit, or <Confirm when={…} motion="${style}">…</Confirm>.`,
    });
  }
  return out;
}
