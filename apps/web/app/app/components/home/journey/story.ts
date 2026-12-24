import { recordingNow } from "~/demo/recordings";
import { cardsOf } from "~/session/answers";
import type { Answer, BriefRow, Card, ProjectState } from "~/session/types";

/** The example the journey follows: the restaurant of the first screen, the one that goes on to the code. */
export const SLUG = "table-ordering";

/** What the homepage says and shows of it. Everything comes from the recording but the correction. */
export interface Story {
  title: string;
  ask: { card: Card; number: number; of: number; picks: string[] };
  /** The phone before and after the question, in blocks drawn. */
  reveal: { before: number; after: number };
  rows: BriefRow[];
  /** The visitor sees someone correct one line that we had only assumed. */
  correction: { rowId: string; value: string };
  /** What was said before the Brief: a line says where it comes from. */
  said: Pick<ProjectState, "batches" | "answers" | "idea">;
  code: { path: string; text: string; line: number };
}

const QUESTION = "pay";
/** What it is for, what we assumed, and what was answered. */
const ROWS = ["idea.2", "does.4", "does.6", "limits.2"];
const TIME = { rowId: "limits.2", from: "15 minutes", to: "20 minutes" };
const FILE = "app/(guest)/(tabs)/bill.tsx";
const THREAD = "Service, 10%";

const must = <T>(found: T | undefined, what: string): T => {
  if (found === undefined) throw new Error(`The restaurant's recording has no ${what}`);
  return found;
};

export function readStory(): Story {
  const recording = must(recordingNow(SLUG), "content yet");
  const { interview, brief, build, title, idea } = recording;
  const cards = interview.batches.flatMap(cardsOf);
  const at = cards.findIndex((c) => c.id === QUESTION);
  const answer = interview.answers[QUESTION] as Answer | undefined;
  const all = brief.sections.flatMap((s) => s.rows);
  const rows = ROWS.map((id) =>
    must(
      all.find((r) => r.id === id),
      `line ${id}`,
    ),
  );
  const time = must(
    rows.find((r) => r.id === TIME.rowId),
    "line to correct",
  );
  const text = must(
    build?.files.find((f) => f.path === FILE),
    FILE,
  ).text;
  return {
    title,
    ask: {
      card: must(cards[at], "question about paying"),
      number: at + 1,
      of: cards.length,
      picks: answer?.kind === "picks" ? answer.ids : [],
    },
    reveal: { before: interview.start.reveal, after: must(interview.sketches[QUESTION], "drawing").reveal },
    rows,
    correction: { rowId: TIME.rowId, value: String(time.value).replace(TIME.from, TIME.to) },
    said: { batches: [], answers: {}, idea },
    code: { path: FILE, text, line: text.slice(0, text.indexOf(THREAD)).split("\n").length },
  };
}
