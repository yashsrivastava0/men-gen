import type { ChangeCost, ChangePlan, SendResult } from "../types";
import type { AgentPart, AgentSink, LiveEvent, RunAgent } from "./agent";
import { ask, type Reply, read } from "./http";
import { codeIn, type Json, object, rows, text } from "./json";
import { followRun } from "./run-feed";
import { askToWrite, costOf, secondYesOf, whyNoChange } from "./spec-book";
import { filesToRead, NO_VIEWS, type SpecViews, screensWithoutKind } from "./spec-plan";
import { isLast, needsOf, type SpecEvent, SpecStory, specEvent } from "./spec-story";

/**
 * Spec, which writes the plan. It works in runs: a run is started from an approved Brief and then tells
 * what it does as numbered events. The events only say that something is there; what it is, the page asks
 * for (views, journeys, files). An approval is sent once: when nobody can say whether it arrived, the page
 * looks at the run instead of sending it again.
 */

const MINUTE = 60_000;
/** The Brief goes from agent to agent and Spec works out the whole shape of the app before it answers. */
const START_MS = 5 * MINUTE;
/** Views of a large app are put together when they are asked for. */
const VIEW_MS = 2 * MINUTE;
/** So many questions at once; browsers allow six for one address, and one of those is the stream. */
const AT_ONCE = 4;

const OK: SendResult = { ok: true };
const no = (reply: Extract<Reply, { ok: false }>, words = reply.text): SendResult => ({
  ok: false,
  code: codeIn(reply.data) || reply.code,
  text: words,
});

const UNKNOWN =
  "The connection was lost, so we do not know whether that arrived. The page shows it as soon as the connection is back.";

/** Works through a list, a few at a time, in no particular order. */
async function each<T>(list: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  const rest = [...list];
  const one = async () => {
    for (let item = rest.shift(); item !== undefined; item = rest.shift()) await work(item);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, one));
}

/** Asks for what the page needs to draw, each answer once. Null: it cannot be had now. */
function answersOf(run: string) {
  const path = `/spec/runs/${run}`;
  const view = async (name: string): Promise<unknown> => {
    const reply = await read(`${path}/${name}`, { timeoutMs: VIEW_MS });
    return reply.ok ? reply.data : null;
  };
  const file = async (name: string): Promise<string | null> => {
    const reply = await read(`${path}/pack/file?path=${encodeURIComponent(name)}`, { asText: true });
    return reply.ok ? text(reply.data) : null;
  };

  const askOutline = async (): Promise<SpecViews | null> => {
    const [g15, graph] = await Promise.all([view("views/g15"), view("views/graph")]);
    return g15 && graph ? { ...NO_VIEWS, g15, graph } : null;
  };
  const askPlan = async (book: boolean): Promise<SpecViews | null> => {
    const [shape, g2, data, tree, looks] = await Promise.all([
      outline(),
      view("views/g2"),
      view("views/data"),
      view("pack/tree"),
      book ? view("views/looks") : undefined,
    ]);
    // a plan with something missing would be approved without having been seen
    if (!shape || !g2 || !data || !tree || (book && !secondYesOf(looks))) return null;
    const views: SpecViews = {
      ...shape,
      g2,
      data,
      tree,
      journeys: {},
      files: {},
      ...(book ? { looks } : {}),
    };
    const keep = async (name: string) => {
      const words = await file(name);
      if (words) views.files[name] = words;
    };
    await Promise.all([
      // without a journey's own page its steps still stand in the overview
      each(rows(object(g2).flows), async (flow) => {
        const id = text(flow.id);
        if (id) views.journeys[id] = await view(`views/journey/${id}`);
      }),
      each(filesToRead(tree), keep),
    ]);
    await each(screensWithoutKind(views), keep);
    return views;
  };

  let shape: Promise<SpecViews | null> | null = null;
  let plan: Promise<SpecViews | null> | null = null;
  const outline = () => {
    shape ??= askOutline();
    return shape;
  };
  return {
    outline,
    plan: (book: boolean) => {
      plan ??= askPlan(book);
      return plan;
    },
  };
}

function follow(run: string, sink: AgentSink): AgentPart {
  const path = `/spec/runs/${run}`;
  const story = new SpecStory();

  const feed = followRun<SpecEvent>({
    path,
    work: "planning",
    sink,
    event: specEvent,
    isLast,
    async tell(events) {
      const answers = answersOf(run);
      const told: LiveEvent[] = [];
      for (const [i, e] of events.entries()) {
        const needs = needsOf(e);
        // which kind of run this is decides what it is asked for and how it is told
        if (story.book === null) {
          const run = await look();
          if (run) story.book = run.book === true;
        }
        const views = needs && (await answers[needs](story.book === true));
        // a plan that could not be read is not offered; its event waits until the person tries again
        if (needs === "plan" && !views && e.type === "gate.opened") {
          told.push({
            at: Date.now(),
            type: "work.failed",
            work: "planning",
            code: "agent_down",
            text: "The plan is written, but it could not be loaded.",
            retry: true,
          });
          return { told, left: events.slice(i) };
        }
        told.push(...story.tell(e, views ?? NO_VIEWS));
      }
      return { told };
    },
  });
  const { say, look } = feed;

  async function choose(later: readonly string[]): Promise<SendResult> {
    story.chosen = [...later];
    const reply = await ask("POST", `${path}/g15`, {
      body: { decision: "approve", moves: story.movesFor(later), everything_in_one_release: false },
      timeoutMs: MINUTE,
    });
    if (!reply.ok) {
      const now = await look();
      if (object(now?.gates).g15 !== "closed") {
        story.chosen = null;
        return no(reply, reply.unsure && !now ? UNKNOWN : reply.text);
      }
    }
    feed.wake();
    return OK;
  }

  async function approve(hash: string, acceptBlockers: boolean, picked?: number): Promise<SendResult> {
    const reply = await ask("POST", `${path}/g2`, {
      body: {
        decision: "approve",
        content_hash: hash,
        acknowledge_blockers: acceptBlockers,
        ...(picked ? { look: picked } : {}),
      },
      timeoutMs: MINUTE,
    });
    if (reply.ok) {
      // the page says "approved" when the run says it
      feed.wake();
      return OK;
    }
    const now = await look();
    feed.wake();
    if (text(now?.approved_hash) === hash) return OK;
    if (reply.unsure)
      return no(
        reply,
        now ? "Your approval did not arrive, so nothing is approved yet. Please press it again." : UNKNOWN,
      );
    return refused(object(object(reply.data).error), text(now?.content_hash), hash);
  }

  const bodyOf = ({ hash, offers, answers, look: picked }: ChangePlan) => ({
    content_hash: hash,
    offers,
    answers,
    ...(picked ? { look: picked } : {}),
  });

  async function cost(command: ChangePlan): Promise<ChangeCost | null> {
    const reply = await ask("POST", `${path}/changes/preview`, { body: bodyOf(command) });
    return reply.ok ? costOf(reply.data) : null;
  }

  /** Offers, answers and a look for a build book. Spec writes again what they touch, and then asks again. */
  async function change(command: ChangePlan): Promise<SendResult> {
    const { hash } = command;
    const reply = await ask("POST", `${path}/changes`, { body: bodyOf(command), timeoutMs: MINUTE });
    if (reply.ok) {
      feed.wake();
      return OK;
    }
    const now = await look();
    feed.wake();
    // it is writing already: the choices did arrive
    if (reply.unsure)
      return ["queued", "running"].includes(text(now?.status))
        ? OK
        : no(reply, now ? "Your choices did not arrive. Please send them again." : UNKNOWN);
    const error = object(object(reply.data).error);
    const why = whyNoChange(error);
    if (why) return no(reply, why);
    if ((text(error.content_hash) || text(now?.content_hash)) !== hash)
      return refused(error, text(now?.content_hash), hash);
    return no(reply);
  }

  /** Spec said no. The page shows why, and the newest plan when it was an older one. */
  async function refused(error: Json, latest: string, hash: string): Promise<SendResult> {
    const newest = text(error.content_hash) || latest;
    const refusal = (reason: "old_version" | "blocked" | "not_ready", words: string) => {
      say([{ at: Date.now(), type: "approval.refused", gate: "plan", reason, text: words }]);
      return OK;
    };
    if (newest && newest !== hash) {
      const views = await answersOf(run).plan(story.book === true);
      if (views) say(story.renew(Date.now(), views));
      const version = story.offered?.hash === hash ? null : story.offered?.version;
      return refusal(
        "old_version",
        version
          ? `The plan changed after you opened it. Please look at version ${version} before you approve it.`
          : "The plan changed after you opened it, and the new one could not be loaded. Please open this page again.",
      );
    }
    if (rows(error.blocking_checks).length > 0)
      return refusal(
        "blocked",
        "Some checks of this plan are still open. Tick that you accept them, and approve again.",
      );
    return refusal("not_ready", "This plan cannot be approved as it is.");
  }

  async function goOn(): Promise<SendResult> {
    if (feed.stuck) {
      say([story.again(Date.now())]);
      feed.again();
      return OK;
    }
    const reply = await ask("POST", `${path}/resume`, { body: {}, timeoutMs: MINUTE });
    // somewhere else it may have been asked to go on already
    const goes = reply.ok || !["partial", ""].includes(text((await look())?.status));
    if (!goes) return no(reply);
    feed.wake();
    return OK;
  }

  /** The change that ended half way goes; the plan from before it waits for the yes again. */
  async function takeBack(): Promise<SendResult> {
    const reply = await ask("POST", `${path}/take-back`, { body: {}, timeoutMs: MINUTE });
    if (!reply.ok) {
      const now = await look();
      const status = text(now?.status);
      if (["queued", "running"].includes(status))
        return no(
          reply,
          "Your choices are still being written in. Stop that first, then take the change back.",
        );
      // another window may have done it already
      if (status !== "awaiting_g2") return no(reply, reply.unsure && !now ? UNKNOWN : reply.text);
    }
    feed.wake();
    return OK;
  }

  async function stop(): Promise<SendResult> {
    const reply = await ask("POST", `${path}/stop`, { body: {}, timeoutMs: MINUTE });
    return reply.ok ? OK : no(reply);
  }

  const texts = new Map<string, Promise<string | null>>();
  /** What is on its way is not sent a second time. */
  let sending: Promise<SendResult> | null = null;
  const once = (what: () => Promise<SendResult>): Promise<SendResult> => {
    sending ??= what().finally(() => {
      sending = null;
    });
    return sending;
  };

  return {
    send(command) {
      switch (command.type) {
        case "choose_releases":
          return story.parts ? once(() => choose(command.later)) : null;
        case "approve":
          return command.gate === "plan" && story.offered
            ? once(() => approve(command.hash, command.acceptBlockers === true, command.look))
            : null;
        case "change_plan":
          if (!story.book || !story.offered) return null;
          // a look alone needs no writing, and must not stand in the way of what is sent after it
          return Object.keys({ ...command.offers, ...command.answers }).length > 0
            ? once(() => change(command))
            : change(command);
        case "take_back":
          return story.canTakeBack ? once(takeBack) : null;
        case "stop":
          return story.running ? once(stop) : null;
        case "resume":
        case "retry":
          return feed.stuck || story.halted ? once(goOn) : null;
        default:
          return null;
      }
    },
    file(name) {
      const known = texts.get(name);
      if (known) return known;
      const asked = read(`${path}/pack/file?path=${encodeURIComponent(name)}`, { asText: true }).then((r) => {
        // not there now is not the same as not there: the next one who opens it asks again
        if (!r.ok) texts.delete(name);
        return r.ok && typeof r.data === "string" ? r.data : null;
      });
      texts.set(name, asked);
      return asked;
    },
    cost,
    close: feed.close,
  };
}

export const spec: RunAgent = {
  async cost(brief) {
    const reply = await ask("POST", "/spec/cost", { body: brief, timeoutMs: START_MS });
    return askToWrite(reply.ok ? reply.data : {});
  },
  async start(brief) {
    const reply = await ask("POST", "/spec/runs", { body: brief, timeoutMs: START_MS });
    const answer = object(reply.data);
    const run = reply.ok ? text(answer.run_id) : "";
    // false: Spec could not see the research it was given, and plans from the Brief alone
    if (run) return { ok: true, run, ...(brief.research ? { research: answer.research === true } : {}) };
    return {
      ok: false,
      code: reply.ok ? "agent_down" : codeIn(reply.data) || reply.code,
      text: reply.ok ? "The plan could not be started." : reply.text,
    };
  },
  follow,
};
