import type { PreviewModel } from "~/components/phone/types";
import { HOME_SCENARIO, pickScenario } from "~/demo";
import { SHOWCASE, type ShowcaseEntry } from "./showcase";

/**
 * The live sketch on the homepage: while someone types, the phone shows the closest example app
 * and reveals more of it as the description grows. Demo only: the real product asks Compass.
 */
export interface Sketch {
  /** Stable key of the example shown (changes when a different example wins). */
  key: string;
  /** Short name for the "Example preview" label. */
  title: string;
  model: PreviewModel;
  screenId: string;
  /** Blocks visible, counted from the top (Phone `reveal`). */
  reveal: number;
  /** Blocks on the screen, the tab bar included. */
  total: number;
}

/** Same matching rule as demo/pickScenario: lower-case substring hits, one point per keyword. */
export function keywordHits(idea: string, keywords: readonly string[]): number {
  const text = ` ${idea.toLowerCase()} `;
  return keywords.reduce((n, k) => (k && text.includes(k.toLowerCase()) ? n + 1 : n), 0);
}

/** First characters show the top of the app; it fills in as the description grows. Never 0. */
export function revealFor(length: number, total: number): number {
  if (total <= 0) return 0;
  if (length <= 0) return total;
  return Math.min(total, 2 + Math.floor(length / 6));
}

function blockCount(model: PreviewModel, screenId: string): number {
  const screen = model.screens.find((s) => s.id === screenId) ?? model.screens[0];
  return screen?.blocks.length ?? 0;
}

/**
 * The example closest to the idea. A demo scenario (pickScenario) wins ties, so the workspace
 * demo and the homepage agree; the homepage examples fill the gaps; with no hits at all the
 * homepage example is the sketch.
 */
export function sketchFor(idea: string, examples: readonly ShowcaseEntry[] = SHOWCASE): Sketch {
  const scenario = pickScenario(idea);
  let best: { key: string; title: string; model: PreviewModel; screenId: string; hits: number } = {
    key: `scenario:${scenario.id}`,
    title: scenario.title,
    model: scenario.preview,
    screenId: scenario.heroScreen,
    hits: keywordHits(idea, scenario.keywords),
  };
  for (const e of examples) {
    const hits = keywordHits(idea, e.keywords);
    if (hits > best.hits) {
      best = {
        key: `example:${e.id}`,
        title: e.title,
        model: e.preview,
        screenId: e.preview.screens[0]?.id ?? "",
        hits,
      };
    }
  }
  if (best.hits === 0) {
    best = {
      key: `scenario:${HOME_SCENARIO.id}`,
      title: HOME_SCENARIO.title,
      model: HOME_SCENARIO.preview,
      screenId: HOME_SCENARIO.heroScreen,
      hits: 0,
    };
  }
  const total = blockCount(best.model, best.screenId);
  return {
    key: best.key,
    title: best.title,
    model: best.model,
    screenId: best.screenId,
    reveal: revealFor(idea.trim().length, total),
    total,
  };
}
