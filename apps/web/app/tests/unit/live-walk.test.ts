import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newConversation } from "~/session/live/compass";
import { type LiveTransport, liveTransport } from "~/session/live/index";
import { emptyState, openBatch, reduce } from "~/session/reducer";
import type { Link, ProjectState, StudioCommand, StudioEvent } from "~/session/types";
import { type StandIn, standIn } from "../stand-in";
import { IDEA } from "../stand-in/compass";

/*
 * The whole connection without a browser: the transport asks over HTTP, the real proxy answers, and behind it
 * the played agents (tests/stand-in) repeat saved practice runs. What the pages make of it is in
 * tests/e2e/live.spec.ts.
 */

const LONG = 20_000;
let agents: StandIn;
let transport: LiveTransport;
let state: ProjectState;
let link: Link;
let told: StudioEvent[];

const until = (what: () => unknown) =>
  vi.waitFor(() => expect(what(), String(what)).toBeTruthy(), { timeout: 8000, interval: 10 });
const send = (command: StudioCommand) => transport.send(command);
const said = (type: StudioEvent["type"]) => told.some((e) => e.type === type);

beforeEach(async () => {
  agents = await standIn("http://127.0.0.1:9");
  const real = globalThis.fetch;
  // as a page of this address would ask
  vi.stubGlobal("fetch", (path: string, init: RequestInit = {}) =>
    real(agents.url + path, { ...init, headers: { ...(init.headers as object), Origin: agents.url } }),
  );
  state = emptyState();
  told = [];
  const conversation = await newConversation();
  if (!("session" in conversation)) throw new Error(conversation.code);
  let kept: Record<string, string> = { compass: conversation.session };
  transport = liveTransport({
    project: { id: "p", idea: IDEA, title: "Cake orders", startedAt: Date.now(), seen: { seq: 0, at: 0 } },
    live: () => kept,
    keep: (patch) => {
      kept = { ...kept, ...patch };
    },
    onChange: () => () => {},
  });
  close = transport.open(0, {
    event: (events) => {
      told.push(...events);
      state = reduce(state, events);
    },
    link: (now) => {
      link = now;
    },
  });
});
let close = () => {};
afterEach(async () => {
  close();
  vi.unstubAllGlobals();
  await agents.stop();
});

async function answerEverything() {
  await send({ type: "choose_size", size: "small" });
  while (!state.brief) {
    await until(() => openBatch(state) || state.brief);
    const batch = openBatch(state);
    if (batch) await send({ type: "send_answers", batchId: batch.id, answers: {} });
    await until(() => !state.work);
  }
}
const approve = (gate: "brief" | "plan") => {
  const { version = 0, hash = "" } = (gate === "brief" ? state.brief : state.plan?.doc) ?? {};
  return send({ type: "approve", gate, version, hash, acceptBlockers: true });
};
/** Compass wants to be asked twice: keeping what it assumed gives a new version first. */
async function approveTheBrief() {
  await approve("brief");
  await until(() => state.brief?.version === 10);
  await approve("brief");
  await until(() => state.approvals.brief);
}
async function toThePlan() {
  await until(() => state.research?.result);
  await send({ type: "write_plan" });
  await until(() => state.plan?.releases && !state.work);
  await send({ type: "choose_releases", later: [] });
  await until(() => state.plan?.doc && !state.work);
}

it("goes from the idea to the approved plan, and approves each document once", {
  timeout: LONG,
}, async () => {
  await answerEverything();
  expect(state.brief?.version).toBe(9);
  await approveTheBrief();
  expect(state.approvals.brief?.version).toBe(11);
  await toThePlan();
  expect(state.research?.facts.length).toBeGreaterThan(20);
  expect(state.plan?.doc?.screens).toHaveLength(36);
  await approve("plan");
  await until(() => state.approvals.plan);
  expect(state.approvals.plan?.hash).toBe(agents.spec.hash);
  expect([agents.compass.times(/\/gate$/), agents.spec.times(/\/g2$/)]).toEqual([2, 1]);
  expect([agents.research.times(/\/runs$/), agents.spec.times(/\/api\/runs$/)]).toEqual([1, 1]);
  expect(told.map((e) => e.seq)).toEqual(told.map((_, i) => i + 1));
});

it("shows the new plan when the old one was approved", { timeout: LONG }, async () => {
  await answerEverything();
  await approveTheBrief();
  await toThePlan();
  agents.spec.writeAgain();
  await approve("plan");
  await until(() => said("approval.refused") && state.plan?.doc?.version === 2);
  expect(state.approvals.plan).toBeUndefined();
  await approve("plan");
  await until(() => state.approvals.plan);
  expect(state.approvals.plan).toMatchObject({ version: 2, hash: agents.spec.hash });
});

it("goes on by itself when an agent was away in the middle of the work", { timeout: LONG }, async () => {
  await answerEverything();
  await approveTheBrief();
  agents.research.pace = 80;
  await until(() => (state.research?.facts.length ?? 0) > 5);
  agents.research.goAway();
  await until(() => link === "reconnecting");
  agents.research.comeBack();
  await until(() => state.research?.result);
  expect(state.failure).toBeNull();
  expect(new Set(state.research?.facts.map((f) => f.id)).size).toBe(state.research?.facts.length);
  expect(agents.research.times(/\/runs$/)).toBe(1);
});
