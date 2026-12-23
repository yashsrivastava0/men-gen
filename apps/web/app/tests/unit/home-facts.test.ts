import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { AppFact, CompanyFacts, ExampleFacts } from "~/components/home/facts";
import { readPlan } from "~/components/plan/planIndex";
import { loadRecording } from "~/demo/recordings";
import { cardsOf, isAnswered } from "~/session/answers";
import { direct, playTo } from "~/session/director";
import { drawScreen } from "~/session/model";
import { emptyState, reduce } from "~/session/reducer";

const FILE = fileURLToPath(new URL("../../app/components/home/facts.json", import.meta.url));

/** The screen that stands for an app on the homepage; for the others the first one that is drawn. */
const SHOWN = ["timetable", "my-listings", "weekly", "deliveries", "overview", "status", "track", "assign"];
const SLUGS = ["yoga-studio", "produce-market", "freight-fleet"];
/** What a company asks about first: a rule nobody had asked for, and where it comes from. */
const DECISION = "bill-runs-out";

async function factsOf(slug: string): Promise<ExampleFacts> {
  const recording = await loadRecording(slug);
  const { interview, plan, research, drawing } = recording;
  const index = readPlan(plan);
  // an app of which every screen waits for a later version is not part of what is built first
  const first = index.apps.filter((a) => a.areas.some((area) => area.screens.length > 0));
  const apps = first.map(({ app, areas }): AppFact => {
    const screens = areas.flatMap((a) => a.screens.map((s) => s.screen));
    const shown = screens.find((s) => SHOWN.includes(s.id)) ?? screens.find((s) => s.previewId) ?? screens[0];
    if (!shown) throw new Error(`${slug}: the app "${app.name}" has no screen`);
    return {
      id: app.id,
      name: app.name,
      kind: app.kind,
      screens: screens.length,
      screen: drawScreen(drawing.preview, shown),
    };
  });
  return {
    slug,
    questions: interview.batches.flatMap(cardsOf).filter((c) => isAnswered(interview.answers[c.id])).length,
    screens: index.first,
    later: index.screens.length - index.first,
    areas: plan.areas.length,
    roles: plan.roles.length,
    pages: research.counts.pages,
    apps,
  };
}

async function company(): Promise<CompanyFacts> {
  const recording = await loadRecording("freight-fleet");
  const { idea, title, research, plan } = recording;
  const change = research.result.changes.find((c) => c.id === DECISION);
  if (!change) throw new Error(`The freight research has no change "${DECISION}"`);
  const sources = change.factIds.flatMap((id) => {
    const fact = research.facts.find((f) => f.id === id);
    return fact?.url && fact.site ? [{ site: fact.site, url: fact.url, label: fact.label }] : [];
  });
  const { startedAt, commands } = playTo(recording, { idea, title }, "end", 0);
  const state = reduce(emptyState(), direct({ recording, project: { idea, title, startedAt }, commands }));
  const approvals = (["brief", "plan"] as const).flatMap((gate) => {
    const approval = state.approvals[gate];
    return approval ? [{ gate, version: approval.version, hash: approval.hash }] : [];
  });
  return {
    decision: { text: change.text, why: change.why, sources },
    approvals,
    open: plan.risks[0]?.text ?? "",
  };
}

/**
 * After a change to a recording, write the homepage's facts again and look at the difference:
 *
 *   WRITE_FACTS=1 pnpm exec vitest run tests/unit/home-facts.test.ts
 *   pnpm exec biome format --write app/components/home/facts.json
 */
describe("what the homepage says about the examples", () => {
  it("is what their recordings say", async () => {
    const facts = { examples: await Promise.all(SLUGS.map(factsOf)), company: await company() };
    const text = JSON.stringify(facts, null, 2);
    if (process.env.WRITE_FACTS) writeFileSync(FILE, text);
    expect(existsSync(FILE)).toBe(true);
    expect(JSON.parse(readFileSync(FILE, "utf8"))).toEqual(JSON.parse(text));
    // each is larger than the one before, as the page says
    const [small, medium, large] = facts.examples;
    expect(small?.apps).toHaveLength(1);
    expect(medium?.apps.length).toBeGreaterThan(1);
    expect(large?.apps.length).toBeGreaterThan(medium?.apps.length ?? 0);
    expect(large?.screens).toBeGreaterThan(medium?.screens ?? 0);
    for (const e of facts.examples) expect(e.questions).toBeGreaterThan(0);
    expect(facts.company.approvals).toHaveLength(2);
    expect(facts.company.decision.sources.length).toBeGreaterThan(0);
  });
});
