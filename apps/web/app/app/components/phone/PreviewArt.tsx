import type { ArtKey } from "./types";

/**
 * Small, hand-drawn illustrations for the example apps (no photos: nothing that belongs to
 * others, nothing heavy). Each is a 48x48 SVG drawn with flat shapes and one soft highlight.
 */
export function PreviewArt({ art, className }: { art: ArtKey; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      {ART[art] ?? ART.plant}
    </svg>
  );
}

const plate = (rim = "#ffffff", well = "#f3efe9") => (
  <>
    <ellipse cx="24" cy="27" rx="20" ry="15" fill="#000" opacity=".08" />
    <circle cx="24" cy="24" r="19" fill={rim} />
    <circle cx="24" cy="24" r="14.5" fill={well} />
  </>
);

const ART: Partial<Record<ArtKey, React.ReactNode>> = {
  "dish-pasta": (
    <>
      {plate()}
      <path d="M13 25c2-6 7-9 11-9s9 3 11 9c-3 4-7 6-11 6s-8-2-11-6Z" fill="#f2c14e" />
      <path
        d="M15 23c3-2 5 1 8-1s5 1 8-1M15.5 27c3-2 6 1 9-1s5 1 8-1"
        stroke="#e0a63a"
        strokeWidth="1.3"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="20" cy="21" r="2.2" fill="#d9472b" />
      <circle cx="28" cy="24" r="2" fill="#d9472b" />
      <path d="M24 18.5c1.5-1.8 3.5-1.8 4.5-.6-1.6.3-3 1-4.5.6Z" fill="#3f9b46" />
    </>
  ),
  "dish-salad": (
    <>
      {plate()}
      <path
        d="M12.5 25c1-6 6-10 11.5-10S34.5 19 35.5 25c-3 4.5-7 6.5-11.5 6.5S15.5 29.5 12.5 25Z"
        fill="#7cc15a"
      />
      <path
        d="M16 22c2-3 5-4 7-3M25 18c3 0 6 2 7 5"
        stroke="#4e9a3a"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="19" cy="26" r="2.4" fill="#ef5a43" />
      <circle cx="28.5" cy="22" r="2.2" fill="#ef5a43" />
      <ellipse cx="25" cy="27.5" rx="2.6" ry="1.6" fill="#fff4d6" />
      <circle cx="31" cy="27" r="1.6" fill="#3a3a3a" opacity=".75" />
    </>
  ),
  "dish-bowl": (
    <>
      <ellipse cx="24" cy="38" rx="15" ry="3.5" fill="#000" opacity=".08" />
      <path d="M8 22h32c0 9-7 15-16 15S8 31 8 22Z" fill="#2f6fa8" />
      <path d="M8 22h32c-.4 2-1 3.6-2 5H10c-1-1.4-1.6-3-2-5Z" fill="#fff" opacity=".18" />
      <ellipse cx="24" cy="22" rx="16" ry="4.5" fill="#f4e2b8" />
      <circle cx="18" cy="21" r="3" fill="#e9893c" />
      <circle cx="26" cy="20" r="2.6" fill="#5aa64a" />
      <circle cx="31" cy="22" r="2.2" fill="#e05a3e" />
    </>
  ),
  "dish-dessert": (
    <>
      {plate()}
      <path d="M16 28l8-12 8 12Z" fill="#f6d6a8" />
      <path d="M16 28l8-12 8 12" fill="none" stroke="#e3b77a" strokeWidth="1.2" />
      <path d="M17.5 25.8h13" stroke="#c8553d" strokeWidth="2" />
      <circle cx="24" cy="15.5" r="2.4" fill="#d9372b" />
    </>
  ),
  drink: (
    <>
      <ellipse cx="24" cy="41" rx="9" ry="2.5" fill="#000" opacity=".08" />
      <path d="M15 12h18l-2.5 27a2 2 0 0 1-2 1.8h-9a2 2 0 0 1-2-1.8Z" fill="#fff" stroke="#d9e2ea" />
      <path d="M16.3 20h15.4l-1.6 18.5a1.5 1.5 0 0 1-1.5 1.3h-9.2a1.5 1.5 0 0 1-1.5-1.3Z" fill="#f59a3c" />
      <circle cx="29" cy="12" r="4.5" fill="#f7d34a" />
      <path d="M27 8l4-5" stroke="#3f9b46" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  yoga: (
    <>
      <circle cx="24" cy="24" r="20" fill="#e9f1ea" />
      <circle cx="24" cy="13.5" r="3.6" fill="#2f4858" />
      <path
        d="M24 17.5v10M24 20.5l-9-4M24 20.5l9-4M24 27.5l-8 6h16l-8-6"
        stroke="#2f4858"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <ellipse cx="24" cy="36" rx="13" ry="2" fill="#7fb48a" />
    </>
  ),
  class: (
    <>
      <rect x="6" y="9" width="36" height="30" rx="7" fill="#eaf0fb" />
      <rect x="6" y="9" width="36" height="8" rx="4" fill="#5a7fd8" />
      <circle cx="16" cy="27" r="3" fill="#5a7fd8" />
      <path d="M22 25h13M22 30h9" stroke="#9fb3e3" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  pass: (
    <>
      <rect x="5" y="12" width="38" height="24" rx="6" fill="#2f4858" />
      <circle cx="35" cy="24" r="6" fill="#f2c14e" />
      <path d="M11 20h14M11 26h9" stroke="#fff" strokeOpacity=".8" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  hardhat: (
    <>
      <circle cx="24" cy="24" r="20" fill="#fff4dc" />
      <path d="M11 29c0-8 6-14 13-14s13 6 13 14Z" fill="#f2b705" />
      <path d="M24 15v14" stroke="#d99a00" strokeWidth="2" />
      <rect x="8" y="28.5" width="32" height="4" rx="2" fill="#e0a100" />
    </>
  ),
  checklist: (
    <>
      <rect x="10" y="6" width="28" height="36" rx="5" fill="#fff" stroke="#dbe3ec" />
      <path
        d="M15 16l2.5 2.5L22 14M15 25l2.5 2.5L22 23"
        stroke="#1f9d63"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M25 16.5h8M25 25.5h8M15 34h18" stroke="#b9c6d4" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  hazard: (
    <>
      <path d="M24 7 43 39H5Z" fill="#f2b705" stroke="#d99a00" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M24 18v10" stroke="#2b2b2b" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="33.5" r="1.9" fill="#2b2b2b" />
    </>
  ),
  map: (
    <>
      <rect x="5" y="8" width="38" height="32" rx="7" fill="#dff0e3" />
      <path d="M5 28c8-4 12 4 20 0s12-6 18-3" stroke="#9fd0ae" strokeWidth="5" fill="none" />
      <path d="M24 14a6 6 0 0 1 6 6c0 5-6 10-6 10s-6-5-6-10a6 6 0 0 1 6-6Z" fill="#ff6a45" />
      <circle cx="24" cy="20" r="2.2" fill="#fff" />
    </>
  ),
  person: (
    <>
      <circle cx="24" cy="24" r="20" fill="#e8eef9" />
      <circle cx="24" cy="19" r="6.5" fill="#5a7fd8" />
      <path d="M12 37c2-7 7-10 12-10s10 3 12 10" fill="#5a7fd8" />
    </>
  ),
  calendar: (
    <>
      <rect x="7" y="10" width="34" height="30" rx="6" fill="#fff" stroke="#dbe3ec" />
      <path d="M7 18h34" stroke="#dbe3ec" />
      <rect x="7" y="10" width="34" height="8" rx="4" fill="#ff6a45" />
      <circle cx="17" cy="27" r="2.3" fill="#b9c6d4" />
      <circle cx="24" cy="27" r="2.3" fill="#ff6a45" />
      <circle cx="31" cy="27" r="2.3" fill="#b9c6d4" />
      <circle cx="17" cy="34" r="2.3" fill="#b9c6d4" />
    </>
  ),
  receipt: (
    <>
      <path d="M12 6h24v36l-4-3-4 3-4-3-4 3-4-3-4 3Z" fill="#fff" stroke="#dbe3ec" strokeLinejoin="round" />
      <path d="M17 15h14M17 21h14M17 27h9" stroke="#b9c6d4" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  plant: (
    <>
      <circle cx="24" cy="24" r="20" fill="#e9f3e4" />
      <path d="M24 38V22" stroke="#3f8a3a" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 26c-7 0-10-5-10-10 6 0 10 4 10 10ZM24 23c0-6 4-10 10-10 0 6-4 10-10 10Z" fill="#6fb34f" />
    </>
  ),
};
