// Screenshots of the sign-in, projects and not-found screens with a chosen browser state.
// Same idea as shoot.mjs, plus the demo state in localStorage before the page loads:
//
//   node scripts/shoot-screens.mjs --base http://127.0.0.1:5184 --paths /app,/sign-in \
//     --sizes 1440x900,390x844 --tod day,night --out shots/screens \
//     [--user Asha] [--draft "Let guests order dinner"] [--projects demo|empty] [--wait 1500] \
//     [--full] [--still] [--freeze 4] [--click "text=New app"] [--suffix open]
//
// --user signs in as that name (omit it to stay signed out). --projects demo seeds the four
// example projects (one per scenario, each at another stage) and two of the person's own;
// --projects empty stores none (the store then seeds its own examples on the first visit).
// Writes <out>/<path>__<size>__<tod>[__suffix].png.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--"))
      acc.push([a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? "1" : all[i + 1]]);
    return acc;
  }, []),
);
const base = args.base ?? "http://127.0.0.1:5184";
const paths = (args.paths ?? "/app").split(",");
const sizes = (args.sizes ?? "1440x900").split(",").map((s) => s.split("x").map(Number));
const tods = (args.tod ?? "day").split(",");
const out = args.out ?? "shots/screens";
const wait = Number(args.wait ?? 1500);
mkdirSync(out, { recursive: true });

const minutesAgo = (m) => new Date(Date.now() - m * 60_000).toISOString();
const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const scenario = (id) => readJson(`../app/demo/scenarios/${id}.json`);
const demoProject = (id, scenarioId, stage, idea, title, m, extra = {}) => ({
  id,
  scenarioId,
  idea,
  title,
  stage,
  answers: {},
  researchDone: stage === "plan" || stage === "handoff",
  createdAt: minutesAgo(m + 40),
  updatedAt: minutesAgo(m),
  ...extra,
});
// The app's own examples (app/demo/examples.json: one per scenario, each at another stage) and
// two of the person's projects. Answers and approvals of later stages are filled in when a
// project is opened (routes/project.tsx repairs a project that does not fit its stage).
const DEMO_PROJECTS = [
  ...readJson("../app/demo/examples.json").map((e) => {
    const s = scenario(e.scenario);
    return demoProject(`example-${s.id}`, s.id, e.stage, s.idea, s.title, e.updatedMinutesAgo, {
      example: true,
    });
  }),
  demoProject(
    "p-cafe",
    "table-ordering",
    "interview",
    "A loyalty card for my café, with a free coffee after nine",
    "A loyalty card for my café",
    0.2,
    { answers: { who: { picks: ["guests"] }, entry: { picks: ["qr"] } } },
  ),
  demoProject(
    "p-forklift",
    "site-safety",
    "brief",
    "Warehouse staff log forklift checks before every shift",
    "Forklift checks",
    75,
  ),
];

const projectsState = () => {
  if (!args.projects) return null;
  const list = args.projects === "demo" ? DEMO_PROJECTS : [];
  return JSON.stringify({ state: { projects: Object.fromEntries(list.map((p) => [p.id, p])) }, version: 0 });
};

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-webgl"],
});
try {
  for (const path of paths) {
    for (const [w, h] of sizes) {
      for (const tod of tods) {
        const context = await browser.newContext({
          viewport: { width: w, height: h },
          deviceScaleFactor: Number(args.dpr ?? 1),
        });
        const ui = JSON.stringify({
          state: {
            signedIn: Boolean(args.user),
            userName: args.user && args.user !== "1" ? args.user : "",
            timeMode: "auto",
            draftIdea: args.draft && args.draft !== "1" ? args.draft : "",
          },
          version: 0,
        });
        const projects = projectsState();
        await context.addInitScript(
          ([u, p]) => {
            // The saved UI state is loaded after hydration (state/ui.ts, skipHydration). Until the
            // store has read it, drop its writes, so early set() calls cannot overwrite the seed.
            let uiRead = false;
            const get = Storage.prototype.getItem;
            const put = Storage.prototype.setItem;
            Storage.prototype.getItem = function (key) {
              if (key === "mobigen-ui") uiRead = true;
              return get.call(this, key);
            };
            Storage.prototype.setItem = function (key, value) {
              if (key === "mobigen-ui" && !uiRead) return;
              return put.call(this, key, value);
            };
            if (sessionStorage.getItem("shoot-seeded")) return;
            sessionStorage.setItem("shoot-seeded", "1");
            put.call(localStorage, "mobigen-ui", u);
            if (p) put.call(localStorage, "mobigen-projects", p);
            else localStorage.removeItem("mobigen-projects");
          },
          [ui, projects],
        );
        const page = await context.newPage();
        page.on("pageerror", (e) => console.error(`  page error on ${path}: ${e.message}`));
        page.on(
          "console",
          (m) => m.type() === "error" && console.error(`  console error on ${path}: ${m.text()}`),
        );
        const q = new URLSearchParams({ tod });
        if (args.freeze) q.set("freeze", args.freeze);
        if (args.still) q.set("still", "1");
        const sep = path.includes("?") ? "&" : "?";
        await page.goto(`${base}${path}${sep}${q}`, { waitUntil: "networkidle" });
        if (args.click) {
          for (const sel of args.click.split("|")) {
            await page.locator(sel).first().click();
            await page.waitForTimeout(400);
          }
        }
        if (args.type) await page.keyboard.type(args.type, { delay: 6 });
        await page.waitForTimeout(wait);
        const name = `${path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}__${w}x${h}__${tod}${args.suffix ? `__${args.suffix}` : ""}.png`;
        await page.screenshot({ path: join(out, name), fullPage: Boolean(args.full) });
        console.log(`${join(out, name)}  -> ${new URL(page.url()).pathname}`);
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
