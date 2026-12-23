// Takes pictures of pages while you build them, in Edge (or the browser playwright.config.ts names).
//
//   node scripts/look.mjs --out <folder> [--base http://127.0.0.1:5180] [--sizes 1528x732,390x844]
//        [--light day|night|both] [--signed-in] [--reduced] [--wait 600] [--scale 1.25] <page>...
//
// A page is "path" or "name=path" or "name=path@selector": the picture waits for the selector (default
// [data-ready] if the page has one). `--do "click:text=Next;wait:500;type:hello;press:Enter"` acts first.
// Prints console errors and failed requests, so a broken page is not mistaken for a plain one.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const flag = (name) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? null : args.splice(at, 1) && true;
};
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args.splice(at, 2)[1];
};

const out = option("out", "look-out");
const base = option("base", "http://127.0.0.1:5180");
const sizes = option("sizes", "1528x732").split(",");
const light = option("light", "day");
const wait = Number(option("wait", "600"));
const scale = Number(option("scale", "1"));
const steps = option("do", "");
const full = flag("full");
const signedIn = flag("signed-in");
const reduced = flag("reduced");
const pages = args.map((a) => {
  const named = /^([\w-]+)=(.*)$/.exec(a);
  const [path, selector] = (named ? named[2] : a).split("@");
  return { name: named?.[1] ?? (path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home"), path, selector };
});
if (pages.length === 0) {
  console.error("Which pages? See the top of scripts/look.mjs");
  process.exit(2);
}
mkdirSync(out, { recursive: true });

async function act(page, script) {
  for (const step of script.split(";").map((s) => s.trim())) {
    const [, verb, rest] = /^(\w+):?(.*)$/s.exec(step) ?? [];
    if (verb === "click") await page.locator(rest).first().click();
    else if (verb === "hover") await page.locator(rest).first().hover();
    else if (verb === "wait") await page.waitForTimeout(Number(rest));
    else if (verb === "type") await page.keyboard.type(rest);
    else if (verb === "press") await page.keyboard.press(rest);
    else if (verb === "for") await page.locator(rest).first().waitFor();
    else if (step) throw new Error(`--do: unknown step "${step}"`);
  }
}

const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium"),
});
let problems = 0;
for (const size of sizes) {
  const [width, height] = size.split("x").map(Number);
  for (const phase of light === "both" ? ["day", "night"] : [light]) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: width < 600,
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await context.addInitScript(
      ([phase, signedIn]) => {
        if (localStorage.getItem("mobigen-ui")) return;
        const state = { light: phase, signedIn, userName: signedIn ? "Asha Rao" : "" };
        localStorage.setItem("mobigen-ui", JSON.stringify({ state, version: 0 }));
      },
      [phase, signedIn === true],
    );
    for (const { name, path, selector } of pages) {
      const page = await context.newPage();
      const complain = (text) => {
        problems += 1;
        console.log(`  ! ${name}: ${String(text).slice(0, 300)}`);
      };
      page.on("console", (m) => m.type() === "error" && complain(m.text()));
      page.on("pageerror", complain);
      try {
        await page.goto(base + path, { waitUntil: "load", timeout: 30_000 });
        if (selector) await page.locator(selector).first().waitFor({ timeout: 15_000 });
        else await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
        if (steps) await act(page, steps);
        await page.waitForTimeout(wait);
        const file = join(out, `${name}-${size}${phase === "night" ? "-night" : ""}.png`);
        await page.screenshot({ path: file, fullPage: full === true });
        console.log(file);
      } catch (error) {
        complain(`${size}: ${String(error).split("\n")[0]}`);
      }
      await page.close();
    }
    await context.close();
  }
}
await browser.close();
process.exit(problems > 0 ? 1 : 0);
