import { type ReactNode, useId } from "react";
import type { ArtKey } from "./types";

/**
 * Small, hand-drawn illustrations for the example apps (no photos: nothing that belongs to
 * others, nothing heavy). Each is a 48 x 48 SVG with one light from the top left, soft gradients,
 * a contact shadow and a highlight, so it reads at 20 px in a thumbnail and at 120 px in a hero.
 * Gradient ids are unique per drawing, so any number can share a page. An unknown key draws a
 * neutral picture tile.
 */
export function PreviewArt({ art, className }: { art: ArtKey | (string & {}); className?: string }) {
  const raw = useId();
  const id = `pa${raw.replace(/[^a-zA-Z0-9]/g, "")}`;
  const draw = ART[art as ArtKey] ?? ART.photo;
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      {draw(new Paint(id))}
    </svg>
  );
}

/** Every illustration key, in a stable order (tests and galleries). */
export const ART_KEYS = (): ArtKey[] => Object.keys(ART) as ArtKey[];

/** Makes gradient ids for one drawing and hands out fill references to them. */
class Paint {
  constructor(private readonly id: string) {}
  /** `url(#...)` for a gradient defined with lin() or rad(). */
  url(name: string): string {
    return `url(#${this.id}-${name})`;
  }
  lin(name: string, from: string, to: string, dir: "down" | "right" | "diag" = "down"): ReactNode {
    const [x2, y2] = dir === "down" ? ["0", "1"] : dir === "right" ? ["1", "0"] : ["1", "1"];
    return (
      <linearGradient id={`${this.id}-${name}`} x1="0" y1="0" x2={x2} y2={y2}>
        <stop offset="0" stopColor={from} />
        <stop offset="1" stopColor={to} />
      </linearGradient>
    );
  }
  rad(name: string, from: string, to: string, cx = "38%", cy = "32%", r = "75%"): ReactNode {
    return (
      <radialGradient id={`${this.id}-${name}`} cx={cx} cy={cy} r={r}>
        <stop offset="0" stopColor={from} />
        <stop offset="1" stopColor={to} />
      </radialGradient>
    );
  }
  /** The soft contact shadow under an object (a radial fade, no filter). */
  shadow(cx = 24, cy = 41, rx = 15, ry = 3.4): ReactNode {
    return (
      <>
        <defs>
          <radialGradient id={`${this.id}-sh`}>
            <stop offset="0" stopColor="#0b1a33" stopOpacity=".26" />
            <stop offset=".6" stopColor="#0b1a33" stopOpacity=".1" />
            <stop offset="1" stopColor="#0b1a33" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={this.url("sh")} />
      </>
    );
  }
  /** A round white plate seen from above, the base of every dish. */
  plate(): ReactNode {
    return (
      <>
        <defs>
          {this.rad("rim", "#ffffff", "#e4dfd6", "36%", "30%", "78%")}
          {this.rad("well", "#fbf9f5", "#e9e3d9", "44%", "38%", "70%")}
        </defs>
        {this.shadow(25, 27.5, 22, 18)}
        <circle cx="24" cy="24" r="20" fill={this.url("rim")} />
        <circle cx="24" cy="24" r="14.6" fill={this.url("well")} />
        <circle cx="24" cy="24" r="14.6" fill="none" stroke="#d9d2c6" strokeOpacity=".7" strokeWidth=".5" />
        <path
          d="M9.6 17.5A15.6 15.6 0 0 1 20 7.6"
          stroke="#fff"
          strokeWidth="1.3"
          strokeLinecap="round"
          fill="none"
        />
      </>
    );
  }
  /** A soft round backdrop for objects that are not food. */
  disc(from: string, to: string): ReactNode {
    return (
      <>
        <defs>{this.rad("disc", from, to, "35%", "28%", "80%")}</defs>
        <circle cx="24" cy="24" r="21" fill={this.url("disc")} />
        <circle cx="24" cy="24" r="20.6" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".8" />
      </>
    );
  }
}

/** A small white gloss highlight. */
const gloss = (d: string, opacity = 0.55) => <path d={d} fill="#fff" opacity={opacity} />;

const ART: Record<ArtKey, (p: Paint) => ReactNode> = {
  "dish-pasta": (p) => (
    <>
      {p.plate()}
      <defs>
        {p.rad("pasta", "#fbe3a2", "#e2a63e", "40%", "35%", "70%")}
        {p.rad("tom", "#ff7b5c", "#c7311c")}
        {p.lin("leaf", "#6cc265", "#2f7d3a", "diag")}
      </defs>
      <path
        d="M12.6 25.4c.6-6.4 5.6-11 11.4-11s10.8 4.6 11.4 11c-2.4 4.6-6.6 7-11.4 7s-9-2.4-11.4-7Z"
        fill={p.url("pasta")}
      />
      <g stroke="#d4912c" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".75">
        <path d="M15 22.5c2.4-2.6 5.2.8 8-1.6s5.6.6 8.6-1.4" />
        <path d="M14.4 26.4c3-2.4 6 1 9-1.2s5.8.8 9.6-1.2" />
        <path d="M17 29.4c2.6-1.6 5 .8 7.6-.6s4.4.4 6.6-.8" />
      </g>
      <g stroke="#fff3cf" strokeWidth=".7" fill="none" strokeLinecap="round" opacity=".8">
        <path d="M16.4 21c2-1.6 4 .4 6-.8" />
        <path d="M25 19.6c2-1 3.6 0 5.2-.6" />
      </g>
      <circle cx="19.6" cy="21.6" r="2.7" fill={p.url("tom")} />
      <circle cx="28.6" cy="24.6" r="2.4" fill={p.url("tom")} />
      <circle cx="23.4" cy="27.4" r="1.9" fill={p.url("tom")} />
      <circle cx="18.8" cy="20.7" r=".8" fill="#fff" opacity=".7" />
      <circle cx="27.9" cy="23.8" r=".7" fill="#fff" opacity=".7" />
      <path d="M24.2 19.4c1.6-2.8 4.6-3.4 6.4-2.2-1.2 2.4-3.8 3.4-6.4 2.2Z" fill={p.url("leaf")} />
      <path d="M24.2 19.4c-2.4-1.8-2.6-4.4-1.4-6 1.8 1 2.6 3.4 1.4 6Z" fill={p.url("leaf")} />
      <path d="M24.6 19.2l4.6-1.8" stroke="#2a6b31" strokeWidth=".4" opacity=".6" />
    </>
  ),
  "dish-salad": (p) => (
    <>
      {p.plate()}
      <defs>
        {p.lin("l1", "#a5dd76", "#4f9d3e", "diag")}
        {p.lin("l2", "#7cc45c", "#2f7a35", "diag")}
        {p.rad("tom", "#ff7b5c", "#c7311c")}
        {p.lin("peach", "#ffc46b", "#ef7f3a", "diag")}
      </defs>
      <path
        d="M12.4 24.6c.4-4.8 4.6-9.6 9.8-10 1.8 2.4 1.6 6-.4 8.6-2.4 2.8-6.4 3.4-9.4 1.4Z"
        fill={p.url("l2")}
      />
      <path
        d="M35.6 23.4c-.8-4.8-5.2-9-10.4-8.8-1.4 2.6-.8 6 1.4 8.4 2.6 2.6 6.6 2.8 9 .4Z"
        fill={p.url("l1")}
      />
      <path
        d="M14.4 28.6c2.8-4.2 8-5.6 12.2-4.2 4.2 1.4 7 4 7.6 6.4-3 2.6-6.6 3.4-10.2 3.2-4-.2-7.6-2-9.6-5.4Z"
        fill={p.url("l1")}
      />
      <g stroke="#2f7a35" strokeWidth=".55" fill="none" strokeLinecap="round" opacity=".5">
        <path d="M14 23.6c2.6-1.6 5-4 6.6-7.4" />
        <path d="M34.4 22.6c-2.4-1.4-5-3.6-6.6-6.8" />
        <path d="M17 29.6c4-1.6 9-1.4 14.6 1" />
      </g>
      <path d="M26.6 20.4c2.6-.6 5 .8 5.8 3.2-2.6.8-5.2-.4-5.8-3.2Z" fill={p.url("peach")} />
      <circle cx="18.6" cy="26.4" r="2.6" fill={p.url("tom")} />
      <circle cx="17.9" cy="25.6" r=".8" fill="#fff" opacity=".7" />
      <rect
        x="22.4"
        y="24.8"
        width="3.6"
        height="3.2"
        rx=".7"
        fill="#fffaf0"
        transform="rotate(-12 24.2 26.4)"
      />
      <rect x="27.6" y="27.4" width="3" height="2.7" rx=".6" fill="#fff6e6" transform="rotate(14 29 28.7)" />
      <circle cx="30.8" cy="22.4" r="1.4" fill="#2c2b2f" />
      <circle cx="30.4" cy="22" r=".45" fill="#fff" opacity=".6" />
    </>
  ),
  "dish-bowl": (p) => (
    <>
      {p.shadow(24, 40.6, 15, 3.2)}
      <defs>
        {p.lin("bowl", "#4f93d6", "#1f4f86")}
        {p.rad("top", "#fbf1d6", "#ead7ab", "40%", "40%", "70%")}
        {p.rad("sq", "#ffb067", "#e06a22")}
        {p.rad("grn", "#86cf62", "#3f8f3c")}
      </defs>
      <path d="M7.4 21.6h33.2c0 9.6-7.4 17.2-16.6 17.2S7.4 31.2 7.4 21.6Z" fill={p.url("bowl")} />
      <path
        d="M9.4 25.4c2 5.6 7.6 10 14.6 10"
        stroke="#fff"
        strokeOpacity=".28"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx="24" cy="21.6" rx="16.6" ry="5" fill="#2c66a6" />
      <ellipse cx="24" cy="21.4" rx="15.2" ry="4.2" fill={p.url("top")} />
      <circle cx="16.6" cy="20.6" r="2.8" fill={p.url("sq")} />
      <circle cx="21.4" cy="22.6" r="2.2" fill={p.url("sq")} />
      <path d="M25 18.6c2.2-1.2 4.6-.6 5.6 1.2-2 1.4-4.4 1.2-5.6-1.2Z" fill={p.url("grn")} />
      <circle cx="31.6" cy="21.8" r="2" fill="#f1e2bd" stroke="#d9c18c" strokeWidth=".5" />
      <circle cx="28" cy="22.8" r="1.6" fill="#f1e2bd" stroke="#d9c18c" strokeWidth=".5" />
      <circle cx="15.8" cy="19.8" r=".7" fill="#fff" opacity=".6" />
    </>
  ),
  "dish-dessert": (p) => (
    <>
      {p.plate()}
      <defs>
        {p.lin("crust", "#f1c88a", "#c98b45")}
        {p.lin("curd", "#ffe789", "#f5c33b", "diag")}
        {p.rad("berry", "#ff6b6b", "#b8233a")}
      </defs>
      <path
        d="M14.6 30.2 24.6 13.6c.6-.9 1.9-.9 2.4.1l7 15.8c.4 1-.3 2-1.4 2H15.8c-1.1 0-1.8-1.2-1.2-2.3Z"
        fill={p.url("crust")}
      />
      <path d="M17.2 28.4 25.4 15.4l5.8 13Z" fill={p.url("curd")} />
      <path d="M17.2 28.4h14" stroke="#b97a36" strokeWidth=".6" opacity=".5" />
      {gloss("M22.6 21.2l2.2-3.6.9.4-2 3.4Z", 0.7)}
      <path d="M30.4 15.4c1.6-.6 3.4.4 3.6 2-1.8.8-3.4-.2-3.6-2Z" fill="#fff" />
      <path d="M30.6 15.6c1.4.2 2.6 1 3.2 1.8" stroke="#e8e2d8" strokeWidth=".5" fill="none" />
      <circle cx="33.6" cy="20.4" r="1.9" fill={p.url("berry")} />
      <circle cx="33" cy="19.8" r=".55" fill="#fff" opacity=".7" />
      <path d="M34.2 18.6c.8-1.2 2-1.4 2.8-.8-.8 1-1.8 1.2-2.8.8Z" fill="#4f9d3e" />
    </>
  ),
  drink: (p) => (
    <>
      {p.shadow(24, 42, 10.5, 2.4)}
      <defs>
        {p.lin("juice", "#ffc061", "#f0782e")}
        {p.rad("lemon", "#fff3a6", "#f2c518", "40%", "40%", "65%")}
      </defs>
      <path
        d="M14.2 11.6h19.6l-2.7 27.6a2.2 2.2 0 0 1-2.2 2H19.1a2.2 2.2 0 0 1-2.2-2Z"
        fill="#eef5fb"
        fillOpacity=".75"
        stroke="#cdd9e4"
        strokeWidth=".7"
      />
      <path
        d="M15.6 18.6h16.8l-2 20.4a1.6 1.6 0 0 1-1.6 1.4h-9.6a1.6 1.6 0 0 1-1.6-1.4Z"
        fill={p.url("juice")}
      />
      <rect
        x="18"
        y="20.4"
        width="5.4"
        height="5"
        rx="1.2"
        fill="#fff"
        opacity=".55"
        transform="rotate(-10 20.7 22.9)"
      />
      <rect
        x="23.6"
        y="23.6"
        width="5"
        height="4.6"
        rx="1.1"
        fill="#fff"
        opacity=".45"
        transform="rotate(12 26.1 25.9)"
      />
      <path d="M16.8 13.2l1.9 25" stroke="#fff" strokeOpacity=".7" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M26.6 4.4 22.4 30" stroke="#ff6a8a" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M26.6 4.4 22.4 30"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="1.6 2.4"
      />
      <circle cx="31.6" cy="12" r="5" fill={p.url("lemon")} stroke="#e8b510" strokeWidth=".7" />
      <path
        d="M31.6 8v8M27.6 12h8M28.8 9.2l5.6 5.6M34.4 9.2l-5.6 5.6"
        stroke="#fff"
        strokeWidth=".5"
        opacity=".8"
      />
    </>
  ),
  yoga: (p) => (
    <>
      {p.disc("#f1f7ef", "#d6e8d4")}
      <defs>
        {p.lin("body", "#3f6b7d", "#243f4f")}
        {p.lin("mat", "#9fd0a8", "#5f9f72", "right")}
      </defs>
      <ellipse cx="24" cy="36.6" rx="14.4" ry="2.6" fill={p.url("mat")} />
      <circle cx="24" cy="12.6" r="3.7" fill={p.url("body")} />
      <path
        d="M24 17.4v9.4M24 20.2c-2.8-1.4-5.4-3.4-7.2-6M24 20.2c2.8-1.4 5.4-3.4 7.2-6M24 26.8c-2.6 1.4-5.6 4.2-7 7.4h14c-1.4-3.2-4.4-6-7-7.4"
        stroke={p.url("body")}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="22.8" cy="11.4" r="1" fill="#fff" opacity=".35" />
      <path d="M35.4 14.2c1.4-2.4 3.8-3 5.4-2-1 2.2-3.2 3-5.4 2Z" fill="#7fb48a" />
    </>
  ),
  class: (p) => (
    <>
      {p.shadow(24, 41.4, 16, 2.6)}
      <defs>
        {p.lin("card", "#ffffff", "#eef2fa")}
        {p.lin("band", "#7b9be6", "#4a6fd0")}
      </defs>
      <rect
        x="6"
        y="8.6"
        width="36"
        height="31"
        rx="7"
        fill={p.url("card")}
        stroke="#dbe3f1"
        strokeWidth=".7"
      />
      <path d="M6 15.6a7 7 0 0 1 7-7h22a7 7 0 0 1 7 7v1.4H6Z" fill={p.url("band")} />
      <circle cx="13" cy="12.8" r="1.4" fill="#fff" opacity=".85" />
      <path d="M17 12.8h14" stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="14.6" cy="24.4" r="3.2" fill="#ffd6c8" />
      <circle cx="14.6" cy="24.4" r="3.2" fill="none" stroke="#5a7fd8" strokeWidth="1" />
      <path d="M21 23h14M21 26.4h9" stroke="#b7c5e6" strokeWidth="2" strokeLinecap="round" />
      <path d="M11.4 33h25" stroke="#e3e9f5" strokeWidth="2" strokeLinecap="round" />
      <path d="M11.4 33h12" stroke="#5a7fd8" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  pass: (p) => (
    <>
      {p.shadow(24, 39.6, 17, 2.6)}
      <defs>
        {p.lin("card", "#3c5d70", "#1b2f3b", "diag")}
        {p.rad("gold", "#ffe7a0", "#e0a92a")}
      </defs>
      <rect x="4.6" y="11" width="38.8" height="25.6" rx="6" fill={p.url("card")} />
      <path d="M4.6 26c10-6 22-9 38.8-8.4V17c0-3.3-2.7-6-6-6H10.6a6 6 0 0 0-6 6Z" fill="#fff" opacity=".07" />
      <rect x="10" y="16.6" width="7" height="5.4" rx="1.4" fill={p.url("gold")} />
      <path d="M10 19.3h7M13.5 16.6v5.4" stroke="#b7851b" strokeWidth=".4" opacity=".7" />
      <path
        d="M10 28.4h13M10 31.6h8"
        stroke="#fff"
        strokeOpacity=".75"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="35.2" cy="28.8" r="4.4" fill={p.url("gold")} />
      <path
        d="m33.2 28.8 1.4 1.4 2.6-2.8"
        stroke="#7a5510"
        strokeWidth="1.1"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  hardhat: (p) => (
    <>
      {p.disc("#fff8e6", "#ffe7b0")}
      <defs>
        {p.rad("hat", "#ffe274", "#e9a400", "36%", "30%", "80%")}
        {p.lin("brim", "#f3b51c", "#c98a00")}
      </defs>
      <ellipse cx="24" cy="33.6" rx="16" ry="2.4" fill="#0b1a33" opacity=".12" />
      <path d="M10.6 30c0-8.8 6-15.4 13.4-15.4S37.4 21.2 37.4 30Z" fill={p.url("hat")} />
      <path d="M21.8 14.8h4.4l.8 15.2h-6Z" fill="#f7c430" />
      <path d="M21.8 14.8h4.4l.8 15.2h-6Z" fill="none" stroke="#d99a00" strokeWidth=".5" />
      <rect x="7.6" y="29" width="32.8" height="4.2" rx="2.1" fill={p.url("brim")} />
      {gloss("M13.4 25.4c.6-4.4 3-7.6 6.4-9.2-1.8 2.6-2.8 5.6-3 9.2Z", 0.5)}
    </>
  ),
  checklist: (p) => (
    <>
      {p.shadow(24, 43, 13, 2.2)}
      <defs>
        {p.lin("board", "#5e7fa3", "#3b5878")}
        {p.lin("clip", "#e9edf2", "#a6b0bc")}
      </defs>
      <rect x="9" y="7" width="30" height="35.4" rx="5" fill={p.url("board")} />
      <rect x="12" y="11" width="24" height="28.4" rx="2.6" fill="#fff" />
      <rect
        x="18"
        y="4.6"
        width="12"
        height="5.6"
        rx="2"
        fill={p.url("clip")}
        stroke="#8c97a5"
        strokeWidth=".5"
      />
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <rect
          x="15"
          y="15.4"
          width="4.4"
          height="4.4"
          rx="1.2"
          fill="#e5f6ed"
          stroke="#1f9d63"
          strokeWidth=".8"
        />
        <path d="m16 17.6 1.2 1.2 2.6-3.2" stroke="#1f9d63" strokeWidth="1.3" />
        <rect
          x="15"
          y="23"
          width="4.4"
          height="4.4"
          rx="1.2"
          fill="#e5f6ed"
          stroke="#1f9d63"
          strokeWidth=".8"
        />
        <path d="m16 25.2 1.2 1.2 2.6-3.2" stroke="#1f9d63" strokeWidth="1.3" />
        <rect x="15" y="30.6" width="4.4" height="4.4" rx="1.2" stroke="#c3ceda" strokeWidth=".9" />
        <path d="M22.6 17.6h9.4M22.6 25.2h7M22.6 32.8h8.4" stroke="#c3ceda" strokeWidth="1.8" />
      </g>
    </>
  ),
  hazard: (p) => (
    <>
      {p.shadow(24, 42.6, 17, 2.2)}
      <defs>{p.lin("tri", "#ffd84d", "#f0a800")}</defs>
      <path
        d="M21.2 8.4a3.2 3.2 0 0 1 5.6 0l15.4 27.2a3.2 3.2 0 0 1-2.8 4.8H8.6a3.2 3.2 0 0 1-2.8-4.8Z"
        fill={p.url("tri")}
        stroke="#d38f00"
        strokeWidth=".8"
      />
      {gloss("M20.4 12.4 10.6 30c-.6 1-.2 1.4.6.6l10.6-16.8c.6-1-.6-2.4-1.4-1.4Z", 0.45)}
      <path d="M24 17.4v10" stroke="#2b2b2b" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="24" cy="33.2" r="2" fill="#2b2b2b" />
    </>
  ),
  map: (p) => (
    <>
      {p.shadow(24, 42, 17, 2.4)}
      <defs>
        {p.lin("land", "#e9f5e6", "#d3ead2")}
        {p.lin("pin", "#ff8a63", "#e8472a")}
      </defs>
      <rect
        x="5"
        y="7.6"
        width="38"
        height="32.4"
        rx="7"
        fill={p.url("land")}
        stroke="#cfe3cf"
        strokeWidth=".7"
      />
      <path
        d="M5 27.4c7-4.4 12.4 3.4 19.6-.4S36.4 21 43 23.6v4.4c-6.6-2.4-11 3.4-18.6 7.2-7.4 3.6-13-3.2-19.4.8Z"
        fill="#b8dcf2"
      />
      <path d="M14 7.6 19 40M5 18.4h38" stroke="#fff" strokeWidth="2.2" />
      <rect x="27.6" y="10.6" width="11" height="6.4" rx="2" fill="#bfe2b6" />
      <path d="M24 10.4a7 7 0 0 1 7 7c0 5.4-7 11.6-7 11.6s-7-6.2-7-11.6a7 7 0 0 1 7-7Z" fill={p.url("pin")} />
      <ellipse cx="24" cy="29.4" rx="3" ry=".9" fill="#0b1a33" opacity=".2" />
      <circle cx="24" cy="17.4" r="2.6" fill="#fff" />
      {gloss("M19.6 15.4c.4-1.8 1.8-3.2 3.6-3.6-.8 1-1.4 2.2-1.6 3.6Z", 0.5)}
    </>
  ),
  person: (p) => (
    <>
      {p.disc("#eef3fc", "#d3def5")}
      <defs>
        {p.lin("shirt", "#7b9be6", "#4466c8")}
        {p.rad("face", "#ffe1cf", "#f2b99a")}
      </defs>
      <path
        d="M11.4 39.4c1.6-7.6 6.6-11.2 12.6-11.2s11 3.6 12.6 11.2a20.8 20.8 0 0 1-25.2 0Z"
        fill={p.url("shirt")}
      />
      <circle cx="24" cy="18.6" r="6.6" fill={p.url("face")} />
      <path
        d="M17.4 18c0-4.4 2.8-7 6.6-7s6.8 2.6 6.6 6.4c-2.6.4-6.6-1-8.4-3.2-1 2-2.6 3.4-4.8 3.8Z"
        fill="#3a2a22"
      />
    </>
  ),
  calendar: (p) => (
    <>
      {p.shadow(24, 42.4, 16, 2.4)}
      <defs>
        {p.lin("page", "#ffffff", "#f1f4f8")}
        {p.lin("head", "#ff8a63", "#e8472a")}
      </defs>
      <rect
        x="7"
        y="9.4"
        width="34"
        height="31"
        rx="6.4"
        fill={p.url("page")}
        stroke="#dbe3ec"
        strokeWidth=".7"
      />
      <path d="M7 15.8a6.4 6.4 0 0 1 6.4-6.4h21.2a6.4 6.4 0 0 1 6.4 6.4v2H7Z" fill={p.url("head")} />
      <rect x="14.2" y="6.4" width="2.6" height="6.4" rx="1.3" fill="#8c97a5" />
      <rect x="31.2" y="6.4" width="2.6" height="6.4" rx="1.3" fill="#8c97a5" />
      <g fill="#c9d3df">
        <circle cx="14.4" cy="23.6" r="1.8" />
        <circle cx="21.2" cy="23.6" r="1.8" />
        <circle cx="34" cy="23.6" r="1.8" />
        <circle cx="14.4" cy="30.4" r="1.8" />
        <circle cx="21.2" cy="30.4" r="1.8" />
        <circle cx="27.6" cy="30.4" r="1.8" />
        <circle cx="34" cy="30.4" r="1.8" />
        <circle cx="14.4" cy="36.2" r="1.8" />
      </g>
      <circle cx="27.6" cy="23.6" r="3.4" fill="#ff6a45" />
      <circle cx="27.6" cy="23.6" r="1.2" fill="#fff" />
    </>
  ),
  receipt: (p) => (
    <>
      {p.shadow(24, 43, 12, 2)}
      <defs>{p.lin("paper", "#ffffff", "#eef1f5")}</defs>
      <path
        d="M11.6 6.6a2 2 0 0 1 2-2h20.8a2 2 0 0 1 2 2v35l-3.5-2.4-3.4 2.4-3.5-2.4-3.5 2.4-3.4-2.4-3.5 2.4Z"
        fill={p.url("paper")}
        stroke="#d6dde6"
        strokeWidth=".7"
        strokeLinejoin="round"
      />
      <path
        d="M16.4 12h10M16.4 17.2h15M16.4 22.2h12"
        stroke="#c3ceda"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M16.4 29.6h15" stroke="#0b1a33" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" />
      <circle cx="31" cy="12" r="3.2" fill="#e5f6ed" />
      <path
        d="m29.6 12 1 1 1.8-2.1"
        stroke="#1f9d63"
        strokeWidth="1.1"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  plant: (p) => (
    <>
      {p.disc("#f0f7ec", "#d5e9cc")}
      <defs>
        {p.lin("pot", "#e9875a", "#b9532c")}
        {p.lin("leaf", "#8fd16a", "#3f8a3a", "diag")}
      </defs>
      <path d="M24 30V18" stroke="#3f7a35" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 23c-6.6.6-10.6-3.4-10.8-9 6-.4 10.4 3.4 10.8 9Z" fill={p.url("leaf")} />
      <path d="M24 20.6c.4-6.2 4.8-10.2 10.6-10-.2 6-4.4 10-10.6 10Z" fill={p.url("leaf")} />
      <path d="M24 27c-4.4-.4-7.4 2-8.4 5 4.4.6 7.6-1.4 8.4-5Z" fill={p.url("leaf")} />
      <path
        d="M14.4 14.6c3.2 1.6 6.4 4.4 9.4 8.2M34 11.2c-3.4 2.2-6.6 5.2-9.6 9"
        stroke="#2f6b2c"
        strokeWidth=".5"
        fill="none"
        opacity=".6"
      />
      <path d="M15.6 30h16.8l-1.8 9.4a2 2 0 0 1-2 1.6h-9.2a2 2 0 0 1-2-1.6Z" fill={p.url("pot")} />
      <rect x="14.6" y="29" width="18.8" height="3.4" rx="1.4" fill="#d9764a" />
      {gloss("M17.4 33h2l1.2 6.4h-1.4Z", 0.3)}
    </>
  ),
  coffee: (p) => (
    <>
      {p.plate()}
      <defs>
        {p.rad("cup", "#ffffff", "#e6e1d9", "38%", "32%", "80%")}
        {p.rad("brew", "#a7673d", "#5b3016", "45%", "40%", "70%")}
      </defs>
      <path
        d="M33.6 22.6c3.4-.8 5.4 1.2 5 3.2-.4 2.2-2.8 3-5.6 2"
        stroke="#e1dbd2"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="24" cy="24.6" r="10.8" fill={p.url("cup")} />
      <circle cx="24" cy="24.6" r="8.6" fill={p.url("brew")} />
      <path
        d="M24 29.4c-3.2-2-5-3.8-5-5.8a2.6 2.6 0 0 1 5-1 2.6 2.6 0 0 1 5 1c0 2-1.8 3.8-5 5.8Z"
        fill="#f4e1c6"
      />
      <path d="M24 22.6v5.4" stroke="#c99a6b" strokeWidth=".5" opacity=".6" />
      <path
        d="M17.4 20.2a8.6 8.6 0 0 1 5-3.4"
        stroke="#fff"
        strokeOpacity=".35"
        strokeWidth=".9"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  bike: (p) => (
    <>
      {p.disc("#eef6f8", "#d2e6ec")}
      <defs>{p.lin("frame", "#2fb3a0", "#167a6c", "diag")}</defs>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="14.4" cy="29.4" r="7.2" stroke="#26313d" strokeWidth="2.2" />
        <circle cx="33.6" cy="29.4" r="7.2" stroke="#26313d" strokeWidth="2.2" />
        <circle cx="14.4" cy="29.4" r="5" stroke="#9aa6b2" strokeWidth=".5" />
        <circle cx="33.6" cy="29.4" r="5" stroke="#9aa6b2" strokeWidth=".5" />
        <path
          d="M14.4 29.4 20.6 19h11.4l1.6 10.4M20.6 19l4.4 10.4h-10.6M25 29.4 32 19"
          stroke={p.url("frame")}
          strokeWidth="2.2"
        />
        <path d="M19 16.6h4.4" stroke="#26313d" strokeWidth="2" />
        <path d="M31.4 19l-1-4.2h3.4" stroke="#26313d" strokeWidth="1.8" />
      </g>
      <circle cx="25" cy="29.4" r="1.6" fill="#26313d" />
    </>
  ),
  wrench: (p) => (
    <>
      {p.disc("#f2f4f7", "#d9dee5")}
      <defs>
        {p.lin("steel", "#f4f6f9", "#8a94a1", "diag")}
        {p.lin("nut", "#ffd36a", "#e09a1c", "diag")}
      </defs>
      <path
        d="M31.6 9.6a7.4 7.4 0 0 0-8 9.4L11.2 31.4a3.2 3.2 0 0 0 4.6 4.6L28.2 23.6a7.4 7.4 0 0 0 9.4-8l-4.4 4.4-4.4-1-1-4.4Z"
        fill={p.url("steel")}
        stroke="#7c8693"
        strokeWidth=".7"
        strokeLinejoin="round"
      />
      <circle cx="13.6" cy="33.6" r="1.3" fill="#7c8693" />
      <path
        d="m30.6 33.4 3.4-2 3.4 2v4l-3.4 2-3.4-2Z"
        fill={p.url("nut")}
        stroke="#c58410"
        strokeWidth=".6"
      />
      <circle cx="34" cy="35.4" r="1.4" fill="#fff6dc" />
      {gloss("M30.4 11c-2.4.6-4.6 3-4.4 6l-1 1c-.6-3.6 1.8-6.8 5.4-7Z", 0.7)}
    </>
  ),
  book: (p) => (
    <>
      {p.shadow(24, 42, 15, 2.4)}
      <defs>
        {p.lin("cover", "#6f8fe8", "#3c5cc4", "diag")}
        {p.lin("pages", "#ffffff", "#e9edf3", "right")}
      </defs>
      <path
        d="M12 8.4h22.4a3 3 0 0 1 3 3v26.8H14.4a3 3 0 0 1-3-3V9Z"
        fill={p.url("pages")}
        stroke="#d6dde6"
        strokeWidth=".6"
      />
      <path d="M10.6 7.6a3 3 0 0 1 3-3h21.8v29H13.6a3 3 0 0 0-3 3Z" fill={p.url("cover")} />
      <path d="M13.6 33.6h21.8v4.6H13.6a2.3 2.3 0 0 1 0-4.6Z" fill="#fff" />
      <path d="M14.6 35.9h19" stroke="#d6dde6" strokeWidth=".5" />
      <path d="M28.6 4.6h4.4v12.2l-2.2-1.8-2.2 1.8Z" fill="#ff6a45" />
      <path
        d="M15.6 12.6h9M15.6 16.4h6"
        stroke="#fff"
        strokeOpacity=".75"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {gloss("M12.4 8.6c0-1.6.8-2.6 2-2.6h1v26.4h-3Z", 0.18)}
    </>
  ),
  bus: (p) => (
    <>
      {p.shadow(24, 41.8, 18, 2.2)}
      <defs>{p.lin("body", "#ffd34d", "#efa50a")}</defs>
      <path
        d="M5.6 16.4a5 5 0 0 1 5-5h22.8c4.2 0 6.6 2.6 7.6 6.4l1.4 5.4v11.4a2 2 0 0 1-2 2H7.6a2 2 0 0 1-2-2Z"
        fill={p.url("body")}
      />
      <path d="M5.6 27.6h36.8v2.2H5.6Z" fill="#2b2b2b" opacity=".75" />
      <g fill="#cfe6f7">
        <rect x="9" y="15.4" width="6.4" height="6.8" rx="1.4" />
        <rect x="17.4" y="15.4" width="6.4" height="6.8" rx="1.4" />
        <rect x="25.8" y="15.4" width="6.4" height="6.8" rx="1.4" />
        <path d="M34.2 15.4h1.6c1.8 0 2.8 1 3.4 2.6l1.2 4.2h-6.2Z" />
      </g>
      <path
        d="M9.6 16.2l3.4 5.2M18 16.2l3.4 5.2M26.4 16.2l3.4 5.2"
        stroke="#fff"
        strokeOpacity=".6"
        strokeWidth=".9"
      />
      <circle cx="14" cy="36" r="4" fill="#26313d" />
      <circle cx="34" cy="36" r="4" fill="#26313d" />
      <circle cx="14" cy="36" r="1.6" fill="#b9c3cf" />
      <circle cx="34" cy="36" r="1.6" fill="#b9c3cf" />
      <rect x="39.4" y="24" width="3" height="2.2" rx="1" fill="#fff6c2" />
    </>
  ),
  truck: (p) => (
    <>
      {p.shadow(24, 41.8, 19, 2.2)}
      <defs>
        {p.lin("box", "#ffffff", "#dbe3ec")}
        {p.lin("cab", "#6a9bee", "#2b5dbd")}
      </defs>
      <rect x="3.6" y="11.4" width="25.2" height="22.8" rx="2.4" fill={p.url("box")} />
      <path d="M3.6 24.4h25.2v3.4H3.6Z" fill="#3f78d8" />
      <path d="M10 13.4v9M16.2 13.4v9M22.4 13.4v9" stroke="#c3ced9" strokeWidth=".8" strokeLinecap="round" />
      <path d="M29.8 17h6.2a4 4 0 0 1 3.5 2.1l3.7 6.8a5 5 0 0 1 .6 2.4v5.9h-14Z" fill={p.url("cab")} />
      <path d="M32.4 19.8h3.3a1.8 1.8 0 0 1 1.6 1l2.6 4.8h-7.5Z" fill="#d8eaf9" />
      <rect x="42" y="29" width="1.8" height="2.8" rx=".8" fill="#fff3b8" />
      <rect x="3.6" y="33.6" width="40.4" height="2.8" rx="1.2" fill="#39434f" />
      {[11.4, 20.4, 36.4].map((x) => (
        <g key={x}>
          <circle cx={x} cy="36.8" r="4.2" fill="#232d38" />
          <circle cx={x} cy="36.8" r="1.7" fill="#b9c3cf" />
        </g>
      ))}
    </>
  ),
  crops: (p) => (
    <>
      {p.shadow(24, 41.6, 19, 2.6)}
      <defs>
        {p.rad("tomato", "#ff9170", "#cb371c")}
        {p.rad("onion", "#e2a1c2", "#8c3565")}
        {p.lin("green", "#8fd16a", "#3a8238", "diag")}
        {p.lin("wood", "#e8b878", "#bd8142")}
      </defs>
      <path d="M12 27c-5.6-4-6.4-10.4-3.4-15.4 5.2 2.4 7.6 8.4 6.4 15.4Z" fill={p.url("green")} />
      <path d="M15 27c-2.4-6.4-.6-12.8 4.4-16.6 3.4 5.4 2.6 11.8-1.4 16.6Z" fill={p.url("green")} />
      <path d="M12 26c-1-4.4-2-8.4-2.8-12M16.4 26c.8-4.8 1.8-9 2.8-13" stroke="#2f6b2c" strokeWidth=".6" />
      <circle cx="38" cy="22.4" r="6" fill={p.url("tomato")} />
      <path d="M35.4 16.8l2.6 1.4 2.6-1.6-1.6 2.8h-2Z" fill="#3a8238" />
      <path
        d="M27 11c-.4 2.6-1.4 3.8-3.4 5.2a7 7 0 1 0 7.6 0c-2.2-1.4-3-2.6-3.2-5.2Z"
        fill={p.url("onion")}
      />
      <path
        d="M25 16.4a11 11 0 0 0-1.6 11M29.8 16.4a11 11 0 0 1 1.6 11"
        stroke="#7a2b57"
        strokeWidth=".6"
        fill="none"
        opacity=".6"
      />
      <rect x="5" y="26" width="38" height="6.4" rx="1.4" fill={p.url("wood")} />
      <rect x="5" y="34" width="38" height="6.4" rx="1.4" fill={p.url("wood")} />
      <path d="M8 25.4h4.4v15.6H8ZM35.6 25.4H40v15.6h-4.4Z" fill="#a86f35" />
      {gloss("M13.6 27.2h20v1.2h-20Z", 0.35)}
    </>
  ),
  grapes: (p) => (
    <>
      {p.disc("#f7f8ea", "#e2ead0")}
      <defs>
        {p.rad("grape", "#e6f4a8", "#86b035")}
        {p.lin("leaf", "#7cc262", "#357a35", "diag")}
      </defs>
      <path
        d="M25 17c.2-3.4 1-5.6 3-7.6"
        stroke="#7b5a32"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M24.6 13.6c-4.2 2.4-8.8 1.2-11.4-2.6 4-2.8 9-1.8 11.4 2.6Z" fill={p.url("leaf")} />
      {[
        [15.4, 19.6],
        [21.8, 19],
        [28.2, 19],
        [34.2, 19.8],
        [18.6, 25],
        [25, 24.8],
        [31.2, 25.2],
        [21.8, 30.8],
        [28, 31],
        [24.8, 36.6],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="3.9" fill={p.url("grape")} />
          <circle cx={(x ?? 0) - 1.3} cy={(y ?? 0) - 1.4} r=".9" fill="#fff" opacity=".7" />
        </g>
      ))}
    </>
  ),
  chat: (p) => (
    <>
      {p.disc("#eef3fc", "#d6e0f5")}
      <defs>
        {p.lin("b1", "#6f95ee", "#3f66d2", "diag")}
        {p.lin("b2", "#ffffff", "#edf1f7")}
      </defs>
      <path
        d="M8.6 15.4a5 5 0 0 1 5-5h13.6a5 5 0 0 1 5 5v6.4a5 5 0 0 1-5 5h-9.4l-5.6 4.2v-4.4a5 5 0 0 1-3.6-4.8Z"
        fill={p.url("b1")}
      />
      <circle cx="15.4" cy="18.6" r="1.4" fill="#fff" />
      <circle cx="20.4" cy="18.6" r="1.4" fill="#fff" />
      <circle cx="25.4" cy="18.6" r="1.4" fill="#fff" />
      <path
        d="M22.4 26.4a4.6 4.6 0 0 1 4.6-4.6h8.2a4.6 4.6 0 0 1 4.6 4.6v4.6a4.6 4.6 0 0 1-3.2 4.4v3.8l-5-3.6H27a4.6 4.6 0 0 1-4.6-4.6Z"
        fill={p.url("b2")}
        stroke="#d3dcea"
        strokeWidth=".7"
      />
      <path d="M26.6 27.8h8.8M26.6 31.2h5.4" stroke="#b7c5e6" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  parcel: (p) => (
    <>
      {p.shadow(24, 42.4, 17, 2.4)}
      <defs>
        {p.lin("top", "#ecc792", "#d8a668")}
        {p.lin("front", "#d9a462", "#b98140")}
        {p.lin("side", "#c48d4c", "#a06c30")}
      </defs>
      <path d="M24 6.6 41 13.4 24 20.2 7 13.4Z" fill={p.url("top")} />
      <path d="M7 13.4 24 20.2v20.4L7 33.8Z" fill={p.url("front")} />
      <path d="M41 13.4 24 20.2v20.4l17-6.8Z" fill={p.url("side")} />
      <path d="M15.6 10 32.6 16.8v6.6l-3.4 1.4v-6.6L12.2 11.4Z" fill="#f3e2c4" opacity=".85" />
      <path d="M10 22.6 17.4 25.6v5l-7.4-3Z" fill="#fff" />
      <path d="M11.4 24.6l4.6 1.9M11.4 26.6l3 1.2" stroke="#c3ceda" strokeWidth=".7" strokeLinecap="round" />
      <path d="M24 20.2v20.4" stroke="#8f5e28" strokeWidth=".5" opacity=".5" />
    </>
  ),
  heart: (p) => (
    <>
      {p.disc("#fff0f1", "#ffd7dc")}
      <defs>{p.rad("heart", "#ff7a8a", "#d92e4c", "36%", "30%", "80%")}</defs>
      <path
        d="M24 38.4S9.2 29.8 9.2 19.6a7.6 7.6 0 0 1 14.8-2.4 7.6 7.6 0 0 1 14.8 2.4c0 10.2-14.8 18.8-14.8 18.8Z"
        fill={p.url("heart")}
      />
      <path
        d="M11.6 24.4h7l2.2-4.4 3.6 8.4 2.6-5.6 1.4 1.6h8"
        stroke="#fff"
        strokeWidth="1.7"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {gloss("M13.2 16c1.2-2.4 3.8-3.6 6-3-2.2.8-4 2.4-4.8 4.6Z", 0.6)}
    </>
  ),
  ticket: (p) => (
    <>
      {p.shadow(24, 40.6, 18, 2.4)}
      <defs>{p.lin("tix", "#ff8a63", "#e2462c", "diag")}</defs>
      <path
        d="M6 15.6a3 3 0 0 1 3-3h30a3 3 0 0 1 3 3v4a4.4 4.4 0 0 0 0 8.8v4a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-4a4.4 4.4 0 0 0 0-8.8Z"
        fill={p.url("tix")}
      />
      <path d="M31.4 13.6v20.8" stroke="#fff" strokeOpacity=".7" strokeWidth="1" strokeDasharray="1.6 1.8" />
      <path d="m19.4 17.4 1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5Z" fill="#fff" />
      <path d="M35 19.6v8.8" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round" />
      {gloss("M8 14.6h21c-6 1.4-13 2-21 2.4Z", 0.25)}
    </>
  ),
  dumbbell: (p) => (
    <>
      {p.disc("#f2f4f7", "#dbe0e7")}
      <defs>
        {p.lin("plate", "#4a5563", "#1f262f")}
        {p.lin("bar", "#f4f6f9", "#9aa4b1")}
      </defs>
      <ellipse cx="24" cy="35" rx="16" ry="2" fill="#0b1a33" opacity=".12" />
      <rect x="14" y="22.4" width="20" height="3.2" rx="1.2" fill={p.url("bar")} />
      <rect x="8.6" y="14.6" width="5.8" height="18.8" rx="2.4" fill={p.url("plate")} />
      <rect x="33.6" y="14.6" width="5.8" height="18.8" rx="2.4" fill={p.url("plate")} />
      <rect x="5.2" y="18" width="3.8" height="12" rx="1.6" fill={p.url("plate")} />
      <rect x="39" y="18" width="3.8" height="12" rx="1.6" fill={p.url("plate")} />
      {gloss("M9.8 16.2h1.4v15.6h-1.4Z", 0.3)}
      {gloss("M34.8 16.2h1.4v15.6h-1.4Z", 0.3)}
    </>
  ),
  photo: (p) => (
    <>
      {p.shadow(24, 41.6, 16, 2.2)}
      <defs>
        {p.lin("sky", "#9cc8f2", "#e4f1fb")}
        {p.lin("hill", "#8ccf6a", "#4c9a3c")}
      </defs>
      <rect x="6" y="8" width="36" height="32" rx="7" fill={p.url("sky")} />
      <circle cx="31.6" cy="16.6" r="3.6" fill="#ffd86b" />
      <path
        d="M6 31.4c6-6 11.4-8 17-4.4 4-2.6 9.4-2.4 19 2.6V33a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7Z"
        fill={p.url("hill")}
      />
      <rect
        x="6"
        y="8"
        width="36"
        height="32"
        rx="7"
        fill="none"
        stroke="#fff"
        strokeOpacity=".8"
        strokeWidth="1"
      />
    </>
  ),
};
