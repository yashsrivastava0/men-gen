import clinicAppointments from "./clinic-appointments/card.json";
import freightFleet from "./freight-fleet/card.json";
import produceMarket from "./produce-market/card.json";
import siteSafety from "./site-safety/card.json";
import tableOrdering from "./table-ordering/card.json";
import type { Recording, RecordingCard } from "./types";
import yogaStudio from "./yoga-studio/card.json";

/**
 * Every recorded example. `card.json` is small and comes with the page (homepage, projects list);
 * `recording.json` is loaded when a project or an example page needs it.
 *
 * Adding one: a folder with both files, one line in each list below, and
 * tests/unit/recordings.test.ts checks the rest.
 */
export const CARDS: readonly RecordingCard[] = [
  tableOrdering as RecordingCard,
  clinicAppointments as RecordingCard,
  siteSafety as RecordingCard,
  yogaStudio as RecordingCard,
  produceMarket as RecordingCard,
  freightFleet as RecordingCard,
];

/** The recording's own file: everything the card does not say, and the fuller drawing if there is one. */
type Body = Omit<Recording, keyof RecordingCard> & Partial<Pick<Recording, "drawing">>;

const BODIES: Record<string, () => Promise<{ default: unknown }>> = {
  "table-ordering": () => import("./table-ordering/recording.json"),
  "clinic-appointments": () => import("./clinic-appointments/recording.json"),
  "site-safety": () => import("./site-safety/recording.json"),
  "yoga-studio": () => import("./yoga-studio/recording.json"),
  "produce-market": () => import("./produce-market/recording.json"),
  "freight-fleet": () => import("./freight-fleet/recording.json"),
};

/** The homepage's own example, also the one we show when nothing fits an idea. */
export const HOME_CARD = CARDS[0] as RecordingCard;

export const cardOf = (slug: string | null | undefined): RecordingCard | undefined =>
  CARDS.find((c) => c.slug === slug);

const loaded = new Map<string, Recording>();

/** The recording if it is already here. */
export const recordingNow = (slug: string): Recording | undefined => loaded.get(slug);

/** Loads a recording once; later calls return the same object. */
export async function loadRecording(slug: string): Promise<Recording> {
  const here = loaded.get(slug);
  if (here) return here;
  const card = cardOf(slug);
  const body = BODIES[slug];
  if (!card || !body) throw new Error(`No example called "${slug}"`);
  const recording = { ...card, ...((await body()).default as Body) };
  loaded.set(slug, recording);
  return recording;
}

/** The text of an example's plan files, by path, where the saved run has them. */
const FILES: Record<string, () => Promise<{ default: Record<string, string> }>> = {
  "yoga-studio": () => import("./yoga-studio/files.json"),
  "freight-fleet": () => import("./freight-fleet/files.json"),
};

/** One file of an example's plan, or null when the example only has its name. */
export async function loadPlanFile(slug: string, path: string): Promise<string | null> {
  const files = await FILES[slug]?.();
  return files?.default[path] ?? null;
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A keyword as a whole word or phrase, also in the plural ("class" finds "classes", not "classic"). */
function keywordPattern(keyword: string): RegExp {
  const words = keyword.trim().toLowerCase().split(/\s+/).map(escapeRegex).join("\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${words}(?:s|es)?(?![\\p{L}\\p{N}])`, "u");
}

/** How well an idea fits an example: one point per keyword found, two for a phrase. */
export function fitScore(card: RecordingCard, idea: string): number {
  const text = idea.toLowerCase();
  return card.keywords.reduce((n, k) => {
    if (!keywordPattern(k).test(text)) return n;
    return n + (k.trim().includes(" ") ? 2 : 1);
  }, 0);
}

/** The example closest to a typed idea, or nothing when none fits. */
export function closest(idea: string): RecordingCard | undefined {
  let best: RecordingCard | undefined;
  let bestFit = 0;
  for (const card of CARDS) {
    const n = fitScore(card, idea);
    if (n > bestFit) {
      best = card;
      bestFit = n;
    }
  }
  return best;
}
