// Tools for the meadow background (uses the installed Google Chrome, GPU on, so WebGL is real).
//
//   node scripts/scene-tools.mjs shot --base http://127.0.0.1:5191 --size 1440x900 --tod day \
//     [--freeze 7] [--mode composing] [--journey 0.5] [--pointer 0.4,-0.6] [--quality high] \
//     [--scene-only] [--poster-only] [--lose [restore]] [--path /] --out shots/scene/x.png
//   node scripts/scene-tools.mjs perf --base http://127.0.0.1:5191 --size 1920x1080 --tod day \
//     [--qualities high,medium,low] [--seconds 4] [--hide sky,blades,...]
//   node scripts/scene-tools.mjs posters --base http://127.0.0.1:5191 [--out public/scene] [--quality 72]
//
// "shot" and "perf" use the scene's debug handle (?scene-debug=1 exposes window.__meadow).
// "posters" writes one still per light (hero framing, 1600 x 900, no page UI) as JPEG.
import { mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";

const [command = "shot", ...rest] = process.argv.slice(2);
const args = Object.fromEntries(
  rest.reduce((acc, a, i, all) => {
    if (a.startsWith("--"))
      acc.push([a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? "1" : all[i + 1]]);
    return acc;
  }, []),
);
const base = args.base ?? "http://127.0.0.1:5191";
const size = (s) => s.split("x").map(Number);

/** Show only the canvas: hides the page UI and the CSS poster underneath. */
const SCENE_ONLY_CSS = `
  * { visibility: hidden !important; }
  canvas { visibility: visible !important; opacity: 1 !important; transition: none !important; }
`;

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl"],
});

async function open(params, [w, h], path = "/") {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error(`  page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && console.error(`  console error: ${m.text()}`));
  const q = new URLSearchParams(params);
  await page.goto(`${base}${path}?${q}`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-scene-live="true"]', { timeout: 15000 });
  return page;
}

try {
  if (command === "shot") {
    const params = { tod: args.tod ?? "day", "scene-debug": "1" };
    if (args.freeze) params.freeze = args.freeze;
    if (args.quality) params.quality = args.quality;
    const page = await open(params, size(args.size ?? "1440x900"), args.path ?? "/");
    await page.evaluate(
      ({ mode, journey, pointer }) => {
        const s = window.__meadow?.scene;
        if (!s) throw new Error("no scene debug handle");
        if (mode) s.setMode(mode);
        if (journey) s.setJourney(Number(journey));
        if (pointer) {
          const [x, y] = pointer.split(",").map(Number);
          s.setPointer(x, y);
        }
      },
      { mode: args.mode, journey: args.journey, pointer: args.pointer },
    );
    if (args["scene-only"]) await page.addStyleTag({ content: SCENE_ONLY_CSS });
    if (args["poster-only"]) await page.addStyleTag({ content: "canvas { visibility: hidden !important; }" });
    if (args.lose) {
      // lose the WebGL context (the poster must show), then optionally restore it
      await page.evaluate(() => {
        const gl = document.querySelector("canvas")?.getContext("webgl2");
        const ext = gl?.getExtension("WEBGL_lose_context");
        ext?.loseContext();
        window.__loseExt = ext;
      });
      await page.waitForTimeout(800);
      if (args.lose === "restore") await page.evaluate(() => window.__loseExt?.restoreContext());
    }
    await page.waitForTimeout(Number(args.wait ?? 4500));
    const out = args.out ?? "shots/scene/shot.png";
    mkdirSync(dirname(out), { recursive: true });
    await page.screenshot({ path: out });
    console.log(out);
  } else if (command === "perf") {
    const qualities = (args.qualities ?? "high,medium,low").split(",");
    const seconds = Number(args.seconds ?? 4);
    for (const quality of qualities) {
      const page = await open(
        { tod: args.tod ?? "day", quality, "scene-debug": "1" },
        size(args.size ?? "1920x1080"),
      );
      await page.waitForTimeout(2000);
      await page.evaluate(
        (hide) => {
          for (const name of hide) window.__meadow.show(name, false);
          window.__meadow.frameMs.length = 0;
          window.__meadow.intervalMs.length = 0;
        },
        (args.hide ?? "").split(",").filter(Boolean),
      );
      await page.waitForTimeout(seconds * 1000);
      const r = await page.evaluate(() => ({
        frame: [...window.__meadow.frameMs],
        interval: [...window.__meadow.intervalMs],
        tier: window.__meadow.tier(),
        bench: [1, 2, 3].map(() => window.__meadow.bench(30)),
      }));
      const stat = (xs) => {
        const s = [...xs].sort((a, b) => a - b);
        const at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
        return `median ${at(0.5).toFixed(2)} ms, p90 ${at(0.9).toFixed(2)} ms (n=${s.length})`;
      };
      const gpu = Math.min(...r.bench).toFixed(2);
      console.log(
        `${quality} (${r.tier}) GPU ${gpu} ms/frame; render+sync ${stat(r.frame)}; interval ${stat(r.interval)}`,
      );
      await page.close();
    }
  } else if (command === "posters") {
    const outDir = args.out ?? "public/scene";
    mkdirSync(outDir, { recursive: true });
    for (const tod of ["dawn", "day", "golden", "night"]) {
      const page = await open({ tod, still: "1", freeze: args.freeze ?? "6", quality: "high" }, [1600, 900]);
      await page.addStyleTag({ content: SCENE_ONLY_CSS });
      await page.waitForTimeout(800);
      const file = join(outDir, `poster-${tod}.jpg`);
      await page.screenshot({ path: file, type: "jpeg", quality: Number(args.quality ?? 72) });
      console.log(`${file}  ${(statSync(file).size / 1024).toFixed(0)} KB`);
      await page.close();
    }
  } else {
    console.error(`unknown command ${command}`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
