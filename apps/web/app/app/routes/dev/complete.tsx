import { useLoaderData } from "react-router";
import { Studio } from "~/components/studio/Studio";
import { answerText, cardsOf } from "~/session/answers";
import { askedGroups } from "~/session/live/compass-cards";
import { packagePage } from "~/session/live/compass-package";
import { projectsLoaded, useProjects } from "~/session/projects";
import { emptyState } from "~/session/reducer";
import { Session, SessionProvider } from "~/session/session";
import { summarize } from "~/session/status";
import type { AnswerRecord, Batch, BriefDoc, StudioEvent, StudioEventBody, Transport } from "~/session/types";
import page from "../../../tests/unit/package-page.fixture.json";
import { BATCHES, DOCUMENT } from "./complete-content";

/**
 * Development only (routes.ts leaves it out of the real site): the complete package on the real page, from
 * invented data in Compass's own shapes. `/dev/complete?at=features|look|page`.
 */
export async function clientLoader({ request }: { request: Request }) {
  const at = new URL(request.url).searchParams.get("at") ?? "features";
  await projectsLoaded();
  const id = `dev-complete-${at}`;
  const now = Date.now();
  useProjects.getState().add({
    id,
    source: "live",
    recording: "",
    own: true,
    idea: "An app for the tools our street lends each other",
    title: "Shed",
    startedAt: now,
    updatedAt: now,
    commands: [],
    drafts: {},
    say: "",
    seen: { seq: 0, at: 0 },
    summary: summarize(emptyState()),
  });
  const session = new Session(id, played(at), null);
  session.open();
  return session;
}

export default function Complete() {
  const session = useLoaderData() as Session;
  const at = session.id.replace("dev-complete-", "");
  return (
    <SessionProvider session={session}>
      <Studio step={at === "page" ? "brief" : "questions"} base="/dev/complete" />
    </SessionProvider>
  );
}

function played(at: string): Transport {
  const log: StudioEvent[] = [];
  let tell = (_: StudioEvent[]) => {};
  const add = (...bodies: StudioEventBody[]) => {
    const events = bodies.map((body, i) => ({ seq: log.length + i + 1, at: Date.now(), ...body }));
    log.push(...events);
    tell(events);
  };
  const read = packagePage(page);
  add({
    type: "project.started",
    idea: "An app for the tools our street lends each other",
    title: "Shed",
    noSize: true,
  });
  let batch: Batch | null = null;
  if (at === "page" && read) {
    const brief: BriefDoc = {
      version: read.version,
      hash: read.hash,
      title: read.title,
      oneLine: read.lines[0] ?? "",
      sections: [],
      assumptions: [],
      open: [],
      lookup: [],
      screens: [],
      counts: { screens: read.size.screens, areas: 0, roles: 0, journeys: 0 },
      blockers: [],
      package: read,
    };
    add(
      { type: "handover", handover: { to: "brief", done: "Thank you.", next: "Here is your app." } },
      { type: "brief.ready", brief },
    );
  } else {
    const raw = BATCHES[at === "look" ? "look" : "features"];
    const { groups, asked } = askedGroups(raw);
    batch = { id: "dev", groups, ...(asked.every((a) => a.origin === "look") ? { look: true } : {}) };
    add({
      type: "questions.asked",
      batch,
      progress: { answered: at === "look" ? 6 : 0, about: batch.look ? null : 7 },
    });
  }
  for (const e of log) e.at -= 60_000;

  return {
    mode: "live",
    open: (after, sink) => {
      sink.link("open");
      sink.event(log.filter((e) => e.seq > after));
      tell = sink.event;
      return () => {
        tell = () => {};
      };
    },
    send: async (command) => {
      if (command.type === "send_answers" && batch) {
        const answers = cardsOf(batch).map((c): AnswerRecord => {
          const answer = command.answers[c.id] ?? { kind: "skip" };
          return { cardId: c.id, answer, text: answerText(c, answer), assumed: answer.kind === "decide" };
        });
        add({ type: "answers.sent", batchId: batch.id, answers, decidedRest: command.decideRest ?? false });
      }
      return { ok: true };
    },
    document: async () => DOCUMENT,
  };
}
