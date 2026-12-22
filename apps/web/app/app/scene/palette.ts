import type { Phase } from "~/lib/phase";

/** A colour as three linear-light channels (0..1, may exceed 1 for light sources). */
export type RGB = readonly [number, number, number];

/**
 * Everything that changes with the light of the day. Colours are written as sRGB hex in
 * PHASE_PALETTES and converted to linear light once, so blending and lighting happen in linear
 * space (the renderer converts back to sRGB on output). Angles are in radians: azimuth 0 is
 * straight ahead (the camera looks along -z), positive to the right; elevation 0 is the horizon.
 */
export interface Palette {
  // sky gradient
  zenith: RGB;
  upper: RGB;
  horizon: RGB;
  /** A pale stop just above the horizon, between the horizon and the upper sky. */
  band: RGB;
  haze: RGB;
  glow: RGB;
  // sun and moon
  sun: RGB;
  sunIntensity: number;
  sunAz: number;
  sunEl: number;
  moon: RGB;
  moonIntensity: number;
  moonAz: number;
  moonEl: number;
  stars: number;
  /** 0 by day, 1 at night: fireflies, star field and moon-lit details. */
  night: number;
  // clouds
  cloudLit: RGB;
  cloudShade: RGB;
  cloudBase: RGB;
  cloudRim: RGB;
  cloudOpacity: number;
  /** Direction the clouds are lit from, in the cloud's own frame (x right, y up, z toward the viewer). */
  cloudLightX: number;
  cloudLightY: number;
  cloudLightZ: number;
  // distance
  mountain: RGB;
  hill: RGB;
  trees: RGB;
  treesLit: RGB;
  // meadow
  grassRoot: RGB;
  grassMid: RGB;
  grassTip: RGB;
  grassDry: RGB;
  ground: RGB;
  ambient: RGB;
  light: RGB;
  lightAz: number;
  lightEl: number;
  translucency: number;
  flowerLight: number;
  cloudShadow: number;
  fogDensity: number;
  exposure: number;
}

const DEG = Math.PI / 180;

/** sRGB hex ("#rrggbb") to linear-light RGB. */
export function hexToLinear(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m?.[1]) throw new Error(`bad colour ${hex}`);
  const n = Number.parseInt(m[1], 16);
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [ch((n >> 16) & 255), ch((n >> 8) & 255), ch(n & 255)];
}

/** Linear-light RGB back to an sRGB hex string (for tests and diagnostics). */
export function linearToHex(c: RGB): string {
  const ch = (v: number) => {
    const x = Math.min(1, Math.max(0, v));
    const s = x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(s * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${ch(c[0])}${ch(c[1])}${ch(c[2])}`;
}

type PaletteSpec = { [K in keyof Palette]: Palette[K] extends RGB ? string : number };

function fromSpec(spec: PaletteSpec): Palette {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(spec)) out[k] = typeof v === "string" ? hexToLinear(v) : v;
  return out as unknown as Palette;
}

/** The four lights. Tuned against the hero layout: the sky behind the headline stays calm. */
const SPECS: Record<Phase, PaletteSpec> = {
  dawn: {
    zenith: "#2f6cc0",
    upper: "#8dbbe6",
    band: "#f4efe8",
    horizon: "#ffd5ba",
    haze: "#ffe8d6",
    glow: "#ffbf8f",
    sun: "#ffd7a8",
    sunIntensity: 1.05,
    sunAz: -13 * DEG,
    sunEl: 3.1 * DEG,
    moon: "#000000",
    moonIntensity: 0,
    moonAz: -40 * DEG,
    moonEl: -12 * DEG,
    stars: 0,
    night: 0,
    cloudLit: "#fff0e0",
    cloudShade: "#b6c5dc",
    cloudBase: "#97a9c6",
    cloudRim: "#ffd6aa",
    cloudOpacity: 1,
    cloudLightX: -0.82,
    cloudLightY: 0.32,
    cloudLightZ: 0.25,
    mountain: "#a8b6d3",
    hill: "#7f9a86",
    trees: "#3f5c43",
    treesLit: "#9a9a6a",
    grassRoot: "#1a3519",
    grassMid: "#4a7d33",
    grassTip: "#b3cf72",
    grassDry: "#c9b77a",
    ground: "#38602a",
    ambient: "#a9b8da",
    light: "#ffcf9c",
    lightAz: -13 * DEG,
    lightEl: 6 * DEG,
    translucency: 0.8,
    flowerLight: 0.95,
    cloudShadow: 0.12,
    fogDensity: 1.05,
    exposure: 1,
  },
  day: {
    zenith: "#1f6fd6",
    upper: "#2b7de0",
    band: "#9fd0f3",
    horizon: "#c4e5f8",
    haze: "#dff1fb",
    glow: "#fff1d6",
    sun: "#fff4df",
    sunIntensity: 1,
    sunAz: 36 * DEG,
    sunEl: 40 * DEG,
    moon: "#000000",
    moonIntensity: 0,
    moonAz: -40 * DEG,
    moonEl: -12 * DEG,
    stars: 0,
    night: 0,
    cloudLit: "#ffffff",
    cloudShade: "#c9d6ea",
    cloudBase: "#97abc9",
    cloudRim: "#ffffff",
    cloudOpacity: 1,
    cloudLightX: 0.35,
    cloudLightY: 0.78,
    cloudLightZ: 0.52,
    mountain: "#9bbadc",
    hill: "#76a27a",
    trees: "#386432",
    treesLit: "#79a552",
    grassRoot: "#1b3a11",
    grassMid: "#4d8a2a",
    grassTip: "#b9da62",
    grassDry: "#cfc275",
    ground: "#3d6c24",
    ambient: "#a6c6ee",
    light: "#fff1d8",
    lightAz: 36 * DEG,
    lightEl: 40 * DEG,
    translucency: 0.45,
    flowerLight: 1,
    cloudShadow: 0.18,
    fogDensity: 1,
    exposure: 1,
  },
  golden: {
    zenith: "#2468be",
    upper: "#96c6ea",
    band: "#fff1cf",
    horizon: "#ffd28c",
    haze: "#ffe7b4",
    glow: "#ffad57",
    sun: "#ffc163",
    sunIntensity: 1.25,
    sunAz: 13 * DEG,
    sunEl: 2.9 * DEG,
    moon: "#000000",
    moonIntensity: 0,
    moonAz: -40 * DEG,
    moonEl: -12 * DEG,
    stars: 0,
    night: 0,
    cloudLit: "#ffd79a",
    cloudShade: "#c7a596",
    cloudBase: "#8e97ae",
    cloudRim: "#ffe2a0",
    cloudOpacity: 1,
    cloudLightX: 0.86,
    cloudLightY: 0.22,
    cloudLightZ: 0.05,
    mountain: "#b0aab8",
    hill: "#8e8c58",
    trees: "#4b4a26",
    treesLit: "#c79a4a",
    grassRoot: "#28310f",
    grassMid: "#5f8a2a",
    grassTip: "#d9cb62",
    grassDry: "#e6b75c",
    ground: "#56661f",
    ambient: "#c9b7a6",
    light: "#ffbf6c",
    lightAz: 13 * DEG,
    lightEl: 5 * DEG,
    translucency: 1,
    flowerLight: 1,
    cloudShadow: 0.12,
    fogDensity: 1.1,
    exposure: 1,
  },
  night: {
    zenith: "#030816",
    upper: "#091431",
    band: "#122150",
    horizon: "#1a2b5a",
    haze: "#22376c",
    glow: "#24396f",
    sun: "#000000",
    sunIntensity: 0,
    sunAz: 30 * DEG,
    sunEl: -18 * DEG,
    moon: "#e6ecff",
    moonIntensity: 1,
    moonAz: -22 * DEG,
    moonEl: 15.5 * DEG,
    stars: 1,
    night: 1,
    cloudLit: "#28365e",
    cloudShade: "#101832",
    cloudBase: "#0a1128",
    cloudRim: "#9fb3e6",
    cloudOpacity: 0.46,
    cloudLightX: -0.45,
    cloudLightY: 0.62,
    cloudLightZ: 0.35,
    mountain: "#17244a",
    hill: "#0f1b2e",
    trees: "#0a1322",
    treesLit: "#1e2c48",
    grassRoot: "#040a09",
    grassMid: "#10241d",
    grassTip: "#36574b",
    grassDry: "#3a4a46",
    ground: "#0c1b16",
    ambient: "#22335e",
    light: "#8ea6dc",
    lightAz: -22 * DEG,
    lightEl: 15.5 * DEG,
    translucency: 0.2,
    flowerLight: 0.3,
    cloudShadow: 0,
    fogDensity: 0.9,
    exposure: 1,
  },
};

export const PHASE_PALETTES: Record<Phase, Palette> = {
  dawn: fromSpec(SPECS.dawn),
  day: fromSpec(SPECS.day),
  golden: fromSpec(SPECS.golden),
  night: fromSpec(SPECS.night),
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Mix two palettes; t = 0 gives a, t = 1 gives b. Every colour and number is mixed linearly. */
export function blendPalettes(a: Palette, b: Palette, t: number): Palette {
  const k = Math.min(1, Math.max(0, t));
  if (k === 0) return a;
  if (k === 1) return b;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(a) as (keyof Palette)[]) {
    const va = a[key];
    const vb = b[key];
    if (typeof va === "number" && typeof vb === "number") out[key] = lerp(va, vb, k);
    else {
      const ca = va as RGB;
      const cb = vb as RGB;
      out[key] = [lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), lerp(ca[2], cb[2], k)] as RGB;
    }
  }
  return out as unknown as Palette;
}

/** Smooth ease used for every light change (slow in, slow out). */
export function easeInOut(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

/** How long a change of light takes, in seconds. */
export const PHASE_BLEND_SECONDS = 2.5;

/**
 * Tracks a palette that glides between lights. `set` starts a new glide from wherever the
 * current blend is (so a change in the middle of a glide never jumps).
 */
export class PaletteBlender {
  private from: Palette;
  private to: Palette;
  private t = 1;
  current: Palette;

  constructor(phase: Phase) {
    this.from = PHASE_PALETTES[phase];
    this.to = this.from;
    this.current = this.from;
  }

  set(phase: Phase, instant = false): void {
    this.from = this.current;
    this.to = PHASE_PALETTES[phase];
    this.t = instant ? 1 : 0;
    this.current = instant ? this.to : this.from;
  }

  /** Advance by dt seconds; returns true while a glide is in progress. */
  update(dt: number): boolean {
    if (this.t >= 1) return false;
    this.t = Math.min(1, this.t + dt / PHASE_BLEND_SECONDS);
    this.current = this.t >= 1 ? this.to : blendPalettes(this.from, this.to, easeInOut(this.t));
    return true;
  }

  get blending(): boolean {
    return this.t < 1;
  }
}

/** Unit direction for an azimuth / elevation pair (camera looks along -z; +x is to the right). */
export function directionFromAngles(az: number, el: number): [number, number, number] {
  const c = Math.cos(el);
  return [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c];
}
