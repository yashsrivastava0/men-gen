import type {
  Approval,
  Link,
  SendResult,
  StudioCommand,
  StudioEvent,
  StudioEventBody,
  Transport,
} from "../types";
import { USUAL } from "../wording";
import type { AgentPart, AgentSink, ApprovedBrief, LiveEvent, RunAgent } from "./agent";
import { newConversation, talk, type Unsent } from "./compass";
import { read } from "./http";
import { object, rows, text, texts } from "./json";
import { research } from "./research";
import { spec } from "./spec";

/**
 * A project with our agents. Each agent has a part that knows its words (compass.ts, research.ts, spec.ts);
 * here they become one connection: their events get one row of numbers, a command goes to the agent that takes
 * it, and an approved Brief goes on to the next one. Nothing of the project is kept here but the names it has
 * at the agents, so a refresh or a second window tells the same story from the agents' own logs.
 */

/** What is saved with the project. The names are those of `live` in projects.ts. */
export interface LiveSource {
  project: {
    id: string;
    idea: string;
    title: string;
    startedAt: number;
    seen: { seq: number; at: number };
  };
  /** As it is now, also when another window has just saved it. */
  live: () => Record<string, string>;
  keep: (patch: Record<string, string>) => void;
  /** Calls back when something was saved, here or in another window. */
  onChange: (listener: () => void) => () => void;
}

interface Agents {
  talk: typeof talk;
  research: RunAgent;
  spec: RunAgent;
  /** Research needs its own keys, and not every computer has them. */
  researchHere: () => Promise<boolean>;
}
const OURS: Agents = {
  talk,
  research,
  spec,
  researchHere: async () => {
    const reply = await read("/status");
    return reply.ok && object(reply.data).research === true;
  },
};

/** Why a plan is written without research. Kept with the project, so it is told again after a refresh. */
const WITHOUT: Record<string, string> = {
  skipped:
    "Research is not connected on this computer, so nothing is checked on the web. Your plan is written from your Brief alone.",
  failed: "Your plan is written from your Brief alone, without research.",
  unused: "Your plan could not use what the research found. It is written from your Brief alone.",
};

/** Asking again would be answered the same way. */
const FINAL = ["missing_need", "not_approved", "not_found"];

const OK: SendResult = { ok: true };
const no = (words: string): SendResult => ({ ok: false, code: "refused", text: words });

/** One window at a time; the next one finds what this one has saved. */
const alone = <T>(name: string, work: () => Promise<T>): Promise<T> =>
  "locks" in navigator ? navigator.locks.request(name, work) : work();

const listIn = (json: string | undefined): unknown => {
  try {
    return JSON.parse(json ?? "[]");
  } catch {
    return [];
  }
};
const unsentIn = (json: string | undefined): Unsent[] =>
  rows(listIn(json))
    .map((u) => ({ id: text(u.id), event: object(u.event) }))
    .filter((u) => u.id !== "");

type Run = "research" | "spec";
const WORK = { research: "researching", spec: "planning" } as const;
const CLEAR_YES = /^\s*(yes|yes please|ok|okay|sure|go ahead|start|do it|write it|write my plan)[\s.!]*$/i;

/**
 * Makes sure the project has its conversation with Compass. False: Compass is not there and the project has
 * not begun with it. A project that has begun stays with our agents, whether they answer now or not.
 */
export async function conversationFor({ project, live, keep }: LiveSource): Promise<boolean> {
  if (live().compass) return true;
  const status = await read("/status");
  if (!status.ok || object(status.data).compass !== true) return false;
  return alone(`mobigen:${project.id}:compass`, async () => {
    if (live().compass) return true;
    const made = await newConversation();
    if ("session" in made) keep({ compass: made.session });
    return "session" in made;
  });
}

export interface LiveTransport extends Transport {
  /** Everything there was before has been told, or it is certain that it cannot be told now. */
  ready: Promise<void>;
}

export function liveTransport(source: LiveSource, agents: Agents = OURS): LiveTransport {
  const { project, live, keep } = source;
  const log: StudioEvent[] = [];
  let deliver: ((events: StudioEvent[]) => void) | null = null;
  let showLink: (link: Link) => void = () => {};
  let closed = false;

  /** The part that is at work; the ones before it are done. */
  let part: AgentPart | null = null;
  let compass: ReturnType<typeof talk> | null = null;
  let stage: "brief" | Run = "brief";
  let approval: Approval | null = null;
  let brief: ApprovedBrief | null = null;
  /** The run of Research that has ended with something to use. */
  let found: string | null = null;
  /** What "Try again" does, when it is for us to do and not for an agent. */
  let again: (() => void) | null = null;
  let mayPlan = false;
  /** The person was told what the plan costs and has not said yes yet. */
  let asked = false;
  /** Why there is no research in the plan. It is said where the plan begins, so it stands beside the plan. */
  let note: string | null = null;

  let settled = () => {};
  const ready = new Promise<void>((resolve) => {
    settled = resolve;
  });

  function tell(events: readonly LiveEvent[]) {
    if (closed || events.length === 0) return;
    const { seen } = project;
    const more = events.map((e): StudioEvent => {
      const last = log.at(-1);
      const at = Math.max(e.at, last?.at ?? 0);
      // what only the open page knew is not told again, so there can be fewer events than last time: what is new
      // since the person left must still have a higher number than what they have seen
      const before = Math.max(last?.seq ?? 0, at > seen.at ? seen.seq : 0);
      const event = { ...e, at, seq: before + 1 } as StudioEvent;
      log.push(event);
      return event;
    });
    deliver?.(more);
  }
  const say = (at: number, ...events: StudioEventBody[]) => tell(events.map((e) => ({ at, ...e })));

  /** Lets go of the part before, and follows the next one. */
  function next(name: "brief" | Run, open: (sink: AgentSink) => AgentPart) {
    if (closed) return;
    part?.close();
    stage = name;
    again = null;
    const now = () => stage === name && !closed;
    part = open({
      events: (events) => {
        if (!now()) return;
        tell(name === "spec" ? withNote(events) : events);
        listen[name](events);
      },
      link: (link) => {
        if (!now()) return;
        showLink(link);
        // a run tells what there was after it is connected, and then `listen` settles it
        if (link !== "connecting" && (name === "brief" || link !== "open")) settled();
      },
    });
  }

  const listen: Record<"brief" | Run, (events: readonly LiveEvent[]) => void> = {
    brief: (events) => {
      const yes = events.findLast((e) => e.type === "approved");
      if (yes?.type !== "approved") return settled();
      approval = yes.approval;
      brief = { session: live().compass ?? "", version: approval.version, hash: approval.hash };
      goOn();
    },
    research: (events) => {
      for (const e of events) {
        if (e.type === "research.finished") {
          found = live().research ?? null;
          mayPlan = true;
        } else if (e.type === "work.failed") researchFailed(e.retry);
      }
      if (mayPlan && live().spec) followSpec();
      else settled();
    },
    spec: () => settled(),
  };

  // ---- from the Brief to the plan --------------------------------------------------------------------------

  /** What comes after the Brief, by what is saved: this window may be the first, or late. */
  function goOn() {
    if (!approval || closed) return;
    const { research: run, spec: plan } = live();
    if (run && !(run in WITHOUT)) next("research", (sink) => agents.research.follow(run, sink));
    else if (run) {
      say(approval.at, { type: "research.skipped" });
      note = run;
      if (plan) followSpec();
      else void start("spec");
    } else {
      settled();
      void agents.researchHere().then((here) => {
        if (here || live().research) return here ? start("research") : goOn();
        keep({ research: "skipped" });
        goOn();
      });
    }
  }

  /** The page files what is said under the step it is on, so the note waits until the plan has begun. */
  function withNote(events: readonly LiveEvent[]): readonly LiveEvent[] {
    const at = note === null ? -1 : events.findIndex((e) => e.type === "handover");
    const begins = events[at];
    if (!note || !begins) return events;
    const text = WITHOUT[note] ?? "";
    note = null;
    return [
      ...events.slice(0, at + 1),
      { at: begins.at, type: "notice", tone: "info", text },
      ...events.slice(at + 1),
    ];
  }

  function researchFailed(retry: boolean) {
    mayPlan = true;
    if (retry) again = () => void start("research", live().research);
    say(Date.now(), {
      type: "notice",
      tone: "info",
      text: "You can also go on without research. Your plan is then written from your Brief alone.",
      command: { type: "write_plan" },
      label: "Write the plan without it",
    });
  }

  function followSpec() {
    const { spec: run, plan } = live();
    if (!run) return;
    if (plan === "unused") note = plan;
    next("spec", (sink) => agents.spec.follow(run, sink));
  }

  /** Starts a run from the approved Brief, once for all windows. `instead`: the run that did not work out. */
  async function start(agent: Run, instead?: string, agreed = false): Promise<void> {
    if (!brief) return;
    const from = agent === "spec" && found ? { ...brief, research: found } : brief;
    again = null;
    mayPlan = false;
    // a plan that costs money is written only after a yes to what it costs
    if (agent === "spec" && !agreed && !live().spec && agents.spec.cost) {
      const question = await agents.spec.cost(from);
      if (closed) return;
      if (question && !live().spec) {
        asked = true;
        mayPlan = true;
        say(Date.now(), {
          type: "notice",
          tone: "info",
          text: question,
          command: { type: "write_plan" },
          label: "Yes, write it",
        });
        return settled();
      }
    }
    say(Date.now(), { type: "work.started", work: WORK[agent], usual: USUAL[WORK[agent]] });
    const failed = await alone(`mobigen:${project.id}:${agent}`, async () => {
      const known = live()[agent];
      if (closed || (known && known !== instead)) return null;
      let started = await agents[agent].start(from);
      // what Research found is about another Brief, or it is not there any more
      if (!started.ok && started.code === "research_mismatch") {
        started = await agents[agent].start(brief as ApprovedBrief);
        if (started.ok) started = { ...started, research: false };
      }
      if (!started.ok) return started;
      const unused = "research" in from && started.research === false;
      keep({ [agent]: started.run, ...(unused ? { plan: "unused" } : {}) });
      return null;
    });
    if (closed) return;
    if (!failed) return agent === "spec" ? followSpec() : goOn();
    if (agent === "research" && failed.code === "not_ready") {
      keep({ research: "skipped" });
      return goOn();
    }
    const retry = !FINAL.includes(failed.code);
    say(Date.now(), {
      type: "work.failed",
      work: WORK[agent],
      code: failed.code,
      text: failed.text,
      retry,
    });
    if (agent === "research") researchFailed(retry);
    if (retry) again = () => void start(agent, instead, true);
  }

  /** The person goes on to the plan: with what Research found, or without it when it did not work out. */
  function toPlan(): SendResult {
    const agreed = asked; // the second time round, after the cost was said
    asked = false;
    if (!found && !agreed) {
      keep({ research: "failed" });
      note = "failed";
    }
    void start("spec", undefined, agreed);
    return OK;
  }

  // ---- the page --------------------------------------------------------------------------------------------

  function open() {
    say(project.startedAt, { type: "project.started", idea: project.idea, title: project.title });
    const { compass: session = "", files, unsent } = live();
    next("brief", (sink) => {
      compass = agents.talk(
        {
          session,
          title: project.title,
          idea: project.idea,
          files: texts(listIn(files)),
          unsent: unsentIn(unsent),
          keep: (what) =>
            keep({
              ...(what.files ? { files: JSON.stringify(what.files) } : {}),
              ...(what.unsent ? { unsent: JSON.stringify(what.unsent) } : {}),
            }),
        },
        sink,
      );
      return compass;
    });
    // known before the Brief is approved: the page does not promise what will not come
    void agents.researchHere().then((here) => {
      if (!here && stage === "brief" && !live().research)
        say(project.startedAt, { type: "research.skipped" });
    });
    // another window went on to the plan, or started the research again
    return source.onChange(() => {
      if (stage === "research" && mayPlan && live().spec) followSpec();
    });
  }

  function send(command: StudioCommand): Promise<SendResult> {
    // a typed yes to the cost is a yes, like the button
    if (command.type === "say" && asked && mayPlan && CLEAR_YES.test(command.text))
      return Promise.resolve(toPlan());
    const taken = part?.send(command);
    if (taken) return taken;
    if (command.type === "retry" && again) {
      again();
      return Promise.resolve(OK);
    }
    if ((command.type === "write_plan" || command.type === "skip") && mayPlan) {
      // "write my plan" under a finished research is the person's yes to it
      if (command.type === "write_plan" && found) void agents.research.yes?.(found);
      return Promise.resolve(toPlan());
    }
    if (command.type === "say" && brief)
      return Promise.resolve(
        no("Your Brief is approved, and a plan cannot be changed with a message yet. Nothing was sent."),
      );
    return Promise.resolve(no("That is not possible at this moment."));
  }

  let off: (() => void) | null = null;
  return {
    mode: "live",
    ready,
    open(after, sink) {
      deliver = sink.event;
      showLink = sink.link;
      if (off) sink.event(log.filter((e) => e.seq > after));
      else off = open();
      return () => {
        closed = true;
        deliver = null;
        part?.close();
        off?.();
        settled();
      };
    },
    send,
    attach: (file) => compass?.attach(file) ?? Promise.resolve(no("That is not possible at this moment.")),
    file: (path) => part?.file?.(path) ?? Promise.resolve(null),
    document: () => compass?.document() ?? Promise.resolve(null),
    cost: (change) => part?.cost?.(change) ?? Promise.resolve(null),
  };
}
