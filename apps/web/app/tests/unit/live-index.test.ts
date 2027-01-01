import { beforeEach, describe, expect, it, vi } from "vitest";
import { type LiveSource, type LiveTransport, liveTransport } from "~/session/live";
import type { AgentSink, ApprovedBrief, LiveEvent, RunStarted } from "~/session/live/agent";
import type { Conversation } from "~/session/live/compass";
import { canOpen, emptyState, reduce } from "~/session/reducer";
import type { Link, ProjectState, StudioCommand, StudioEvent } from "~/session/types";

/*
 * One project out of three agents. The agents here do nothing by themselves: a test says what each of them
 * tells, and looks at what is started, with what, and how often.
 */

class Agent {
  sink: AgentSink | null = null;
  following: string | null = null;
  closed = 0;
  started: ApprovedBrief[] = [];
  answers: RunStarted[] = [];
  sent: StudioCommand[] = [];
  takes: string[] = [];
  yeses: string[] = [];

  constructor(readonly name: string) {}

  start = async (brief: ApprovedBrief): Promise<RunStarted> => {
    this.started.push(brief);
    return this.answers.shift() ?? { ok: true, run: `${this.name}-${this.started.length}`, research: true };
  };
  yes = async (run: string) => void this.yeses.push(run);
  follow = (run: string, sink: AgentSink) => {
    this.following = run;
    this.sink = sink;
    sink.link("connecting");
    return {
      send: (command: StudioCommand) => {
        if (!this.takes.includes(command.type)) return null;
        this.sent.push(command);
        return Promise.resolve({ ok: true } as const);
      },
      attach: async () => ({ ok: true }) as const,
      file: async (path: string) => `${run}/${path}`,
      document: async () => null,
      close: () => {
        this.closed += 1;
      },
    };
  };
  tell(...events: LiveEvent[]) {
    this.sink?.events(events);
  }
}

const T = 1_800_000_000_000;
let saved: Record<string, string>;
let changed: () => void;
let compass: Agent;
let research: Agent;
let spec: Agent;
let here: boolean;
let about: Conversation | null;
let transport: LiveTransport;
let state: ProjectState;
let events: StudioEvent[];
let links: Link[];
let close: () => void;
let seen: { seq: number; at: number };

const open = () => {
  state = emptyState();
  events = [];
  const source: LiveSource = {
    project: { id: "p1", idea: "A bakery app", title: "Bakery", startedAt: T, seen },
    live: () => saved,
    keep: (patch) => {
      saved = { ...saved, ...patch };
      changed();
    },
    onChange: (listener) => {
      changed = listener;
      return () => {
        changed = () => {};
      };
    },
  };
  transport = liveTransport(source, {
    talk: (conversation, sink) => {
      about = conversation;
      return compass.follow(conversation.session, sink);
    },
    research,
    spec,
    researchHere: async () => here,
  });
  close = transport.open(0, {
    event: (more) => {
      events.push(...more);
      state = reduce(state, more);
    },
    link: (link) => links.push(link),
  });
};
const soon = () => new Promise((resolve) => setTimeout(resolve, 5));
const approved: LiveEvent = {
  at: T + 1000,
  type: "approved",
  approval: { gate: "brief", version: 4, hash: "h4", at: T + 1000, by: "You" },
};
const finished = {
  at: T + 3000,
  type: "research.finished",
  partial: false,
  result: { changes: [] },
} as unknown as LiveEvent;
const failed = (work: "researching" | "planning", code: string, retry: boolean): LiveEvent => ({
  at: T + 3000,
  type: "work.failed",
  work,
  code,
  text: "It stopped.",
  retry,
});
/** How Spec's own story begins. */
const begins: LiveEvent = {
  at: T + 2000,
  type: "handover",
  handover: { to: "plan", done: "Your Brief is approved.", next: "Now I'm planning every screen." },
};
const notices = () => state.chat.flatMap((c) => (c.kind === "notice" ? [c.text] : []));
const BRIEF = { session: "ses_1", version: 4, hash: "h4" };

beforeEach(() => {
  saved = { compass: "ses_1" };
  changed = () => {};
  compass = new Agent("compass");
  research = new Agent("research");
  spec = new Agent("spec");
  here = false;
  about = null;
  links = [];
  seen = { seq: 0, at: T };
});

describe("one project", () => {
  it("begins with the idea, and numbers everything in one row", () => {
    open();
    compass.tell({ at: T + 500, type: "size.known", size: "small" });
    // the clock of a computer can go back; the project does not
    compass.tell({ at: T + 200, type: "said", from: "you", text: "Hello" });
    expect(events.map((e) => [e.seq, e.at - T, e.type])).toEqual([
      [1, 0, "project.started"],
      [2, 500, "size.known"],
      [3, 500, "said"],
    ]);
    expect(state).toMatchObject({ idea: "A bakery app", title: "Bakery", size: "small" });
  });

  it("gives Compass what was saved, and nothing broken", () => {
    saved = {
      compass: "ses_1",
      files: '["menu.pdf"]',
      unsent: '[{"id":"m1","event":{"type":"say"}},{"x":1}]',
    };
    open();
    expect(about).toMatchObject({ session: "ses_1", files: ["menu.pdf"], unsent: [{ id: "m1" }] });
    about?.keep({ files: ["menu.pdf", "logo.png"] });
    expect(saved.files).toBe('["menu.pdf","logo.png"]');
    saved = { compass: "ses_1", files: "{", unsent: "null" };
    open();
    expect(about).toMatchObject({ files: [], unsent: [] });
  });

  it("numbers what is new higher than what the person has seen", () => {
    seen = { seq: 40, at: T + 600 };
    open();
    compass.tell(
      { at: T + 500, type: "size.known", size: "small" },
      { at: T + 700, type: "said", from: "mobigen", text: "New" },
    );
    expect(events.map((e) => e.seq)).toEqual([1, 2, 41]);
  });

  it("says when everything from before is there", async () => {
    const ready = vi.fn();
    open();
    void transport.ready.then(ready);
    await soon();
    expect(ready).not.toHaveBeenCalled();
    compass.sink?.link("open");
    await soon();
    expect(ready).toHaveBeenCalled();

    // a project that has come far: the plan is what the person comes back to
    saved = { compass: "ses_1", research: "rrn_1", spec: "run_1" };
    ready.mockClear();
    open();
    void transport.ready.then(ready);
    compass.tell(approved);
    research.sink?.link("open");
    research.tell(finished);
    await soon();
    expect(ready).not.toHaveBeenCalled();
    spec.tell({ at: T + 4000, type: "work.started", work: "planning", usual: [1, 2] });
    await soon();
    expect(ready).toHaveBeenCalled();
  });

  it("is quiet once it is closed", () => {
    open();
    close();
    compass.tell({ at: T, type: "said", from: "you", text: "Hello" });
    compass.sink?.link("offline");
    expect(events).toHaveLength(1);
    expect(links).toEqual(["connecting"]);
    expect(compass.closed).toBe(1);
  });
});

describe("from the Brief to the plan", () => {
  it("without Research: says so, and starts the plan from the Brief", async () => {
    open();
    await soon();
    // before the approval already: the page does not promise what will not come
    expect(state.skipsResearch).toBe(true);
    compass.tell(approved);
    await soon();
    // it stands beside the plan, not folded away with the Brief
    expect(notices()).toEqual([]);
    spec.tell(begins, { at: T + 2000, type: "work.started", work: "planning", usual: [1, 2] });
    spec.tell({ ...begins, handover: { to: "build", done: "Approved.", next: "" } });
    expect(notices()).toEqual([expect.stringContaining("Research is not connected on this computer")]);
    expect(state.chat.find((c) => c.kind === "notice")?.step).toBe("plan");
    expect([canOpen(state, "research"), canOpen(state, "plan")]).toEqual([false, true]);
    expect(spec.started).toEqual([BRIEF]);
    expect(spec.following).toBe("spec-1");
    expect(saved).toMatchObject({ research: "skipped", spec: "spec-1" });
    expect(compass.closed).toBe(1);
    expect(state.work?.kind).toBe("planning");
    expect(await transport.file?.("APP_SPEC.md")).toBe("spec-1/APP_SPEC.md");
  });

  it("tells the same after a refresh, and starts nothing", async () => {
    saved = { compass: "ses_1", research: "skipped", spec: "run_7" };
    here = true;
    open();
    compass.tell(approved);
    await soon();
    spec.tell(begins);
    expect(notices()).toHaveLength(1);
    expect(spec.following).toBe("run_7");
    expect([...spec.started, ...research.started]).toEqual([]);
  });

  it("asks before a plan that costs money, and writes it after a yes", async () => {
    const question = "Writing your plan takes USD 1.21 to 2.22 and 15 to 87 minutes. Shall I write it?";
    Object.assign(spec, { cost: async () => question });
    open();
    compass.tell(approved);
    await soon();
    expect(spec.started).toEqual([]);
    expect(notices()).toContain(question);
    expect(await transport.send({ type: "write_plan" })).toMatchObject({ ok: true });
    await soon();
    expect(spec.started).toEqual([BRIEF]);
    expect(saved).toMatchObject({ research: "skipped", spec: "spec-1" });
  });

  it("takes a typed yes for that, and nothing less than a yes", async () => {
    Object.assign(spec, { cost: async () => "It costs money. Shall I write it?" });
    open();
    compass.tell(approved);
    await soon();
    expect(await transport.send({ type: "say", text: "maybe later" })).toMatchObject({ ok: false });
    await soon();
    expect(spec.started).toEqual([]);
    expect(await transport.send({ type: "say", text: "Yes please!" })).toMatchObject({ ok: true });
    await soon();
    expect(spec.started).toEqual([BRIEF]);
  });

  it("with Research: the plan waits for the person, and gets the run they have read", async () => {
    here = true;
    open();
    compass.tell(approved);
    await soon();
    expect(research.started).toEqual([BRIEF]);
    expect(research.following).toBe("research-1");
    expect(state.skipsResearch).toBe(false);
    expect(await transport.send({ type: "write_plan" })).toMatchObject({ ok: false });
    research.tell(finished);
    await soon();
    expect(spec.started).toEqual([]);
    expect(await transport.send({ type: "write_plan" })).toEqual({ ok: true });
    await soon();
    expect(spec.started).toEqual([{ ...BRIEF, research: "research-1" }]);
    expect(research.yeses).toEqual(["research-1"]);
    expect(notices()).toEqual([]);
    // pressed twice
    await transport.send({ type: "write_plan" });
    await soon();
    expect(spec.started).toHaveLength(1);
  });

  it("says honestly that the plan could not use the research", async () => {
    saved = { compass: "ses_1", research: "rrn_1" };
    spec.answers = [{ ok: true, run: "run_1", research: false }];
    open();
    compass.tell(approved);
    research.tell(finished);
    await transport.send({ type: "write_plan" });
    await soon();
    spec.tell(begins);
    expect(notices()).toEqual([expect.stringContaining("could not use what the research found")]);
    open();
    compass.tell(approved);
    research.tell(finished);
    spec.tell(begins);
    expect(notices()).toHaveLength(1);
    expect(spec.started).toHaveLength(1);
  });

  it("does not hang on research that is about something else", async () => {
    saved = { compass: "ses_1", research: "rrn_1" };
    spec.answers = [{ ok: false, code: "research_mismatch", text: "" }];
    open();
    compass.tell(approved);
    research.tell(finished);
    await transport.send({ type: "write_plan" });
    await soon();
    expect(spec.started).toEqual([{ ...BRIEF, research: "rrn_1" }, BRIEF]);
    expect(saved.plan).toBe("unused");
  });

  it("goes on when Research turns out not to be ready", async () => {
    here = true;
    research.answers = [{ ok: false, code: "not_ready", text: "" }];
    open();
    compass.tell(approved);
    await soon();
    expect(spec.started).toEqual([BRIEF]);
    expect(saved.research).toBe("skipped");
    spec.tell(begins);
    expect(notices()).toHaveLength(1);
  });
});

describe("when something fails", () => {
  it("research can be tried again, or left out", async () => {
    here = true;
    open();
    compass.tell(approved);
    await soon();
    research.tell(failed("researching", "stalled", true));
    expect(state.failure?.code).toBe("stalled");
    expect(state.chat.at(-1)).toMatchObject({
      command: { type: "write_plan" },
      label: "Write the plan without it",
    });
    expect(await transport.send({ type: "retry" })).toEqual({ ok: true });
    await soon();
    expect(research.started).toHaveLength(2);
    expect(saved.research).toBe("research-2");
    expect(research.following).toBe("research-2");

    research.tell(failed("researching", "stalled", true));
    await transport.send({ type: "write_plan" });
    await soon();
    expect(spec.started).toEqual([BRIEF]);
    expect(saved.research).toBe("failed");
    spec.tell(begins);
    expect(notices().at(-1)).toContain("without research");
  });

  it("a plan that could not be started is started again, a refusal for good is not", async () => {
    spec.answers = [
      { ok: false, code: "agent_down", text: "Not answering." },
      { ok: false, code: "missing_need", text: "Nothing to plan." },
    ];
    open();
    compass.tell(approved);
    await soon();
    expect(state.failure).toMatchObject({ work: "planning", code: "agent_down", retry: true });
    expect(await transport.send({ type: "retry" })).toEqual({ ok: true });
    await soon();
    expect(state.failure).toMatchObject({ code: "missing_need", retry: false });
    expect(await transport.send({ type: "retry" })).toMatchObject({ ok: false });
    expect(spec.started).toHaveLength(2);
  });

  it("an agent's own way to go on comes first", async () => {
    saved = { compass: "ses_1", research: "skipped", spec: "run_1" };
    open();
    compass.tell(approved);
    spec.takes = ["retry"];
    spec.tell(failed("planning", "agent_down", true));
    expect(await transport.send({ type: "retry" })).toEqual({ ok: true });
    expect(spec.sent).toEqual([{ type: "retry" }]);
    expect(spec.started).toEqual([]);
  });

  it("says why a message goes nowhere", async () => {
    open();
    const early = await transport.send({ type: "say", text: "Hello" });
    expect(early).toMatchObject({ ok: false });
    compass.tell(approved);
    await soon();
    const late = await transport.send({ type: "say", text: "Add a screen" });
    expect(late).toMatchObject({ ok: false, text: expect.stringContaining("Your Brief is approved") });
  });
});

describe("two windows", () => {
  it("start one run between them", async () => {
    // Node has the same locks as a browser
    open();
    const first = { compass, tell: () => compass.tell(approved) };
    const firstSink = compass.sink;
    open();
    firstSink?.events([approved]);
    first.tell();
    await soon();
    await soon();
    expect(spec.started).toHaveLength(1);
  });

  it("go on together", async () => {
    saved = { compass: "ses_1", research: "rrn_1" };
    open();
    compass.tell(approved);
    research.tell(finished);
    saved = { ...saved, spec: "run_9" };
    changed();
    expect(spec.following).toBe("run_9");
    expect(spec.started).toEqual([]);
  });
});
