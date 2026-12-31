import type { SendResult } from "../types";
import type { AgentPart, AgentSink, RunAgent } from "./agent";
import { ask, read } from "./http";
import { codeIn, object, text } from "./json";
import { isLast, lastWords, needsResult, ResearchStory, researchEvent } from "./research-story";
import { followRun } from "./run-feed";

/**
 * Research, which checks on the web how apps like this one work. A run is started from an approved Brief and
 * told as it goes; what it found is saved in one file at the end. It can be stopped, and then keeps what it
 * has. It cannot go on afterwards: after a failure a new run is started, which is for index.ts to do.
 */

const MINUTE = 60_000;
/** The findings of a large app are a few megabytes. */
const RESULT_MS = MINUTE;

const OK: SendResult = { ok: true };

function follow(run: string, sink: AgentSink): AgentPart {
  const path = `/research/runs/${run}`;
  const story = new ResearchStory();

  const feed = followRun({
    path,
    work: "researching",
    sink,
    event: researchEvent,
    isLast,
    async tell(events, behind) {
      const told = [];
      for (const e of events) {
        // the findings themselves have been told already; without the file only their sentences are missing
        const saved = needsResult(e) ? await read(`${path}/result`, { timeoutMs: RESULT_MS }) : null;
        told.push(...story.tell(e, saved?.ok ? saved.data : null));
      }
      return { told: behind ? lastWords(told) : told };
    },
    silent: () => story.begin(Date.now()),
  });

  /** Sent once at a time; stopping twice is stopping once. */
  let stopping: Promise<SendResult> | null = null;
  async function stop(): Promise<SendResult> {
    const reply = await ask("POST", `${path}/skip`, { body: {}, timeoutMs: MINUTE });
    feed.wake();
    return reply.ok ? OK : { ok: false, code: codeIn(reply.data) || reply.code, text: reply.text };
  }

  return {
    send(command) {
      if ((command.type !== "stop" && command.type !== "skip") || !story.running) return null;
      stopping ??= stop().finally(() => {
        stopping = null;
      });
      return stopping;
    },
    close: feed.close,
  };
}

export const research: RunAgent = {
  async start({ session, version, hash }) {
    const reply = await ask("POST", "/research/runs", {
      body: { session, version, hash },
      timeoutMs: 2 * MINUTE,
    });
    const run = reply.ok ? text(object(reply.data).run_id) : "";
    if (run) return { ok: true, run };
    return {
      ok: false,
      code: reply.ok ? "agent_down" : codeIn(reply.data) || reply.code,
      text: reply.ok ? "The research could not be started." : reply.text,
    };
  },
  follow,
  yes: (run) => ask("POST", `/research/runs/${run}/yes`, { body: {}, timeoutMs: MINUTE }),
};
