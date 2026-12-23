import { useEffect, useState } from "react";
import { useLoaderData } from "react-router";
import { Studio } from "~/components/studio/Studio";
import { Written } from "~/components/studio/said";
import { loadRecording } from "~/demo/recordings";
import { answerText, cardsOf } from "~/session/answers";
import { projectsLoaded, useProjects } from "~/session/projects";
import { emptyState } from "~/session/reducer";
import { Session, SessionProvider } from "~/session/session";
import { summarize } from "~/session/status";
import type { AnswerRecord, Batch, StudioEvent, StudioEventBody, Transport } from "~/session/types";
import { type QuestionSet, SETS } from "./questions-content";

/**
 * Development only (routes.ts leaves it out of the real site): the questions no recording has, on the
 * real page. `/dev/questions?set=kinds` has every kind of question, `?set=long` the longest texts of a
 * large app; `&at=2` starts at the third one, `&file=0` is an agent that takes no files. `?set=words`
 * shows a reply that is still being written.
 */
export async function clientLoader({ request }: { request: Request }) {
  const q = new URL(request.url).searchParams;
  const set = SETS[q.get("set") ?? "kinds"];
  if (!set) return null;
  const [recording] = await Promise.all([loadRecording("produce-market"), projectsLoaded()]);
  const id = `dev-questions-${q.get("set") ?? "kinds"}`;
  const now = Date.now();
  // the drafts live with the project, so it has to be one
  useProjects.getState().add({
    id,
    source: "live",
    recording: "",
    own: true,
    idea: set.idea,
    title: set.understood.at(-1)?.value ?? "",
    startedAt: now,
    updatedAt: now,
    commands: [],
    drafts: {},
    say: "",
    seen: { seq: 0, at: 0 },
    summary: summarize(emptyState()),
  });
  const skipped = Number(q.get("at") ?? 0);
  const session = new Session(id, played(set, skipped, q.get("file") !== "0"), {
    ...recording,
    interview: { ...recording.interview, soFar: set.soFar, sketches: {}, answers: {}, open: [] },
  });
  session.open();
  return session;
}

export default function Questions() {
  const session = useLoaderData() as Session | null;
  if (!session) return <StillWriting />;
  return (
    <SessionProvider session={session}>
      <Studio step="questions" base="/dev/questions" />
    </SessionProvider>
  );
}

/** Plays one set: asks it, takes the answers, and takes files and links as an agent would. */
function played(set: QuestionSet, at: number, files: boolean): Transport {
  const log: StudioEvent[] = [];
  let tell = (_: StudioEvent[]) => {};
  const add = (...bodies: StudioEventBody[]) => {
    const events = bodies.map((body, i) => ({ seq: log.length + i + 1, at: Date.now(), ...body }));
    log.push(...events);
    tell(events);
  };
  const cards = set.groups.flatMap((g) => g.cards);
  const batch: Batch = {
    id: "dev",
    groups: set.groups.map((g, i) => ({ id: `g${i}`, title: g.title, cards: g.cards })),
  };
  // `&at=2`: the ones before are behind us
  for (const g of batch.groups) g.cards = g.cards.filter((c) => cards.indexOf(c) >= at);
  batch.groups = batch.groups.filter((g) => g.cards.length > 0);
  const rows = (done: string[]) =>
    set.soFar.filter((r) => r.after === "idea" || done.includes(r.after)).map(({ after: _, ...row }) => row);

  add(
    { type: "project.started", idea: set.idea, title: set.understood.at(-1)?.value ?? "" },
    { type: "size.chosen", size: set.size, about: set.about },
    { type: "understood", items: set.understood, unclear: set.unclear },
    { type: "sofar", rows: rows([]), open: [] },
    { type: "sketch", sketch: { screenId: "week", reveal: 2 } },
    { type: "questions.asked", batch, progress: { answered: set.answered + at, about: set.about } },
  );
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
      if (command.type === "send_answers") {
        const answers = cardsOf(batch).map((c): AnswerRecord => {
          const answer = command.answers[c.id] ?? { kind: "skip" };
          return { cardId: c.id, answer, text: answerText(c, answer), assumed: answer.kind === "decide" };
        });
        add(
          { type: "answers.sent", batchId: batch.id, answers, decidedRest: command.decideRest ?? false },
          { type: "sofar", rows: rows(answers.map((a) => a.cardId)), open: [] },
        );
      } else if (command.type === "say") {
        add({ type: "said", from: "you", text: command.text });
        window.setTimeout(() => add({ type: "said", from: "mobigen", text: REPLY }), 700);
      } else if (command.type === "correct") {
        add({ type: "understood.corrected", id: command.id, value: command.value });
      } else if (command.type === "add_link") {
        add({
          type: "source.added",
          source: { id: command.url, kind: "link", name: command.url, state: "reading" },
        });
      }
      return { ok: true };
    },
    ...(files
      ? {
          attach: async (file: File) => {
            await new Promise((done) => window.setTimeout(done, 900));
            add({
              type: "source.added",
              source: { id: file.name, kind: "file", name: file.name, state: "read" },
            });
            return { ok: true };
          },
        }
      : {}),
  };
}

const REPLY =
  "Yes. Buyers can order in kilos or in crates, and the farmer decides which of the two each product allows. A crate shows its weight next to it, so nobody has to work it out.";

/** Text that arrives in bits, as an agent that streams will send it. */
function StillWriting() {
  const words = REPLY.split(" ");
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setN((x) => x + 3), 220);
    return () => window.clearInterval(id);
  }, []);
  return (
    <main className="paper min-h-dvh p-10">
      <div className="w-[428px]">
        <Written text={words.slice(0, n).join(" ")} fresh />
      </div>
    </main>
  );
}
