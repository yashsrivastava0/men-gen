import type { PreviewModel, PreviewScreen } from "~/components/phone/types";
import { cardOf, HOME_CARD } from "~/demo/recordings";
import { appModel } from "~/session/model";
import type { SavedProject } from "~/session/projects";
import type { ProjectSummary } from "~/session/status";

/** One device of a project's picture. Places and widths are in the picture's unit, about its height. */
export interface Device {
  kind: "phone" | "web";
  /** Its middle, from the middle of the picture. */
  x: number;
  /** Its top edge. */
  y: number;
  width: number;
  /** The first screen of the app, drawn in full. */
  main?: boolean;
}

/*
 * A small app is one phone. A medium one is a row of phones: customers, staff, whoever takes part. A large
 * one has pages for a desk behind its phones. So the size of a project is seen before a word is read.
 */
const ONE: readonly Device[] = [{ kind: "phone", x: 0, y: 0.07, width: 0.6, main: true }];
const ROW: readonly Device[] = [
  { kind: "phone", x: -0.33, y: 0.06, width: 0.54, main: true },
  { kind: "phone", x: 0.2, y: 0.24, width: 0.42 },
  { kind: "phone", x: 0.62, y: 0.38, width: 0.34 },
  { kind: "phone", x: -0.82, y: 0.36, width: 0.34 },
];
const DESKS: readonly Device[] = [
  { kind: "web", x: 0.12, y: 0.07, width: 1 },
  { kind: "web", x: -0.72, y: 0.34, width: 0.9 },
  { kind: "web", x: 0.62, y: 0.5, width: 0.96 },
  { kind: "phone", x: -0.28, y: 0.2, width: 0.46, main: true },
  { kind: "phone", x: 0.16, y: 0.48, width: 0.32 },
];

/** The devices of a project: what its plan says once there is one, what its size means before. */
export function devicesOf(s: Pick<ProjectSummary, "size" | "phones" | "webs">): readonly Device[] {
  const phones = s.phones ?? (s.size === "large" ? 2 : s.size === "medium" ? 3 : 1);
  const webs = s.webs ?? (s.size === "large" ? 3 : 0);
  if (webs > 0) {
    const pages = DESKS.filter((d) => d.kind === "web").slice(0, webs);
    return [...pages, ...DESKS.filter((d) => d.kind === "phone").slice(0, Math.max(1, phones))];
  }
  if (phones > 1) return ROW.slice(0, phones);
  // an app for one kind of user can still be a big one
  return ONE;
}

export interface Picture {
  model: PreviewModel;
  screenId: string;
  /** While the questions run: how many parts of the first screen are decided. */
  reveal?: number;
  /** The plan is there, so the other devices have screens too; before they are empty. */
  planned: boolean;
}

/** How a saved project is drawn: its own first screen, in its own colour, as far as it is decided. */
export function pictureOf(p: SavedProject, s: ProjectSummary): Picture {
  const card = cardOf(p.recording) ?? HOME_CARD;
  const asking = s.step === "questions";
  const sketch = asking ? (s.screen ? { screenId: s.screen, reveal: s.reveal ?? 0 } : null) : FIRST;
  const model = appModel({ idea: p.idea, title: p.title, plan: null, sketch }, card, s.look);
  const drawn = model.screens.some((x) => x.id === s.screen) ? s.screen : card.drawing.heroScreen;
  return {
    model,
    screenId: drawn ?? card.drawing.heroScreen,
    ...(asking ? { reveal: s.reveal ?? 1 } : {}),
    planned: s.step === "plan" || s.step === "build",
  };
}
const FIRST = { screenId: "", reveal: 0 };

/** A screen nobody has planned yet: the shape of one, without words. */
export const EMPTY_SCREEN: PreviewScreen = {
  id: "empty",
  name: "",
  blocks: [
    { kind: "appbar", title: "" },
    { kind: "item", title: "", meta: "", art: "photo" },
    { kind: "item", title: "", meta: "", art: "photo" },
    { kind: "item", title: "", meta: "", art: "photo" },
    { kind: "button", label: "" },
  ],
};

/** The screens for the devices around the first one, in turn. */
export function otherScreens(picture: Picture): PreviewScreen[] {
  const rest = picture.model.screens.filter((x) => x.id !== picture.screenId);
  return picture.planned && rest.length > 0 ? rest : [EMPTY_SCREEN];
}
