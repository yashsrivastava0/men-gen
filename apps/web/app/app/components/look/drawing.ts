import type { Look, LookDrawing, MainLayout, Palette, StyleLook } from "~/session/types";

/** What a small picture of the main screen is drawn with: whatever is not decided yet takes a calm default. */
export interface Drawn {
  style: StyleLook;
  palette: Palette;
  layout: MainLayout;
}

export const CALM_STYLE: StyleLook = { round: 1, density: "balanced", letters: "plain", dark: false };

export const CALM_LIGHT: Palette = {
  ground: "#F6F5F2",
  card: "#FFFFFF",
  text: "#1F2328",
  quiet_text: "#5C636B",
  main: "#34495E",
  text_on_main: "#FFFFFF",
  second: "#DDE3E8",
  text_on_second: "#1F2328",
};

export const CALM_DARK: Palette = {
  ground: "#15181C",
  card: "#22272D",
  text: "#F1F3F5",
  quiet_text: "#B3BAC2",
  main: "#A9C1DB",
  text_on_main: "#14202C",
  second: "#3A434D",
  text_on_second: "#F1F3F5",
};

/** Later parts win: first what was chosen on the other questions, then what this option itself says. */
export function drawn(layout: MainLayout | undefined, ...parts: (LookDrawing | undefined)[]): Drawn {
  const all: LookDrawing = Object.assign({}, ...parts);
  const style = all.style ?? CALM_STYLE;
  return {
    style,
    palette: all.palette ?? (style.dark ? CALM_DARK : CALM_LIGHT),
    layout: all.layout ?? layout ?? "list",
  };
}

const PART = { style: "style", colours: "palette", main_screen: "layout" } as const;

/** An option carries a whole drawing, but it only decides the part its question is about. */
export function ownPart(question: string | undefined, drawing: LookDrawing | undefined): LookDrawing {
  const part = PART[question as keyof typeof PART];
  return part && drawing?.[part] ? { [part]: drawing[part] } : {};
}

/** The same in the words the big phone understands. */
export const asLook = ({ style, palette }: Drawn): Look => ({
  accent: palette.main,
  onAccent: palette.text_on_main,
  round: style.round,
  density: style.density,
  dark: style.dark,
});
