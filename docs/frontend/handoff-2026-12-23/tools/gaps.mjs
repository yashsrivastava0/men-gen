// node gaps.mjs <path> <button> <seconds> [WxH]: the longest pauses between frames, with what ran in them
import { fileURLToPath, pathToFileURL } from "node:url";
const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const [path, button, secs = "5", size = "1528x732"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium") });
const kept = process.env.PROFILE ? await chromium.launchPersistentContext(process.env.PROFILE, { channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium"), viewport: { width, height } }) : null; const page = kept ? await kept.newPage() : await browser.newPage({ viewport: { width, height } });
await page.addInitScript(() => {
  localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light: "day", platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 }));
  const log = (window.__log = []); const say = (what) => log.push([Math.round(performance.now()), what]);
  const start = document.startViewTransition?.bind(document);
  if (start) document.startViewTransition = (a) => { say("page transition asked"); const t = start(a); t.updateCallbackDone?.then(() => say("page transition: page changed")); t.ready?.then(() => say("page transition ready"), (e) => say(`page transition skipped: ${e}`)); t.finished?.then(() => say("page transition over")); return t; };
  let last = 0; const tick = (t) => { if (last && t - last > 120) log.push([Math.round(last), `no frame for ${Math.round(t - last)} ms`]); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  new PerformanceObserver((l) => l.getEntries().forEach((e) => log.push([Math.round(e.startTime), `long task ${Math.round(e.duration)} ms`]))).observe({ type: "longtask" });
  const push = history.pushState.bind(history), rep = history.replaceState.bind(history);
  history.pushState = (...a) => { say(`address ${a[2]}`); push(...a); }; history.replaceState = (...a) => { say(`address ${a[2]}`); rep(...a); };
  new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches?.("canvas,section[aria-label=Code]") || n.querySelector?.("section[aria-label=Code],.cm-editor"))) say(`added ${n.tagName}.${String(n.className).slice(0, 40)}`); }).observe(document, { childList: true, subtree: true });
});
if (kept) for (const o of ["http://127.0.0.1:5180", process.env.BASE]) { await page.goto(`${o}/sign-in`); await page.evaluate(() => localStorage.removeItem("mobigen-studio")); }
await page.goto(`http://127.0.0.1:5180${path}`, { waitUntil: "load" }); await page.waitForTimeout(2500);
if (process.env.BASE) {
  const store = await page.evaluate(() => ({ url: location.pathname, all: { ...localStorage } }));
  await page.addInitScript((all) => { for (const [k, v] of Object.entries(all)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, store.all);
  await page.goto(`${process.env.BASE}${store.url}`, { waitUntil: "load" }); await page.waitForTimeout(2500);
}
for (const [i, name] of (process.env.VIA ?? "").split(",").filter(Boolean).entries()) { await page.waitForTimeout(i ? 1800 : 4000); await page.locator("header a", { hasText: name }).first().click(); }
const go = page.locator(`text=${button}`).first(); await go.waitFor(); if (process.env.CSS) await page.addStyleTag({ content: process.env.CSS }); await page.waitForTimeout(Number(process.env.SETTLE ?? 7000));
const cdp = await page.context().newCDPSession(page);
if (process.env.TRACE && !kept) await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "viz", "gpu", "cc"] });
await page.evaluate(() => { window.__log.length = 0; window.__at = performance.now(); });
await go.click(); await page.waitForTimeout(Number(secs) * 1000);
const { log, at } = await page.evaluate(() => ({ log: window.__log, at: window.__at }));
for (const [t, what] of log.sort((a, b) => a[0] - b[0])) console.log(`${String(Math.round(t - at)).padStart(6)} ms  ${what}`);
if (process.env.TRACE && !kept) {
  const trace = JSON.parse((await browser.stopTracing()).toString()).traceEvents; const by = new Map();
  for (const e of trace) if (e.ph === "X" && e.dur > 60000 && !/RunTask|ThreadControllerImpl|ThreadPool/.test(e.name)) { const k = `${e.name}`; const o = by.get(k) ?? { ms: 0, n: 0 }; o.ms += e.dur / 1000; o.n++; by.set(k, o); }
  [...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, 22).forEach(([k, v]) => console.log(`${v.ms.toFixed(0).padStart(6)} ms ${v.n}x ${k}`));
}
await kept?.close(); await browser.close();





