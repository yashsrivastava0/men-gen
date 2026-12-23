import type { Link, SendResult, StudioCommand, StudioEventBody } from "../types";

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
  close: () => void;
}

/** The Brief that was approved, by name: the proxy carries the document itself from agent to agent. */
export interface ApprovedBrief {
  session: string;
  version: number;
  hash: string;
}

/** Research and Spec work in runs: one is started from the approved Brief, then followed by its id. */
export interface RunAgent {
  start: (
    brief: ApprovedBrief,
  ) => Promise<{ ok: true; run: string } | { ok: false; code: string; text: string }>;
  follow: (run: string, sink: AgentSink) => AgentPart;
}
