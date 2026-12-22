// Tools for the meadow background (uses the installed Google Chrome, GPU on, so WebGL is real).
//
//   node scripts/scene-tools.mjs shot --base http://127.0.0.1:5191 --size 1440x900 --tod day \
//     [--freeze 7] [--mode composing] [--journey 0.5] [--pointer 0.4,-0.6] [--quality high] \
//     [--scene-only] [--poster-only] [--lose [restore]] [--path /] [--dpr 2] [--clip x,y,w,h] \
//     --out shots/scene/x.png
//   node scripts/scene-tools.mjs perf --base http://127.0.0.1:5191 --size 1920x1080 --tod day \
//     [--qualities high,medium,low] [--seconds 4] [--hide sky,blades,...]
//   node scripts/scene-tools.mjs posters --base http://127.0.0.1:5191 [--out public/scene] [--quality 72]
//   node scripts/scene-tools.mjs match --base http://127.0.0.1:5191 [--sizes 1440x900,...] [--tod day,night]
//   node scripts/scene-tools.mjs pageperf --base http://127.0.0.1:5191 --size 2560x1440 --dpr 2 \
//     [--pages hero,composing,workspace,projects] [--seconds 5] [--glass off] [--idle 9] [--debug]
//
// "shot" and "perf" use the scene's debug handle (?scene-debug=1 exposes window.__meadow).
// "posters" writes three stills per light (hero framing; standard, wide and tall; no page UI).
// "match" compares each poster with the live still it fades into; "pageperf" times real pages.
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
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: Number(args.dpr ?? 1),
  });
  page.on("pageerror", (e) => console.error(`  page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && console.error(`  console error: ${m.text()}`));
  const q = new URLSearchParams(params);
  await page.goto(`${base}${path}?${q}`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-scene-live="true"]', { timeout: 15000 });
  return page;
}

/**
 * Frame timing with the real page on top of the meadow (glass and all), the way a visitor sees it.
 * For each page: requestAnimationFrame intervals of the page (the whole pipeline: scene, layout,
 * compositing of every backdrop-filter) and how often the scene actually drew (counted from the
 * WebGL clears, so it works on any build). --glass off removes every backdrop-filter, to show what
 * the glass costs. --idle waits that many seconds without input before measuring.
 */
async function pagePerf() {
  const [w, h] = size(args.size ?? "1440x900");
  const dpr = Number(args.dpr ?? 1);
  const seconds = Number(args.seconds ?? 5);
  const pages = (args.pages ?? "hero,composing,workspace,projects").split(",");
  const signedIn = JSON.stringify({
    state: { signedIn: true, userName: "Asha", timeMode: "auto", draftIdea: "" },
    version: 0,
  });
  const PATHS = {
    hero: "/",
    composing: "/",
    journey: "/",
    signin: "/sign-in",
    workspace: "/app/p/new?scenario=table-ordering",
    projects: "/app",
  };
  for (const name of pages) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    await context.addInitScript(
      ([ui]) => {
        if (ui && !sessionStorage.getItem("perf-seeded")) {
          sessionStorage.setItem("perf-seeded", "1");
          localStorage.setItem("mobigen-ui", ui);
        }
        // count the scene's draws: three.js clears once per rendered frame
        window.__clears = 0;
        const clear = WebGL2RenderingContext.prototype.clear;
        WebGL2RenderingContext.prototype.clear = function (mask) {
          window.__clears++;
          return clear.call(this, mask);
        };
      },
      // the sign-in page is only shown to visitors who are signed out
      [name === "signin" ? "" : signedIn],
    );
    const page = await context.newPage();
    page.on("pageerror", (e) => console.error(`  page error: ${e.message}`));
    const path = PATHS[name] ?? name;
    const q = new URLSearchParams({ tod: args.tod ?? "day" });
    if (args.quality) q.set("quality", args.quality);
    // --debug: also report the tier and pace (builds before the pacing waited for the GPU after
    // every frame in debug mode, so leave it off when timing those)
    if (args.debug) q.set("scene-debug", "1");
    const sep = path.includes("?") ? "&" : "?";
    await page.goto(`${base}${path}${sep}${q}`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-scene-live="true"]', { timeout: 15000 });
    if (args.debug) await page.evaluate(() => (window.__meadow.sync = false));
    if (name === "composing") {
      await page.locator("textarea").first().click();
      await page.keyboard.type("Let guests order dinner", { delay: 10 });
    }
    if (name === "journey") await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.35));
    if (args.glass === "off")
      await page.addStyleTag({
        content: "* { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }",
      });
    if (args.css) await page.addStyleTag({ content: args.css });
    // let the scene settle (auto quality, the camera glide) and, for --idle, wait without input
    await page.mouse.move(w * 0.5, h * 0.4);
    await page.waitForTimeout(2500 + Number(args.idle ?? 0) * 1000);
    const r = await page.evaluate(
      (ms) =>
        new Promise((resolve) => {
          const xs = [];
          let last = -1;
          const c0 = window.__clears;
          const t0 = performance.now();
          const tick = (t) => {
            if (last >= 0) xs.push(t - last);
            last = t;
            if (t - t0 < ms) requestAnimationFrame(tick);
            else resolve({ xs, draws: window.__clears - c0, span: t - t0 });
          };
          requestAnimationFrame(tick);
        }),
      seconds * 1000,
    );
    const s = [...r.xs].sort((a, b) => a - b);
    const at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
    const late = r.xs.filter((x) => x > 25).length;
    const info = args.debug
      ? await page.evaluate(() => {
          const p = window.__meadow.pace();
          return ` [${window.__meadow.tier()}, ratio ${p.pixelRatio}, pace ${p.intervalMs.toFixed(1)} ms]`;
        })
      : "";
    console.log(
      `${name.padEnd(10)} ${w}x${h}@${dpr} ${args.glass === "off" ? "no glass " : ""}` +
        `fps ${((r.xs.length / r.span) * 1000).toFixed(1)}, interval median ${at(0.5).toFixed(1)} ms, ` +
        `p95 ${at(0.95).toFixed(1)} ms, max ${at(1).toFixed(1)} ms, late ${late}/${r.xs.length}; ` +
        `scene draws/s ${((r.draws / r.span) * 1000).toFixed(1)}${info}`,
    );
    await context.close();
  }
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
    // --clip x,y,w,h: a part of the screen only (CSS pixels), for close looks at details
    const clip = args.clip ? args.clip.split(",").map(Number) : null;
    await page.screenshot({
      path: out,
      ...(clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } } : {}),
    });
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
  } else if (command === "pageperf") {
    await pagePerf();
  } else if (command === "posters") {
    // three shapes per light (POSTER_SHAPES in app/scene/poster.ts): standard, wide and tall;
    // the clock is the scene's STILL_TIME unless --freeze is given
    const outDir = args.out ?? "public/scene";
    mkdirSync(outDir, { recursive: true });
    const shapes = [
      ["", [1600, 900]],
      ["-wide", [2160, 900]],
      ["-tall", [720, 1415]],
    ];
    for (const tod of (args.tod ?? "dawn,day,golden,night").split(",")) {
      for (const [suffix, shape] of shapes) {
        const params = { tod, still: "1", quality: "high" };
        if (args.freeze) params.freeze = args.freeze;
        const page = await open(params, shape);
        await page.addStyleTag({ content: SCENE_ONLY_CSS });
        await page.waitForTimeout(800);
        const file = join(outDir, `poster-${tod}${suffix}.jpg`);
        await page.screenshot({ path: file, type: "jpeg", quality: Number(args.quality ?? 72) });
        console.log(`${file}  ${(statSync(file).size / 1024).toFixed(0)} KB`);
        await page.close();
      }
    }
  } else if (command === "match") {
    // How far the poster is from the live still it crossfades into, per window size: mean colour
    // difference (0..255) of 64-pixel-wide thumbnails (framing and colour, not single blades), and
    // the vertical shift (in % of the height) that lines the two up best.
    const sizes = (args.sizes ?? "1440x900,1920x1080,1366x650,820x1180,390x844").split(",");
    for (const tod of (args.tod ?? "day").split(",")) {
      for (const sz of sizes) {
        const page = await open({ tod, still: "1", quality: args.quality ?? "high" }, size(sz));
        await page.waitForTimeout(600);
        const only = await page.addStyleTag({ content: SCENE_ONLY_CSS });
        const scene = await page.screenshot({ type: "png" });
        await only.evaluate((el) => el.remove());
        await page.addStyleTag({
          content: `${SCENE_ONLY_CSS} canvas { visibility: hidden !important; }
            [data-scene-photo], [data-scene-photo] * { visibility: visible !important; }`,
        });
        await page.waitForTimeout(300);
        const poster = await page.screenshot({ type: "png" });
        const r = await page.evaluate(
          async ([a, b]) => {
            const load = async (b64) =>
              createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
            const [ia, ib] = await Promise.all([load(a), load(b)]);
            const W = 64;
            const H = Math.round((W * ia.height) / ia.width);
            const px = (img) => {
              const c = new OffscreenCanvas(W, H);
              const g = c.getContext("2d");
              g.imageSmoothingQuality = "high";
              g.drawImage(img, 0, 0, W, H);
              return g.getImageData(0, 0, W, H).data;
            };
            const A = px(ia);
            const B = px(ib);
            const diffAt = (dy) => {
              let sum = 0;
              let n = 0;
              for (let y = Math.max(0, -dy); y < Math.min(H, H - dy); y++)
                for (let x = 0; x < W; x++)
                  for (let c = 0; c < 3; c++) {
                    const i = (y * W + x) * 4 + c;
                    const j = ((y + dy) * W + x) * 4 + c;
                    sum += Math.abs((A[i] ?? 0) - (B[j] ?? 0));
                    n++;
                  }
              return sum / n;
            };
            let best = 0;
            for (let dy = -6; dy <= 6; dy++) if (diffAt(dy) < diffAt(best)) best = dy;
            return { diff: diffAt(0), shift: (best / H) * 100 };
          },
          [scene.toString("base64"), poster.toString("base64")],
        );
        console.log(
          `${tod.padEnd(6)} ${sz.padEnd(9)} poster vs live still: mean diff ${r.diff.toFixed(1)}/255, best shift ${r.shift.toFixed(1)} %`,
        );
        await page.close();
      }
    }
  } else {
    console.error(`unknown command ${command}`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
