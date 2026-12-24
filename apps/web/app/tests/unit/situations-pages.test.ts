import { describe, expect, it } from "vitest";
import { closestPage } from "~/components/situations/closestPage";
import { nextOld, oldText } from "~/components/situations/oldVersion";
import { Session } from "~/session/session";
import type { SendResult, StudioCommand, Transport } from "~/session/types";

describe("an address that leads nowhere", () => {
  const to = (path: string) => closestPage(path)?.to ?? null;

  it("knows the usual names and small typos", () => {
    expect(to("/projects")).toBe("/app");
    expect(to("/projcts")).toBe("/app");
    expect(to("/login")).toBe("/sign-in");
    expect(to("/app/p")).toBe("/app");
    expect(to("/app/setings")).toBe("/app/settings");
    expect(to("/examples")).toBe("/#examples");
    expect(to("/example/yoga-studo")).toBe("/examples/yoga-studio");
  });

  it("finds the project in it, with its id as it was typed", () => {
    expect(to("/app/p/aBc/brief/more")).toBe("/app/p/aBc/brief");
    expect(to("/app/p/abc/one/two")).toBe("/app/p/abc");
    expect(to("/app/p/%2F..%2Fx/brief/more")).toMatch(/^\/app\/p\/[^/]+\/brief$/);
  });

  it("does not guess when nothing is close", () => {
    for (const path of ["/", "/nowhere/at/all", `/${"a".repeat(5000)}`, "/constructor"])
      expect(to(path), path.slice(0, 40)).toBeNull();
  });
});

describe("approving a version that is no longer the current one", () => {
  it("names the version that took its place, until the one after that", () => {
    const refused = { tried: 1, now: null };
    expect(nextOld(refused, 1)).toEqual(refused);
    expect(oldText(refused, "brief")).toContain("The new version is on its way");
    const here = nextOld(refused, 2);
    expect(here).toEqual({ tried: 1, now: 2 });
    expect(here && oldText(here, "brief")).toContain("Version 2 is on the page now");
    expect(nextOld(here, 2)).toEqual(here);
    expect(nextOld(here, 3)).toBeNull();
  });
});

describe("a command that was not taken", () => {
  const session = (answers: (SendResult | Error)[]) => {
    const sent: StudioCommand[] = [];
    const transport: Transport = {
      mode: "live",
      open: () => () => {},
      send: async (command) => {
        sent.push(command);
        const answer = answers.shift() ?? { ok: true };
        if (answer instanceof Error) throw answer;
        return answer;
      },
    };
    return { session: new Session("x", transport, null), sent };
  };
  const no: SendResult = { ok: false, code: "offline", text: "The connection was lost." };

  it("waits to be sent again, and is forgotten once it is taken", async () => {
    const { session: s, sent } = session([no]);
    await s.send({ type: "write_plan" });
    expect(s.store.getState().unsent).toMatchObject({ text: no.text, command: { type: "write_plan" } });
    await s.sendAgain();
    expect(sent.map((c) => c.type)).toEqual(["write_plan", "write_plan"]);
    expect(s.store.getState().unsent).toBeNull();
  });

  it("is left to the place where it was given, when that place says so itself", async () => {
    const { session: s } = session([no]);
    expect(await s.send({ type: "say", text: "Hello" })).toEqual(no);
    expect(s.store.getState().unsent).toBeNull();
  });

  it("a mistake of ours is an answer too, so no button waits for ever", async () => {
    const { session: s } = session([new Error("broken")]);
    expect(await s.send({ type: "say", text: "Hello" })).toMatchObject({ ok: false });
  });
});
