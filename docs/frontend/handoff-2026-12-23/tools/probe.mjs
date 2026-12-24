// node probe.mjs <path> "<js expression run in the page>" [width] [height]
import { fileURLToPath, pathToFileURL } from "node:url";
const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const [path, js, w = "1528", h = "732"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium") });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("console:", m.text().slice(0, 400)));
page.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 600)));
await page.addInitScript(() => {
  if (localStorage.getItem("mobigen-ui")) return;
  localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light: "day", platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 }));
});
await page.goto(`${process.env.BASE ?? "http://127.0.0.1:5180"}${path}`, { waitUntil: "load" });
await page.waitForTimeout(1800);
console.log(JSON.stringify(await page.evaluate(js), null, 1));
await browser.close();
