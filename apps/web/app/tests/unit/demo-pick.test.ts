import { describe, expect, it } from "vitest";
import { HOME_SCENARIO, pickScenario, SCENARIOS, scenarioById, scenarioScore } from "~/demo";

const pick = (idea: string) => pickScenario(idea).id;

describe("pickScenario", () => {
  it("picks each scenario for its own example idea", () => {
    for (const s of SCENARIOS) expect(pick(s.idea)).toBe(s.id);
  });

  it("picks sensibly for ideas people type", () => {
    expect(pick("Let guests order dinner and pay from their table")).toBe("table-ordering");
    expect(pick("A menu app for my café so people can order")).toBe("table-ordering");
    expect(pick("Members of my pilates studio should book classes")).toBe("yoga-studio");
    expect(pick("An app where gym members buy a monthly pass")).toBe("yoga-studio");
    expect(pick("Supervisors on our building sites should log safety inspections")).toBe("site-safety");
    expect(pick("Report hazards on construction sites with a photo")).toBe("site-safety");
    expect(pick("Patients book an appointment with a doctor")).toBe("clinic-appointments");
    expect(pick("Reminders for my dental clinic so fewer patients miss visits")).toBe("clinic-appointments");
  });

  it("matches whole words only, plural included", () => {
    // "bar" must not match "barber", "class" must not match "classic", "site" not "website"
    expect(scenarioScore(HOME_SCENARIO, "A barber shop")).toBe(0);
    const yoga = scenarioById("yoga-studio");
    const safety = scenarioById("site-safety");
    expect(yoga && scenarioScore(yoga, "classic cars")).toBe(0);
    expect(yoga && scenarioScore(yoga, "two classes a week")).toBeGreaterThan(0);
    expect(safety && scenarioScore(safety, "a website for my shop")).toBe(0);
  });

  it("is not fooled by case or accents", () => {
    expect(pick("ORDER FOOD AT THE TABLE")).toBe("table-ordering");
    expect(pick("Un café où l'on commande")).toBe("table-ordering");
  });

  it("falls back to the homepage example when nothing matches", () => {
    expect(pick("")).toBe(HOME_SCENARIO.id);
    expect(pick("Walk dogs in the neighbourhood")).toBe(HOME_SCENARIO.id);
  });

  it("finds scenarios by id", () => {
    expect(scenarioById("clinic-appointments")?.title).toBe("Clinic appointments");
    expect(scenarioById("nope")).toBeUndefined();
    expect(scenarioById(null)).toBeUndefined();
  });
});
