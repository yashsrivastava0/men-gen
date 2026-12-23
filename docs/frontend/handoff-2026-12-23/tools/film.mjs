// node film.mjs <out.png> <path> "<setup steps>" "<action steps>" [ms to film] [frames] [WxH] [light]
// steps as in scripts/look.mjs: click:<sel>;type:<text>;press:<key>;wait:<ms>;for:<sel>
import { fileURLToPath, pathToFileURL } from "node:url";
const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const [out, path, setup, action, ms = "1500", frames = "12", size = "1528x732", light = "day"] = process.argv.slice(2);
const [w, h] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium") });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on("console", (m) => ["error"].includes(m.type()) && console.log("console:", m.text().slice(0, 400)));
page.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 600)));
await page.addInitScript((light) => {
  if (localStorage.getItem("mobigen-ui")) return;
  localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light, platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 }));
}, light);
const run = async (steps) => {
  for (const step of steps.split(";").filter(Boolean)) {
    const at = step.indexOf(":");
    const [what, arg] = [step.slice(0, at), step.slice(at + 1)];
    if (what === "click") await page.locator(arg).first().click({ noWaitAfter: true });
    else if (what === "type") await page.keyboard.type(arg);
    else if (what === "press") await page.keyboard.press(arg, { noWaitAfter: true });
    else if (what === "wait") await page.waitForTimeout(Number(arg));
    else if (what === "for") await page.locator(arg).first().waitFor();
    else if (what === "eval") await page.evaluate(arg);
  }
};
await page.goto(`${process.env.BASE ?? "http://127.0.0.1:5180"}${path}`, { waitUntil: "load" });
await page.waitForTimeout(1500);
await run(setup);
const cdp = await page.context().newCDPSession(page);
const shots = [];
cdp.on("Page.screencastFrame", (f) => {
  shots.push({ t: f.metadata.timestamp * 1000, data: f.data });
  void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId });
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 72, maxWidth: Math.round(w * (Number(process.env.SHARP) || 0.5)), maxHeight: Math.round(h * (Number(process.env.SHARP) || 0.5)), everyNthFrame: 1 });
await page.waitForTimeout(150);
const start = Date.now();
await run(action);
await page.waitForTimeout(Number(ms));
await cdp.send("Page.stopScreencast");
const seen = shots.filter((s) => s.t >= start - 20);
const gaps = seen.slice(1).map((s, i) => s.t - seen[i].t);
console.log(`${seen.length} frames in ${Math.round((seen.at(-1)?.t ?? start) - start)} ms, longest gap ${Math.round(Math.max(...gaps))} ms, url ${page.url()}`);
const n = Number(frames);
const picks = Array.from({ length: n }, (_, i) => {
  const at = start + (Number(ms) * i) / (n - 1);
  return seen.reduce((best, s) => (Math.abs(s.t - at) < Math.abs(best.t - at) ? s : best), seen[0]);
});
const sheet = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const cols = Number(process.env.COLS) || (w > h ? 3 : 6);
await sheet.setContent(
  `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;padding:6px;font:12px sans-serif;color:#fff">${picks
    .map((p) => `<div><img src="data:image/jpeg;base64,${p.data}" style="${process.env.CROP ?? "width:100%"};display:block">${Math.round(p.t - start)} ms</div>`)
    .join("")}</body>`,
);
await sheet.waitForTimeout(200);
await sheet.screenshot({ path: out, fullPage: true });
await browser.close();

