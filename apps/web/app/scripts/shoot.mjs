// Screenshots for visual checks (uses the installed Google Chrome, GPU on, so WebGL is real).
//
//   node scripts/shoot.mjs --base http://127.0.0.1:5180 --paths /,/sign-in \
//     --sizes 1440x900,390x844 --tod day,night --out shots/home [--freeze 4] [--wait 2500] \
//     [--full] [--still] [--quality high] [--type "Let guests order"] [--click "text=Build my app"]
//
// Writes <out>/<path>__<size>__<tod>.png and prints the WebGL renderer it got.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--"))
      acc.push([a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? "1" : all[i + 1]]);
    return acc;
  }, []),
);
const base = args.base ?? "http://127.0.0.1:5180";
const paths = (args.paths ?? "/").split(",");
const sizes = (args.sizes ?? "1440x900").split(",").map((s) => s.split("x").map(Number));
const tods = (args.tod ?? "day").split(",");
const out = args.out ?? "shots";
const wait = Number(args.wait ?? 2500);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl"],
});
try {
  for (const path of paths) {
    for (const [w, h] of sizes) {
      for (const tod of tods) {
        const page = await browser.newPage({
          viewport: { width: w, height: h },
          deviceScaleFactor: Number(args.dpr ?? 1),
        });
        page.on("pageerror", (e) => console.error(`  page error on ${path}: ${e.message}`));
        page.on(
          "console",
          (m) => m.type() === "error" && console.error(`  console error on ${path}: ${m.text()}`),
        );
        const q = new URLSearchParams({ tod });
        if (args.freeze) q.set("freeze", args.freeze);
        if (args.still) q.set("still", "1");
        if (args.quality) q.set("quality", args.quality);
        const sep = path.includes("?") ? "&" : "?";
        await page.goto(`${base}${path}${sep}${q}`, { waitUntil: "networkidle" });
        if (args.type) {
          await page.locator("textarea").first().click();
          await page.keyboard.type(args.type, { delay: 8 });
        }
        if (args.click) await page.locator(args.click).first().click();
        await page.waitForTimeout(wait);
        const gl = await page.evaluate(() => {
          const c = document.createElement("canvas").getContext("webgl2");
          if (!c) return "no webgl2";
          const ext = c.getExtension("WEBGL_debug_renderer_info");
          return ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "webgl2";
        });
        const name = `${path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}__${w}x${h}__${tod}.png`;
        await page.screenshot({ path: join(out, name), fullPage: Boolean(args.full) });
        console.log(`${join(out, name)}  (${gl})`);
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
