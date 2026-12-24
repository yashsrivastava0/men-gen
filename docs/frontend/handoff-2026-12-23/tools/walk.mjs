// node walk.mjs <out folder> [WxH] [light] — goes from the idea to the finished build, taking a picture at each stop
import { mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
const app = process.env.APP ?? fileURLToPath(new URL("../../../../apps/web/app", import.meta.url));
const { chromium } = await import(pathToFileURL(`${app}/node_modules/@playwright/test/index.mjs`).href);
const [out, size = "1528x732", light = "day"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [w, h] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium") });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.setDefaultTimeout(9000);
page.on("console", (m) => ["error"].includes(m.type()) && console.log("console:", m.text().slice(0, 500)));
page.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 600)));
await page.addInitScript((light) => {
  if (localStorage.getItem("mobigen-ui")) return;
  localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light, platform: "ios", draftIdea: "", signedIn: true, userName: "Asha Rao" }, version: 0 }));
}, light);
const t0 = Date.now();
let n = 0;
const shot = async (name) => {
  await page.screenshot({ path: `${out}/${String(++n).padStart(2, "0")}-${name}.png` });
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s  ${name}  ${new URL(page.url()).pathname.split("/").at(-1)}`);
};
const button = (name) => page.getByRole("button", { name, exact: false }).first();
try {
  await page.goto("http://127.0.0.1:5180/", { waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.locator("textarea").first().click();
  await page.keyboard.type("Let guests order dinner and pay from their table");
  await page.waitForTimeout(900);
  await button("Build my app").click();
  await button("Small").waitFor();
  await page.waitForTimeout(1100);
  await shot("size");
  await button("Small").click();
  await page.waitForTimeout(1200);
  await shot("reading");
  const question = page.getByRole("region", { name: "Question" });
  await question.waitFor();
  await page.waitForTimeout(700);
  await shot("question-1");
  for (let i = 0; i < 12; i++) {
    const option = question.locator("fieldset button[aria-pressed]").first();
    await option.click();
    const next = question.getByRole("button", { name: /^(Next|Send answers)$/ });
    const last = (await next.innerText()) === "Send answers";
    await next.click();
    await page.waitForTimeout(500);
    if (i === 1) await shot("question-3");
    if (last) {
      await Promise.race([question.waitFor({ state: "detached" }), page.waitForTimeout(1200)]);
      await shot(`sent-${i + 1}`);
      const more = await Promise.race([
        question.waitFor().then(() => true),
        page.waitForURL(/\/brief$/).then(() => false),
      ]).catch(() => false);
      if (!more) break;
    }
  }
  await page.waitForURL(/\/brief$/);
  await page.waitForTimeout(900);
  await shot("brief-writing");
  await button("Approve the Brief").waitFor({ timeout: 12000 });
  await page.waitForTimeout(500);
  await shot("brief");
  await button("Approve the Brief").click();
  await page.waitForTimeout(600);
  await shot("brief-approved");
  await page.waitForURL(/\/research$/);
  await page.waitForTimeout(5000);
  await shot("research-running");
  await button("Skip").click();
  await button("Write my plan").waitFor();
  await page.waitForTimeout(400);
  await shot("research");
  await button("Write my plan").click();
  await page.waitForURL(/\/plan$/);
  await page.waitForTimeout(6000);
  await shot("plan-running");
  await button("Skip").click();
  await button("Approve the plan").waitFor();
  await page.waitForTimeout(400);
  await shot("plan");
  await button("Approve the plan").click();
  await page.waitForURL(/\/build$/);
  await page.waitForTimeout(2500);
  await shot("build-1");
} catch (e) {
  console.log("stopped:", String(e).slice(0, 500));
  await shot("stopped");
}
await browser.close();
