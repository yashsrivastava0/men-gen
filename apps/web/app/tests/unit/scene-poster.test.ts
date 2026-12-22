import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { PHASES } from "~/lib/phase";
import { POSTER_SHAPES, posterCss, posterUrl } from "~/scene/poster";

const root = join(__dirname, "..", "..");
const phaseScript = readFileSync(join(root, "public", "phase.js"), "utf8");

/** A media query for the window shape, evaluated for a window of the given width / height. */
function aspectMatches(query: string, aspect: number): boolean {
  const m = /\((max|min)-aspect-ratio:\s*(\d+)\/(\d+)\)/.exec(query);
  if (!m) throw new Error(`unexpected query ${query}`);
  const ratio = Number(m[2]) / Number(m[3]);
  return m[1] === "max" ? aspect <= ratio : aspect >= ratio;
}

/** Run public/phase.js (our own file) against a small stand-in for the page head. */
function runPhaseScript(search: string, aspect: number) {
  const attrs: Record<string, string> = {};
  const added: Array<{ rel?: string; as?: string; href?: string; attrs: Record<string, string> }> = [];
  const storage = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) };
  };
  runInNewContext(phaseScript, {
    document: {
      documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
      head: { appendChild: (el: (typeof added)[number]) => added.push(el) },
      createElement: () => ({
        attrs: {} as Record<string, string>,
        setAttribute(k: string, v: string) {
          this.attrs[k] = v;
        },
      }),
    },
    window: { matchMedia: (q: string) => ({ matches: aspectMatches(q, aspect) }) },
    location: { search },
    sessionStorage: storage(),
    localStorage: storage(),
    URLSearchParams,
    Set,
    JSON,
    Date,
  });
  return { phase: attrs["data-phase"], preload: added[0] };
}

/** The poster the CSS shows for a window shape: the last matching shape wins, as in the CSS. */
function shapeFor(aspect: number) {
  let pick = POSTER_SHAPES.find((s) => s.query === null);
  for (const s of POSTER_SHAPES) if (s.query && aspectMatches(s.query, aspect)) pick = s;
  return pick?.suffix ?? "";
}

describe("scene posters", () => {
  it("has every poster on disk, each a reasonable size for a first picture", () => {
    for (const phase of PHASES)
      for (const shape of POSTER_SHAPES) {
        const file = join(root, "public", posterUrl(phase, shape.suffix));
        expect(existsSync(file), file).toBe(true);
        expect(statSync(file).size).toBeLessThan(300 * 1024);
      }
  });

  it("picks the poster by light and window shape in CSS, one rule per light and shape", () => {
    const css = posterCss("[data-scene-photo]");
    for (const phase of PHASES)
      for (const shape of POSTER_SHAPES) expect(css).toContain(`url(${posterUrl(phase, shape.suffix)})`);
    for (const shape of POSTER_SHAPES) if (shape.query) expect(css).toContain(`@media ${shape.query}{`);
  });

  it("preloads, before the first paint, the same poster the CSS will show", () => {
    // the five check sizes, plus an ultra-wide screen
    for (const [w, h] of [
      [1440, 900],
      [1920, 1080],
      [1366, 650],
      [820, 1180],
      [390, 844],
      [2560, 1080],
    ] as const) {
      const { phase, preload } = runPhaseScript("?tod=golden", w / h);
      expect(phase).toBe("golden");
      expect(preload?.rel).toBe("preload");
      expect(preload?.as).toBe("image");
      expect(preload?.attrs.fetchpriority).toBe("high");
      expect(preload?.href).toBe(posterUrl("golden", shapeFor(w / h)));
    }
  });

  it("uses the shapes the capture tool writes", () => {
    const tools = readFileSync(join(root, "scripts", "scene-tools.mjs"), "utf8");
    for (const shape of POSTER_SHAPES)
      expect(tools).toContain(`["${shape.suffix}", [${shape.size[0]}, ${shape.size[1]}]]`);
  });

  it("gives phones and tablets the tall poster and very wide screens the wide one", () => {
    expect(shapeFor(390 / 844)).toBe("-tall");
    expect(shapeFor(820 / 1180)).toBe("-tall");
    expect(shapeFor(1440 / 900)).toBe("");
    expect(shapeFor(1920 / 1080)).toBe("");
    expect(shapeFor(1366 / 650)).toBe("-wide");
  });
});
