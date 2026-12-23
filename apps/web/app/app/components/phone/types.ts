/**
 * What the phone shows: a small, data-only description of an app screen. The same model draws
 * the homepage example, the live sketch while someone types and the workspace preview, so parts
 * can appear one by one ("reveal") as the interview goes on.
 */

/** Names of the small built-in illustrations (components/phone/PreviewArt.tsx). */
export type ArtKey =
  | "dish-pasta"
  | "dish-salad"
  | "dish-bowl"
  | "dish-dessert"
  | "drink"
  | "yoga"
  | "class"
  | "pass"
  | "hardhat"
  | "checklist"
  | "hazard"
  | "map"
  | "person"
  | "calendar"
  | "receipt"
  | "plant"
  | "coffee"
  | "bike"
  | "wrench"
  | "book"
  | "bus"
  | "chat"
  | "parcel"
  | "heart"
  | "ticket"
  | "dumbbell"
  | "truck"
  | "crops"
  | "grapes"
  /** A neutral picture tile; also drawn for any unknown key. */
  | "photo";

export type IconKey =
  | "home"
  | "menu"
  | "bag"
  | "receipt"
  | "user"
  | "calendar"
  | "search"
  | "bell"
  | "check"
  | "chart"
  | "map"
  | "chat"
  | "settings"
  | "heart"
  | "star"
  | "users"
  | "shield"
  | "wrench"
  | "book"
  | "cart"
  | "clock"
  | "plus"
  | "list"
  | "truck";

/** Text left empty ("") is drawn as a soft bar: a sketch never invents words. */
export type PreviewBlock =
  | {
      kind: "appbar";
      title: string;
      subtitle?: string;
      trailing?: "avatar" | "bell" | "bag" | "none";
      /** Up to two letters in the avatar; without them the avatar shows a plain person glyph. */
      initials?: string;
    }
  | { kind: "hero"; eyebrow?: string; title: string; body?: string; art?: ArtKey }
  | { kind: "chips"; items: string[]; active?: number }
  | { kind: "section"; title: string; action?: string }
  | {
      kind: "item";
      title: string;
      meta?: string;
      price?: string;
      art?: ArtKey;
      qty?: number;
      badge?: string;
      /** Colour of the badge (default "muted"). */
      badgeTone?: "accent" | "ok" | "warn" | "muted";
    }
  | { kind: "stat"; items: { label: string; value: string }[] }
  | { kind: "row"; label: string; value: string; strong?: boolean }
  | { kind: "progress"; label: string; value: number }
  | { kind: "notice"; text: string; tone?: "info" | "ok" | "warn" }
  | { kind: "button"; label: string; tone?: "primary" | "secondary"; trailing?: string }
  | { kind: "field"; label: string; value?: string; icon?: "search" | "lock" }
  | { kind: "toggle"; label: string; on: boolean }
  /** A month; `marked` are the days with something on them. */
  | { kind: "calendar"; title?: string; active?: number; marked?: number[] }
  | { kind: "map"; pins?: number; route?: boolean }
  | { kind: "chat"; lines: { from: "me" | "them"; text: string }[] }
  /** Values from 0 to 1; the last one is now. */
  | { kind: "chart"; label?: string; value?: string; values: number[] }
  | { kind: "tabs"; items: { label: string; icon: IconKey }[]; active: number };

export interface PreviewScreen {
  id: string;
  /** Shown above the phone in the workspace ("Menu", "Bill"). */
  name: string;
  blocks: PreviewBlock[];
  /** Drawn by hand as well; shown once the screen is really built ("dinner": home/DinnerScreen.tsx). */
  finished?: "dinner";
}

export interface PreviewModel {
  appName: string;
  /** The app's own accent colour (CSS colour). Never the site's coral by default. */
  accent: string;
  /** Text colour on the accent. */
  onAccent?: string;
  /** Corners, spacing, light or dark, when the person picked a look. */
  look?: { round?: 0 | 1 | 2; density?: "calm" | "balanced" | "full"; dark?: boolean };
  screens: PreviewScreen[];
}

/** The phone pictured in previews: V3's iPhone / Android switch. */
export type Platform = "ios" | "android";

export const PLATFORM_LABEL: Record<Platform, string> = { ios: "iPhone", android: "Android" };
