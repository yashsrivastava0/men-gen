// node pulse.mjs <path> <button text> <seconds> [WxH]: frames per second and long tasks while a page works
import { fileURLToPath, pathToFileURL } from "node:url";
const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const [path, button, secs = "30", size = "1200x720"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium") });
const page = await browser.newPage({ viewport: { width, height } });
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("console:", m.text().slice(0, 300)));
page.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 500)));
await page.addInitScript(() => {
  localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light: "day", platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 }));
  const p = (window.__p = { frames: 0, long: [], last: 0, gap: 0 });
  const tick = (t) => { p.frames++; if (p.last) p.gap = Math.max(p.gap, t - p.last); p.last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  new PerformanceObserver((l) => l.getEntries().forEach((e) => p.long.push(Math.round(e.duration)))).observe({ type: "longtask" });
});
if (process.env.NOGL) await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return String(k).startsWith("webgl") ? null : get.call(this, k, ...a); }; });
await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { const t = performance.now(); const c = get.call(this, k, ...a); if (String(k).startsWith("webgl")) console.warn(`gl made in ${(performance.now() - t).toFixed(0)} ms: ${c ? c.getParameter(c.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? 7937) : "none"}`); return c; }; });
await page.goto(`http://127.0.0.1:5180${path}`, { waitUntil: "load" });
if (process.env.BASE) {
  await page.waitForTimeout(1500);
  const kept = await page.evaluate(() => ({ url: location.pathname, all: { ...localStorage } }));
  await page.addInitScript((all) => { for (const [k, v] of Object.entries(all)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, kept.all);
  await page.goto(`${process.env.BASE}${kept.url}`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
}
await page.waitForTimeout(1500);
await page.locator(`text=${button}`).first().click();
const begin = Date.now();
let was = { frames: 0, at: Date.now() };
while (Date.now() - begin < Number(secs) * 1000) {
  await page.waitForTimeout(1000);
  const now = await page.evaluate(() => {
    const p = window.__p; const out = { frames: p.frames, gap: Math.round(p.gap), long: p.long.splice(0) }; p.gap = 0;
    return { ...out, file: document.querySelector("nav[aria-label=Files] [data-writing]")?.textContent?.slice(0, 22), dom: document.querySelectorAll("*").length };
  });
  const at = Date.now();
  console.log(`${((at - begin) / 1000).toFixed(1)}s fps ${Math.round(((now.frames - was.frames) * 1000) / (at - was.at))} gap ${now.gap} long [${now.long.join(",")}] dom ${now.dom} ${now.file ?? ""}`);
  was = { frames: now.frames, at };
}
await browser.close();


