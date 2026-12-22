import { posterCss } from "~/scene/poster";

const PHOTO_CSS = posterCss("[data-scene-photo]");

/**
 * The still picture that shows before the living meadow loads, and stays when WebGL or motion
 * is unavailable. A photo of the meadow for the current light (public/scene/poster-<phase>.jpg,
 * or -tall on narrow screens; captured from the scene with scripts/scene-tools.mjs posters) sits
 * over a CSS and SVG fallback coloured by the light of the day (app.css --poster-*). The photo is
 * chosen by CSS from <html data-phase> and the window shape (app/scene/poster.ts), so the browser
 * only downloads the one in use; public/phase.js preloads that same file before the first paint.
 */
export function ScenePoster() {
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, var(--poster-top) 0%, var(--poster-mid) 46%, var(--poster-horizon) 64%, var(--poster-grass) 66%, var(--poster-grass-deep) 100%)",
        }}
      />
      <svg
        className="absolute inset-x-0 bottom-0 h-[44%] w-full"
        viewBox="0 0 1600 400"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="poster-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--poster-grass)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--poster-grass)" />
          </linearGradient>
          <linearGradient id="poster-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--poster-grass)" />
            <stop offset="1" stopColor="var(--poster-grass-deep)" />
          </linearGradient>
        </defs>
        <path
          d="M0 70 C 220 40 380 80 600 58 S 1000 30 1240 56 S 1500 70 1600 52 V400 H0Z"
          fill="url(#poster-far)"
        />
        <path d="M0 140 C 260 110 520 150 820 126 S 1340 100 1600 130 V400 H0Z" fill="url(#poster-near)" />
      </svg>
      <style>{PHOTO_CSS}</style>
      {/* the horizon sits 60 % down the photo, as in the live scene's hero framing; cover with
          this position lines the photo up with the live camera at every window shape */}
      <div data-scene-photo="" className="absolute inset-0 bg-cover bg-no-repeat bg-[position:50%_60%]" />
    </div>
  );
}
