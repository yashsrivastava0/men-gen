import { describe, expect, it } from "vitest";
import { troubleLine, troubleOf } from "~/session/trouble";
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
  "plan_invalid run_failed missing_need interrupted stalled cancelled not_ready run_active",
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

  it("the spending limit: no promise when it cannot go on", () => {
    expect(troubleOf(fail("budget_cap", true)).text).toContain("when the limit is raised");
    expect(troubleOf(fail("budget_cap", false)).text).not.toContain("when the limit is raised");
  });

  it("the line of a list does not promise a second try that is not there", () => {
    expect(troubleLine(fail("agent_down", true))).toBe("Your plan is not finished. You can try again");
    expect(troubleLine(fail("run_failed", false))).toBe("Your plan is not finished");
  });
});
