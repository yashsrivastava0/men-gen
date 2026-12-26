// Walks a project of one's own from the idea to the approved plan with the real agents, as a person would,
// and takes a picture of every step. The agents must run in practice mode (LLM_MODE=mock) and the site must
// be the dev server, which passes requests on to them (scripts/agents-proxy.ts).
//
//   node scripts/live-walk.mjs --out <folder> [--base http://127.0.0.1:5180] [--sizes 1528x732,390x844]
//        [--light day|night] [--app small|medium|large] [--idea "..."] [--pace 700]
//
// On the way it opens the page again, and approves an old version of the Brief, which has to be refused.
// Ends with 1 when a step does not come, the plan cannot be finished, or the page complains.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args.splice(at, 2)[1];
};
const out = option("out", "live-walk-out");
const base = option("base", "http://127.0.0.1:5180");
const sizes = option("sizes", "1528x732").split(",");
const light = option("light", "day");
const app = option("app", "small");
// in practice mode not every idea gets to a plan: this one does (docs/api/website-connection.md, "Run it")
const idea = option(
  "idea",
  "An app for my yoga studio in Bengaluru, India: members book classes, pay for a monthly pass and get reminders",
);
const pace = Number(option("pace", "700"));
mkdirSync(out, { recursive: true });

const status = await fetch(`${base}/agents/status`)
  .then((r) => r.json())
  .catch(() => null);
if (!status?.compass || !status.spec) {
  console.error(
    `Compass and Spec have to run, and the site has to be the dev server. ${JSON.stringify(status)}`,
  );
  process.exit(2);
}

let problems = 0;
const complain = (text) => {
  problems += 1;
  console.log(`  ! ${String(text).slice(0, 400)}`);
};

async function walk(browser, size) {
  const [width, height] = size.split("x").map(Number);
  const phone = width < 600;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: "no-preference",
  });
  await context.addInitScript((phase) => {
    if (localStorage.getItem("mobigen-ui")) return;
    const state = { light: phase, signedIn: true, userName: "Asha Rao" };
    localStorage.setItem("mobigen-ui", JSON.stringify({ state, version: 0 }));
  }, light);
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const watch = (p) => {
    // the refusal below is an answer, and a browser writes every such answer into its console
    p.on(
      "console",
      (m) => m.type() === "error" && !m.text().includes("409 (Conflict)") && complain(m.text()),
    );
    p.on("pageerror", (e) => complain(e));
  };
  watch(page);

  let count = 0;
  const shot = async (name) => {
    await page.waitForTimeout(pace);
    count += 1;
    const file = join(out, `${size}-${String(count).padStart(2, "0")}-${name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  };
  const button = (name, within = page) => within.getByRole("button", { name });
  const question = page.getByRole("region", { name: "Question", exact: true });
  /** On a phone the conversation is behind a button. */
  const talk = async (words) => {
    const box = page.getByRole("textbox", { name: "Ask me anything, or add something" });
    if (!(await box.isVisible()))
      await button(/conversation/i)
        .first()
        .click();
    await box.fill(words);
    await box.press("Enter");
    if (phone) await page.waitForTimeout(pace);
  };

  // ---- the idea, the size, the questions
  // a dev server that has just started builds the page at the first visit
  await page.goto(`${base}/app`, { timeout: 120_000 });
  const field = page.getByRole("textbox", { name: "Describe your new app" });
  await field.or(button("New app")).first().waitFor();
  if (!(await field.isVisible())) await button("New app").first().click();
  await field.fill(idea);
  await button("Build my app").click();
  await page.waitForURL(/\/questions/);
  // a size is asked only where the page still offers one; a project of one's own goes straight to the questions
  const sizeChoice = button(new RegExp(`^${app}`, "i"));
  await sizeChoice.or(question.locator("fieldset").first()).first().waitFor();
  if (await sizeChoice.isVisible()) {
    await shot("size");
    await sizeChoice.click();
  }
  await question.locator("fieldset").first().waitFor();
  await shot("questions");

  if (!phone) {
    await talk("Please also support Portuguese");
    await page.waitForTimeout(1500);
    await shot("said");
  }

  // picks, leaves to us, writes in turn, and leaves some blank; until the Brief comes
  const go = button(/^(Next|Skip|Send answers|Skip and send)/, question);
  const onBrief = () => /\/brief/.test(page.url());
  for (let n = 0; n < 60 && !onBrief(); n++) {
    const arrived = await Promise.race([
      go.waitFor().then(() => true),
      page.waitForURL(/\/brief/).then(() => false),
    ]);
    if (!arrived) break;
    const options = question.locator("fieldset button[aria-pressed]");
    const box = question.getByRole("textbox").first();
    const asks = (await question.innerText()).replace(/\s+/g, " ");
    // without features of one's own, and one that matters most, there is no first version to plan
    if (/\bFeatures\b/.test(asks) && (await box.isVisible()))
      await box.fill("Book a class, pay for a monthly pass, get a reminder");
    else if (/matters most/.test(asks)) {
      await shot("what-matters-most");
      for (let i = 0; i < Math.min(3, await options.count()); i++) await options.nth(i).click();
    } else if (n % 4 < 2 && (await options.count()) > 0) await options.first().click();
    else if (n % 4 === 2 && (await box.isVisible())) await box.fill("People choose the day and the time");
    if (n === 1) {
      await page.reload();
      await go.waitFor();
      await shot("opened-again");
    }
    if (n === 5) await shot("later-questions");
    await go.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(250);
  }

  // ---- the Brief
  await page.waitForURL(/\/brief/);
  await page.getByRole("article").getByRole("heading", { level: 1 }).waitFor();
  await shot("brief");
  await page.mouse.move(width * 0.4, height * 0.6);
  await page.mouse.wheel(0, height * 0.8);
  await shot("brief-further");

  // the same project in a second window: there the Brief changes, and here an old version is approved
  const project = /\/app\/p\/([^/]+)/.exec(page.url())?.[1];
  const live = await page.evaluate((id) => {
    const saved = JSON.parse(localStorage.getItem("mobigen-studio") ?? "{}");
    return saved.state?.projects?.[id]?.live ?? null;
  }, project);
  if (!live?.compass) throw new Error("This project is not with our agents.");
  const approve = button("Approve the Brief");
  let changed = false;
  await page.route("**/gate", async (route) => {
    // exactly between the press and its arrival somebody else changes the Brief
    if (!changed) {
      changed = true;
      const event = {
        type: "brief_edit",
        event_id: `walk-${Date.now()}`,
        item_id: "idea.summary",
        value: `${idea}, also on Sundays`,
      };
      const done = await page.request.post(`${base}/agents/compass/sessions/${live.compass}/events`, {
        data: event,
        headers: { Origin: base },
      });
      if (!done.ok()) complain(`the other change: ${done.status()}`);
    }
    await route.continue();
  });
  await approve.click();
  // the words differ: an older Brief "changed after you opened it", a complete package "changed while you approved"
  await page
    .getByText(/This Brief changed|Something changed while you approved/)
    .first()
    .waitFor();
  await shot("old-version-refused");
  for (let i = 0; i < 4 && /\/brief/.test(page.url()); i++) {
    await approve.click({ timeout: 10_000 }).catch(() => {});
    await page.waitForURL(/\/(research|plan)/, { timeout: 6000 }).catch(() => {});
  }

  // ---- research where it is connected, then the plan
  if (status.research) {
    await page.waitForURL(/\/research/);
    await shot("research-begins");
    await button("Write my plan").waitFor({ timeout: 10 * 60_000 });
    await shot("research");
    await button("Write my plan").click();
  }
  await page.waitForURL(/\/plan/);
  await shot("plan-begins");
  const ready = button("Approve the plan");
  const choice = button(/first version|Keep|Continue|Go on/i);
  const failed = page.getByText(/^The plan lacks something/);
  await ready
    .or(choice)
    .or(failed)
    .first()
    .waitFor({ timeout: 10 * 60_000 });
  if (await failed.isVisible()) throw new Error("Spec could not finish the plan.");
  if (!(await ready.isVisible())) {
    await shot("plan-choice");
    await choice.first().click();
    await ready.waitFor({ timeout: 10 * 60_000 });
  }
  await shot("plan");
  await page.reload();
  await ready.waitFor();
  await shot("plan-opened-again");
  if (!(await ready.isEnabled())) {
    await page.getByRole("checkbox").first().click();
    await shot("plan-accepted");
  }
  await ready.click();
  await page
    .getByText(/approved and saved/)
    .first()
    .waitFor();
  await shot("plan-approved");
  // the page moves on to the build by itself; going elsewhere before that has happened is cut off
  await page.waitForURL(/\/build/);
  await page.goto(`${base}/app`);
  await shot("projects");
  await context.close();
}

const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium"),
  // a browser that is already on this computer, instead of the one this Playwright version would fetch
  executablePath: process.env.PW_EXECUTABLE || undefined,
});
for (const size of sizes) {
  try {
    await walk(browser, size);
  } catch (error) {
    complain(`${size}: ${error}`);
    const [page] = browser.contexts().at(-1)?.pages() ?? [];
    if (page) {
      const file = join(out, `${size}-stopped.png`);
      await page.screenshot({ path: file }).catch(() => {});
      console.log(`${file}  ${page.url()}`);
    }
  }
}
await browser.close();
process.exit(problems > 0 ? 1 : 0);
