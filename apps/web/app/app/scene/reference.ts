import type { Phase } from "~/lib/phase";

/**
 * The owner's reference pictures (ChatGPT's meadow prototype), imported by
 * scripts/import-reference.mjs into public/reference/. Absent until someone runs the import,
 * so everything here must cope with "no manifest".
 */
export interface ReferenceVariant {
  /** Pixel width of this file. */
  w: number;
  src: string;
}

export interface ReferenceManifest {
  version: 1;
  /** Where the pictures came from (for the record). */
  source: string;
  importedAt: string;
  /** Size of the original meadow picture. */
  width: number;
  height: number;
  /** Where the horizon sits, from the top of the picture (0..1); the meadow below it sways. */
  horizon: number;
  /** Day is required; other lights are used when the import found them, else day is graded. */
  images: Partial<Record<Phase, ReferenceVariant[]>> & { day: ReferenceVariant[] };
  /** Other pictures found in the prototype (for example the food photo), converted. */
  extras: { src: string; w: number; h: number }[];
}

export const REFERENCE_MANIFEST_URL = "/reference/manifest.json";

export function isReferenceManifest(value: unknown): value is ReferenceManifest {
  if (!value || typeof value !== "object") return false;
  const m = value as Partial<ReferenceManifest>;
  return (
    m.version === 1 &&
    typeof m.width === "number" &&
    typeof m.height === "number" &&
    typeof m.horizon === "number" &&
    m.horizon > 0 &&
    m.horizon < 1 &&
    Array.isArray(m.images?.day) &&
    m.images.day.length > 0 &&
    m.images.day.every((v) => typeof v.src === "string" && typeof v.w === "number")
  );
}

/** The file for a light at a needed pixel width: that light's picture if imported, else day. */
export function referenceImageFor(manifest: ReferenceManifest, phase: Phase, neededWidth: number): string {
  const variants = (manifest.images[phase] ?? manifest.images.day).slice().sort((a, b) => a.w - b.w);
  const fit = variants.find((v) => v.w >= neededWidth) ?? variants[variants.length - 1];
  return (fit ?? manifest.images.day[0])?.src ?? "";
}

let cached: Promise<ReferenceManifest | null> | null = null;

/** Loads the manifest once per page; null when no reference pictures were imported. */
export function loadReferenceManifest(): Promise<ReferenceManifest | null> {
  if (!cached) {
    cached = fetch(REFERENCE_MANIFEST_URL, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: unknown) => (isReferenceManifest(json) ? json : null))
      .catch(() => null);
  }
  return cached;
}
