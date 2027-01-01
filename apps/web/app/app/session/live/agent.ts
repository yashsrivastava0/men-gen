import type { ChangeCost, ChangePlan, Link, SendResult, StudioCommand, StudioEventBody } from "../types";

/*
 * What the live connection (index.ts) and the parts for each agent (compass.ts, research.ts, spec.ts)
 * agree on. A part knows its agent's addresses and words; it does not know the other agents or the page.
 */

/** An event as a part makes it. The connection gives it its number, in the order the events arrive. */
export type LiveEvent = { at: number } & StudioEventBody;

/** Where a part puts what its agent says. */
export interface AgentSink {
  /** In order. The first call has everything until now, so a refresh draws the page once. */
  events: (events: LiveEvent[]) => void;
  link: (link: Link) => void;
}

/** One agent at work on one project. */
export interface AgentPart {
  /** Gives the agent a command. Null: this agent has nothing to do with it now. */
  send: (command: StudioCommand) => Promise<SendResult> | null;
  /** The text of one file the agent wrote, or null when it cannot be had. */
  file?: (path: string) => Promise<string | null>;
  /** What a change would cost, or null when there is nothing to say about it. */
  cost?: (change: ChangePlan) => Promise<ChangeCost | null>;
  close: () => void;
}

/** The Brief that was approved, by name: the proxy carries the document itself from agent to agent. */
export interface ApprovedBrief {
  session: string;
  version: number;
  hash: string;
  /** For Spec: the finished Research run about this very Brief. Left out when there is none. */
  research?: string;
}

/**
 * A run that has begun. `research` is false when Spec was given a Research run and cannot see it: the plan is
 * then written from the Brief alone, and the page has to say so.
 */
export type RunStarted =
  { ok: true; run: string; research?: boolean } | { ok: false; code: string; text: string };

/** Research and Spec work in runs: one is started from the approved Brief, then followed by its id. */
export interface RunAgent {
  /** The person goes on with what a run found: the agent keeps that yes. Only Research takes one. */
  yes?(run: string): Promise<unknown>;
  /** The question to say yes to before a run that costs money; "" when it costs nothing. Only Spec asks. */
  cost?: (brief: ApprovedBrief) => Promise<string>;
  start: (brief: ApprovedBrief) => Promise<RunStarted>;
  follow: (run: string, sink: AgentSink) => AgentPart;
}
