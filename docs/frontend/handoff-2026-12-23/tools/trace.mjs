// node trace.mjs <path> <button> <wait> <ms> [css to add]: main-thread work by kind, and why styles are worked out again
import { fileURLToPath, pathToFileURL } from "node:url";
const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const [path, button, wait = "9000", ms = "4000", css = "", size = "1200x720"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium") });
const page = await browser.newPage({ viewport: { width, height } });
await page.addInitScript(() => localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light: "day", platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 })));
await page.goto(`${process.env.BASE ?? "http://127.0.0.1:5180"}${path}`, { waitUntil: "load" });
await page.waitForTimeout(1500);
if (css) await page.addStyleTag({ content: css });
await page.locator(`text=${button}`).first().click();
await page.waitForTimeout(Number(wait));
await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.invalidationTracking"] });
await page.waitForTimeout(Number(ms));
const trace = JSON.parse((await browser.stopTracing()).toString());
await browser.close();
const by = new Map(), why = new Map(); let elements = 0;
for (const e of trace.traceEvents) {
  if (e.ph === "X" && e.dur) { const k = e.name; const o = by.get(k) ?? { ms: 0, n: 0 }; o.ms += e.dur / 1000; o.n++; by.set(k, o); if (k === "UpdateLayoutTree") elements += e.args?.elementCount ?? 0; }
  if (/InvalidationTracking/.test(e.name)) { const d = e.args?.data ?? {}; const k = `${e.name.replace("InvalidationTracking", "")} | ${d.reason ?? ""} | ${d.nodeName ?? ""} ${d.extraData ?? ""}`.slice(0, 150); why.set(k, (why.get(k) ?? 0) + 1); }
}
[...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, 18).forEach(([k, v]) => console.log(`${v.ms.toFixed(0).padStart(6)} ms ${String(v.n).padStart(5)}x ${k}`));
const lay = trace.traceEvents.filter((e) => e.name === "Layout" && e.ph === "X").sort((a, b) => b.dur - a.dur);
const sum = new Map();
for (const e of lay) { const b = e.args.beginData ?? {}; const top = (b.stackTrace ?? [])[0]; const k = `${top ? `${top.functionName} ${top.url.split("/").pop().split("?")[0]}:${top.lineNumber}` : "frame"}`; const o = sum.get(k) ?? { ms: 0, n: 0, dirty: 0, total: 0 }; o.ms += e.dur / 1000; o.n++; o.dirty += b.dirtyObjects ?? 0; o.total = b.totalObjects ?? 0; sum.set(k, o); }
[...sum].sort((a, b) => b[1].ms - a[1].ms).slice(0, 8).forEach(([k, v]) => console.log(`layout ${v.ms.toFixed(0)} ms ${v.n}x dirty/each ${(v.dirty / v.n).toFixed(0)} of ${v.total} by ${k}`));
const roots = new Map(); for (const e of lay) for (const r of e.args.endData?.layoutRoots ?? []) roots.set(`${r.nodeName ?? r.nodeId}`, (roots.get(`${r.nodeName ?? r.nodeId}`) ?? 0) + 1);
console.log("roots", JSON.stringify([...roots].slice(0, 6)));
console.log("elements restyled", elements);
[...why].sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(([k, v]) => console.log(String(v).padStart(6), k));

