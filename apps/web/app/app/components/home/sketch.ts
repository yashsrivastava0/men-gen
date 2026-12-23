import type { PreviewModel } from "~/components/phone/types";
import { closest } from "~/demo/recordings";
import { firstModel } from "~/lib/screenSketch";
import { titleFromIdea } from "~/session/title";

/**
 * The live sketch on the homepage: while someone types, the phone shows the closest example app and
 * draws more of it as the description grows. When no example fits, it shows a neutral first sketch with
 * their own title. The project's page starts from the same drawing, so the phone never becomes another
 * app on the way there (session/model.ts).
 */
export interface Sketch {
  /** Changes when another example wins (the phone fades over). */
  key: string;
  title: string;
  /** One of our examples; otherwise a neutral sketch. */
  example: boolean;
  model: PreviewModel;
  screenId: string;
  /** Blocks visible, counted from the top (Phone `reveal`). */
  reveal: number;
  /** Blocks on the screen, the tab bar included. */
  total: number;
}

/** First characters show the top of the app; it fills in as the description grows. Never 0. */
export function revealFor(length: number, total: number): number {
  if (total <= 0) return 0;
  if (length <= 0) return total;
  return Math.min(total, 2 + Math.floor(length / 6));
}

export function sketchFor(idea: string): Sketch {
  const card = closest(idea);
  const title = card?.title ?? titleFromIdea(idea);
  const model = card?.drawing.preview ?? firstModel(title);
  const screen = model.screens.find((s) => s.id === card?.drawing.heroScreen) ?? model.screens[0];
  const total = screen?.blocks.length ?? 0;
  return {
    key: card ? `example:${card.slug}` : "first",
    title,
    example: card !== undefined,
    model,
    screenId: screen?.id ?? "",
    reveal: revealFor(idea.trim().length, total),
    total,
  };
}
