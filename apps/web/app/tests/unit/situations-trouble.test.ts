import { describe, expect, it } from "vitest";
import { emptyState, reduce } from "~/session/reducer";
import { isGone, refusalOf, troubleLine, troubleOf } from "~/session/trouble";
import type { WorkKind } from "~/session/types";
import { USUAL } from "~/session/wording";

const fail = (code: string, retry = true, work: WorkKind = "planning", text = "What the agent said.") => ({
  work,
  code,
  text,
  retry,
});

/** Every code our agents, the proxy and the connection are known to send. */
const CODES = [
  "offline agent_down too_slow too_many not_found not_approved conflict",
  "budget budget_exceeded budget_blocked budget_cap budget_tripwire budget_stop no_credit refused_estimate",
  "rate_limit rate_limited too_many_streams turn_failed internal_error crash",
  "plan_invalid run_failed research_mismatch interrupted stalled cancelled not_ready run_active",
].flatMap((line) => line.split(" "));

describe("the words for a failure", () => {
  it("say something for every known code, and never the code itself", () => {
    for (const code of CODES) {
      const { title, text } = troubleOf(fail(code));
      expect(text, code).not.toContain("What the agent said.");
      expect(`${title} ${text}`, code).not.toMatch(/_|\bcode\b|undefined/);
      expect(text, code).toMatch(/^[A-Z].*\.$/);
    }
  });

  it("say what is safe, for every kind of work", () => {
    for (const work of Object.keys(USUAL) as WorkKind[])
      expect(troubleOf(fail("agent_down", true, work)).text, work).toMatch(/saved|kept|as it was before/);
  });

  it("an unknown code shows the agent's own text", () => {
    for (const code of ["something_new", "constructor", "toString"])
      expect(troubleOf(fail(code)).text).toBe("What the agent said. Your approved Brief is saved.");
  });

  it("offers only what can work", () => {
    expect(troubleOf(fail("too_slow", true)).way).toBe("retry");
    expect(troubleOf(fail("run_failed", false)).way).toBe("restart");
    expect(troubleOf(fail("budget_cap", false)).way).toBeNull();
    expect(troubleOf(fail("still_unknown", false)).way).toBeNull();
    expect(troubleOf(fail("not_found", false)).way).toBe("restart");
  });

  it("the spending limit: says whether this project can go on afterwards, or a new one is needed", () => {
    expect(troubleOf(fail("budget_cap", true)).text).toContain("It can go on when the limit is raised.");
    const over = troubleOf(fail("budget_cap", false)).text;
    expect(over).not.toContain("It can go on");
    expect(over).toContain("start again with the same idea");
  });

  it("something is not decided: names it, keeps what is written, and offers no second try", () => {
    const lacks = "The plan lacks something the build cannot do without: roles.";
    const { text, way } = troubleOf(fail("missing_need", false, "planning", lacks));
    expect(text).toMatch(/^The plan lacks something the build cannot do without: roles\. The screens/);
    expect(way).toBe("restart");
    expect(troubleOf(fail("missing_need", false, "planning", "")).text).toMatch(/^Something your app/);
  });

  it("research about another Brief: says both ways on, also when it was refused at the start", () => {
    const { text } = troubleOf(fail("research_mismatch", false));
    expect(text).toContain("Your approved Brief is saved. You can have the research done again, or");
    expect(refusalOf("research_mismatch", "conflict")).toMatchObject({ again: false });
    expect(refusalOf("research_mismatch", "conflict").text).toContain("from the Brief alone");
  });

  it("a command that was not taken: only a lost connection means it did not reach us", () => {
    expect(refusalOf("offline", "Lost.")).toEqual({
      title: "That did not reach us",
      text: "Lost.",
      again: true,
    });
    expect(refusalOf("conflict", "No.")).toEqual({ title: "That did not work", text: "No.", again: true });
  });

  it("a project our agents do not know: a page of its own only when nothing else is there to read", () => {
    const lost = [
      { seq: 1, at: 1, type: "project.started", idea: "An app for my studio", title: "Studio" },
      { seq: 2, at: 2, type: "work.failed", ...fail("not_found", false, "reading_idea") },
    ] as const;
    const gone = reduce(emptyState(), [...lost]);
    expect(isGone(gone)).toBe(true);
    expect(isGone({ ...gone, understood: { items: [], unclear: [] } })).toBe(false);
    expect(isGone(reduce(emptyState(), [lost[0]]))).toBe(false);
  });

  it("the line of a list does not promise a second try that is not there", () => {
    expect(troubleLine(fail("agent_down", true))).toBe("Your plan is not finished. You can try again");
    expect(troubleLine(fail("run_failed", false))).toBe("Your plan is not finished");
  });
});
