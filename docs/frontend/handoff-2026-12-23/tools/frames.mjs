// node frames.mjs <path> [ms] [WxH] ["setup steps as in film.mjs"] ["action js run in the page"]
// Frame rate of a page in Edge while something happens. A window on the desktop, so the real display rate applies.
import { fileURLToPath, pathToFileURL } from "node:url";
const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const [path, ms = "4000", size = "1528x732", setup = "", action = ""] = process.argv.slice(2);
const [w, h] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium"), headless: process.env.HEADED !== "1" });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.SCALE ?? 1.25) });
page.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 600)));
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 300)));
await page.addInitScript(() => {
  if (localStorage.getItem("mobigen-ui")) return;
  localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light: "day", platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 }));
});
await page.goto(`${process.env.BASE ?? "http://127.0.0.1:5180"}${path}`, { waitUntil: "load" });
await page.waitForTimeout(1800);
for (const step of setup.split(";").filter(Boolean)) {
  const at = step.indexOf(":");
  const [what, arg] = [step.slice(0, at), step.slice(at + 1)];
  if (what === "click") await page.locator(arg).first().click({ noWaitAfter: true });
  else if (what === "press") await page.keyboard.press(arg);
  else if (what === "wait") await page.waitForTimeout(Number(arg));
}
const result = await page.evaluate(
  async ([ms, action]) => {
    const long = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] });
    // biome-ignore lint: a measuring script
    if (action) (0, eval)(action);
    const gaps = [];
    let last = performance.now();
    const end = last + Number(ms);
    await new Promise((ok) => {
      const step = (now) => {
        gaps.push(now - last);
        last = now;
        now < end ? requestAnimationFrame(step) : ok();
      };
      requestAnimationFrame(step);
    });
    const list = gaps.slice(2).sort((a, b) => a - b);
    const sum = list.reduce((n, g) => n + g, 0);
    const pick = (q) => Math.round(list[Math.floor((list.length - 1) * q)] * 10) / 10;
    return { fps: Math.round((list.length / sum) * 10000) / 10, median: pick(0.5), p95: pick(0.95), p99: pick(0.99), worst: pick(1), over34: list.filter((g) => g > 34).length, frames: list.length, longTasks: long };
  },
  [ms, action],
);
console.log(path, JSON.stringify(result));
await browser.close();
