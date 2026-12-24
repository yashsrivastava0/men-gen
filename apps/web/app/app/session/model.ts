import { asLook, drawn } from "~/components/look/drawing";
import type { PreviewModel, PreviewScreen } from "~/components/phone/types";
import { fitScore } from "~/demo/recordings";
import type { RecordingCard } from "~/demo/recordings/types";
import { accentFor, firstModel, sketchScreen } from "~/lib/screenSketch";
import { cardsOf, pickedIds } from "./answers";
import type { Answer, BriefScreen, Look, LookDrawing, PlanScreen, ProjectState } from "./types";

/**
 * How the person's app is drawn, at every step. A recorded example has drawn screens; a live project has
 * the screens Compass and Spec wrote, sketched from their pattern. Either way the person's own words win:
 * the app has their name, and the look they picked.
 */
export function appModel(
  s: Pick<ProjectState, "idea" | "title" | "plan" | "sketch">,
  recording: RecordingCard | null,
  look?: Look,
): PreviewModel {
  const base = recording ? drawingFor(recording, s) : liveModel(s);
  return look ? withLook(base, look) : base;
}

/** The same app in another look: its colour, corners, spacing, light or dark. */
export function withLook(model: PreviewModel, look: Look): PreviewModel {
  const { accent, onAccent = "#ffffff", round, density, dark } = look;
  return { ...model, accent, onAccent, look: { round, density, dark } };
}

function liveModel(s: Pick<ProjectState, "title" | "plan">): PreviewModel {
  const model = firstModel(s.title || "Your app");
  return { ...model, accent: s.plan?.doc?.look.accent || accentFor(s.title) };
}

/**
 * The recorded drawing, with the person's name for the app where the example's stood. When the example
 * has nothing to do with their idea it keeps its own name, and until it plays the phone shows what the
 * homepage showed: a neutral sketch with their title.
 */
function drawingFor(
  recording: RecordingCard,
  { idea, title, sketch }: Pick<ProjectState, "idea" | "title" | "sketch">,
): PreviewModel {
  const { preview } = recording.drawing;
  if (!title || title === recording.title || idea.trim() === recording.idea) return preview;
  if (fitScore(recording, idea) > 0) return renamed(preview, recording.title, shortTitle(title));
  return sketch ? preview : firstModel(title);
}

function renamed<T>(value: T, from: string, to: string): T {
  if (typeof value === "string") return value.replaceAll(from, to) as T;
  if (Array.isArray(value)) return value.map((v) => renamed(v, from, to)) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, renamed(v, from, to)])) as T;
  return value;
}

/** A name that fits a phone's title: whole words, at most 18 characters. */
function shortTitle(title: string): string {
  if (title.length <= 18) return title;
  const cut = title.slice(0, 19);
  const at = cut.lastIndexOf(" ");
  return (at > 5 ? cut.slice(0, at) : title.slice(0, 18)).trim();
}

/** The look the person picked, sent or still in the draft: the phone follows at once. */
export function pickedLook(
  s: Pick<ProjectState, "batches" | "answers">,
  drafts: Record<string, Answer> = {},
): Look | undefined {
  let look: Look | undefined;
  let parts: LookDrawing = {};
  for (const card of s.batches.flatMap(cardsOf)) {
    if (!card.options.some((o) => o.look || o.drawing)) continue;
    const id = pickedIds(card, drafts[card.id] ?? s.answers[card.id]?.answer)[0];
    const picked = card.options.find((o) => o.id === id);
    look = picked?.look ?? look;
    parts = { ...parts, ...picked?.drawing };
  }
  // without colours of their own the app keeps its own: a corner alone changes nothing
  return parts.palette ? asLook(drawn(undefined, parts)) : look;
}

/** The screens we know by now: the plan's once there is one, the Brief's before. */
export const knownScreens = (s: ProjectState): readonly (BriefScreen | PlanScreen)[] =>
  s.plan?.outline?.screens ?? s.brief?.screens ?? [];

const sketches = new WeakMap<object, PreviewScreen>();

/** A screen of the Brief or the plan as a picture: the drawn one if there is one, else a sketch of it. */
export function drawScreen(model: PreviewModel, screen: BriefScreen | PlanScreen): PreviewScreen {
  const drawn = screen.previewId ? model.screens.find((x) => x.id === screen.previewId) : undefined;
  if (drawn) return drawn;
  const known = sketches.get(screen);
  if (known) return known;
  const sketch = sketchScreen(screen);
  sketches.set(screen, sketch);
  return sketch;
}
