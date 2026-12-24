import type { Recording } from "~/demo/recordings/types";
import { answerText, cardsOf, isAnswered, pickedIds, sameAnswer } from "~/session/answers";
import type { Answer, Batch, Card, ProjectState, Sketch } from "~/session/types";

/**
 * "Your app so far" as a page with blanks: every line has its place from the start, and an answer fills
 * it in. No React here; tests/unit/questions-so-far.test.ts.
 */
export interface SoFarLine {
  id: string;
  label: string;
  /** Null: nothing there yet. */
  value: string | string[] | null;
  /**
   * `sent`: we have it. `picked`: the person has picked it, but not sent it yet. `open`: still to decide.
   * `left`: they skipped the question, so it is ours to decide.
   */
  state: "sent" | "picked" | "open" | "left";
  /** The question behind the line; a tap on the line opens it. */
  cardId?: string;
}

export interface Asked extends Pick<ProjectState, "soFar" | "stillOpen" | "answers"> {
  /** The group of questions that is open now. */
  batch: Batch | null;
}

/** The one line a question fills in, by question. Of a question that fills in two, neither says it all. */
export function namesOf(lines: readonly { question?: string; label: string }[]): Record<string, string> {
  const names: Record<string, string> = {};
  const several = new Set<string>();
  for (const { question, label } of lines) {
    if (!question) continue;
    if (question in names) several.add(question);
    names[question] = label;
  }
  for (const question of several) delete names[question];
  return names;
}

type Drafts = Readonly<Record<string, Answer>>;

export const soFarLines = (s: Asked, recording: Recording | null, drafts: Drafts): SoFarLine[] =>
  recording ? recorded(s, recording, drafts) : live(s, drafts);

/** A recording knows every line in advance, and which question fills it in. */
function recorded(s: Asked, { interview }: Recording, drafts: Drafts): SoFarLine[] {
  const asked = s.batch ? cardsOf(s.batch) : [];
  const lines = interview.soFar.map((row): SoFarLine => {
    const { id, label, after } = row;
    const sent = s.soFar.find((r) => r.id === id);
    if (sent) return { ...lineOf(sent), label };
    if (s.answers[after]) return { id, label, value: null, state: "left", cardId: after };
    const card = asked.find((c) => c.id === after);
    if (!card) return { id, label, value: null, state: "open" };
    const draft = drafts[after];
    if (!draft || !isAnswered(draft)) return { id, label, value: null, state: "open", cardId: after };
    const usual = draft.kind === "decide" || sameAnswer(draft, interview.answers[after]);
    return { id, label, value: usual ? row.value : answerText(card, draft), state: "picked", cardId: after };
  });
  // a topic without a line of its own is listed until its question is answered
  for (const { text, until } of interview.open) {
    if (s.answers[until] || interview.soFar.some((r) => r.after === until)) continue;
    const here = asked.some((c) => c.id === until);
    lines.push({
      id: `open-${until}`,
      label: text,
      value: null,
      state: "open",
      ...(here ? { cardId: until } : {}),
    });
  }
  return lines;
}

/** Our agents tell what is decided and what is open; an answer not sent yet has a line of its own. */
function live(s: Asked, drafts: Drafts): SoFarLine[] {
  const lines = s.soFar.map(lineOf);
  for (const c of s.batch ? cardsOf(s.batch) : []) {
    const draft = drafts[c.id];
    const picked = draft && isAnswered(draft) ? answerText(c, draft) : null;
    const label = c.name ?? c.question;
    const known = lines.findIndex((l) => l.label === label);
    // already told about: only a new pick takes its place
    if (known >= 0 && picked === null) continue;
    const line: SoFarLine = {
      id: `card-${c.id}`,
      label,
      value: picked,
      state: picked === null ? "open" : "picked",
      cardId: c.id,
    };
    if (known >= 0) lines[known] = line;
    else lines.push(line);
  }
  const said = new Set(lines.map((l) => l.label.toLowerCase()));
  for (const text of s.stillOpen) {
    if (!said.has(text.toLowerCase()))
      lines.push({ id: `open-${text}`, label: text, value: null, state: "open" });
  }
  return lines;
}

const lineOf = (r: ProjectState["soFar"][number]): SoFarLine => ({
  id: r.id,
  label: r.label,
  value: r.value,
  state: "sent",
  ...(r.cardId ? { cardId: r.cardId } : {}),
});

/** What the phone shows while answers are picked: the screen after the newest one, where we know it. */
export function draftSketch(
  batch: Batch | null,
  recording: Recording | null,
  drafts: Drafts,
  cardId: string | null,
): (Sketch & { touchKey: string }) | null {
  if (!recording || !batch) return null;
  const cards = cardsOf(batch);
  const at = cards.findIndex((c) => c.id === cardId);
  // the question on the card first, then the ones before it, then the ones after it
  for (const card of [...cards.slice(0, at + 1).reverse(), ...cards.slice(at + 1)]) {
    const draft = drafts[card.id];
    const sketch = recording.interview.sketches[card.id];
    if (!sketch || !draft || !isAnswered(draft)) continue;
    if (agrees(card, draft, recording.interview.answers[card.id])) {
      // a new pick lights the part up again; one more letter in their own words does not
      const what = draft.kind === "picks" ? draft.ids.join("+") : draft.kind;
      return { ...sketch, touchKey: `${card.id}:${what}` };
    }
    // another pick than the one we know: the screen it is about, with nothing on it lit up
    if (draft.kind === "picks")
      return { screenId: sketch.screenId, reveal: sketch.reveal, touchKey: card.id };
    // their own words: we cannot draw what they come to, so the phone stays as it is
  }
  return null;
}

/** The recording knows the app after one answer: is this that answer, or does it at least overlap it? */
const agrees = (card: Card, draft: Answer, known: Answer | undefined): boolean =>
  draft.kind === "decide" ||
  sameAnswer(draft, known) ||
  pickedIds(card, draft).some((id) => pickedIds(card, known).includes(id));
