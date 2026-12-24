import type { Answer, Batch, Card, FeatureChoice, Progress } from "./types";

/** The plain rules of answering a question. No React here; tests/unit/session-answers.test.ts. */

export const cardsOf = (batch: Batch): Card[] => batch.groups.flatMap((g) => g.cards);

/** Whether an answer says something. A blank one is a skip, and the page says so before sending. */
export function isAnswered(answer: Answer | undefined): boolean {
  if (!answer) return false;
  switch (answer.kind) {
    case "picks":
      return answer.ids.length > 0 || Boolean(answer.text?.trim());
    case "text":
      return answer.text.trim().length > 0;
    case "fields":
      return Object.values(answer.values).some((v) => v.trim().length > 0);
    case "choices":
    case "decide":
      return true;
    case "skip":
      return false;
  }
}

/** The option ids picked, in order, ignoring any that the card no longer offers. */
export function pickedIds(card: Card, answer: Answer | undefined): string[] {
  if (answer?.kind !== "picks") return [];
  return answer.ids.filter((id) => card.options.some((o) => o.id === id));
}

/** The person's own words next to their picks. */
export const ownWords = (answer: Answer | undefined): string =>
  answer?.kind === "picks" || answer?.kind === "choices"
    ? (answer.text ?? "")
    : answer?.kind === "text"
      ? answer.text
      : "";

const allowsMany = (card: Card) => card.type === "pick_many" || card.type === "rank";

/**
 * Picks or unpicks an option. Where only one is allowed, the new pick replaces the old one (and any
 * words of their own, which were an answer instead of it); where several are, the words stay.
 */
export function togglePick(card: Card, answer: Answer | undefined, id: string): Answer {
  const ids = pickedIds(card, answer);
  const text = answer?.kind === "picks" ? answer.text : undefined;
  if (allowsMany(card)) {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    return { kind: "picks", ids: next, ...(text ? { text } : {}) };
  }
  return { kind: "picks", ids: ids.includes(id) ? [] : [id] };
}

/**
 * The person's own words. On a question with one answer they replace the pick; elsewhere they are added
 * to the picks.
 */
export function withOwnWords(card: Card, answer: Answer | undefined, text: string): Answer {
  if (card.type === "features") {
    const choices = choicesOf(card, answer);
    return text ? { kind: "choices", choices, text } : { kind: "choices", choices };
  }
  if (card.options.length === 0) return { kind: "text", text };
  const ids = allowsMany(card) || card.type === "form" ? pickedIds(card, answer) : [];
  return text ? { kind: "picks", ids, text } : { kind: "picks", ids };
}

/** Moves an option of a ranking to a place given by its index. */
export function movePick(ids: readonly string[], id: string, to: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const next = ids.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
  return next;
}

/** A ranking as a list: what has a number first, in order, then the rest as we asked it. */
export function rankList(card: Card, answer: Answer | undefined): string[] {
  const ranked = pickedIds(card, answer);
  return [...ranked, ...card.options.map((o) => o.id).filter((id) => !ranked.includes(id))];
}

/** Puts the options of a ranking in a new order; the person's own words stay. */
export function withRank(answer: Answer | undefined, ids: string[]): Answer {
  const text = answer?.kind === "picks" ? answer.text : undefined;
  return { kind: "picks", ids, ...(text ? { text } : {}) };
}

/**
 * Taps an example of an open question: it goes into the empty field, or takes the place of another
 * example. Words the person wrote themselves are kept in front of it. A second tap takes it out again.
 */
export function withExample(card: Card, answer: Answer | undefined, example: string): Answer {
  const now = ownWords(answer).trim();
  if (now === example) return { kind: "text", text: "" };
  if (!now || card.examples?.includes(now)) return { kind: "text", text: example };
  return { kind: "text", text: `${now} ${example}` };
}

/** The options "You decide" comes to: the ones named in the words that say what we would take. */
export function usualIds(card: Card): string[] {
  const said = card.decideAs?.toLowerCase() ?? "";
  const letter = /[\p{L}\p{N}]/u;
  return card.options
    .filter((o) => {
      const at = said.indexOf(o.label.toLowerCase());
      return at >= 0 && !letter.test(said[at - 1] ?? "") && !letter.test(said[at + o.label.length] ?? "");
    })
    .map((o) => o.id);
}

/** The same in words: the options by their names, with a dot between them, and what we would add. */
export const usualText = (card: Card): string | null =>
  card.decideAs
    ? card.options.reduce(
        (text, o) => text.replace(`${o.label}, `, () => `${o.label}${BETWEEN}`),
        card.decideAs,
      )
    : null;

/** Only what we would add to the options: for where those are marked in the list. */
export function usualExtra(card: Card): string {
  const names = card.options.map((o) => o.label).sort((a, b) => b.length - a.length);
  const rest = names.reduce((text, name) => text.replace(name, ""), card.decideAs ?? "");
  return rest.replace(/^[\s,;.]+/, "").replace(/([,;])(\s*[,;])+/g, "$1");
}

/** One field of a form. */
export function withField(answer: Answer | undefined, id: string, value: string): Answer {
  return { kind: "fields", values: { ...(answer?.kind === "fields" ? answer.values : {}), [id]: value } };
}

/** The answers of a group as they are sent: a blank one is a skip, or ours to decide. */
export function answersToSend(
  batch: Batch,
  drafts: Readonly<Record<string, Answer>>,
  decideRest: boolean,
): Record<string, Answer> {
  return Object.fromEntries(
    cardsOf(batch).map((card) => {
      // "Decide the rest" leaves an untouched feature card to us; "Send" takes it as it is shown
      const answer = decideRest ? drafts[card.id] : standing(card, drafts[card.id]);
      return [card.id, answer && isAnswered(answer) ? answer : { kind: decideRest ? "decide" : "skip" }];
    }),
  );
}

/**
 * How many questions "Decide the rest" leaves to us: the blank ones of this group, and the ones still to
 * come (null when we cannot say how many).
 */
export function leftToUs(
  batch: Batch,
  drafts: Readonly<Record<string, Answer>>,
  progress: Progress,
): { here: number; later: number | null } {
  const cards = cardsOf(batch);
  const here = cards.filter((c) => !isAnswered(drafts[c.id])).length;
  if (batch.closing) return { here, later: 0 };
  if (progress.about === null) return { here, later: null };
  return { here, later: Math.max(0, progress.about - progress.answered - cards.length) };
}

/**
 * Stands between the parts of one answer. Each part is a line of its own with a capital, and a name in it
 * ("Hindi", "WhatsApp") may not lose that, so they are set apart instead of being put into a sentence. The
 * dot stays with the part before it: no line begins with one.
 */
export const BETWEEN = "\u00a0· ";

/** The same for a text that may be cut short: held on both sides, so no "·" stands before the "…". */
export const heldTogether = (text: string): string => text.replaceAll(BETWEEN, "\u00a0·\u00a0");

/** An answer in plain words, as the conversation and the Brief show it. */
export function answerText(card: Card, answer: Answer | undefined): string {
  if (!answer) return "Not answered yet";
  switch (answer.kind) {
    case "decide":
      return card.decideAs ? card.decideAs : "You decide";
    case "skip":
      return "Skipped";
    case "text":
      return answer.text.trim();
    case "choices":
      return choicesText(card, answer);
    case "fields":
      return (card.fields ?? [])
        .map((f) => ({ label: f.label, value: answer.values[f.id]?.trim() }))
        .filter((f) => f.value)
        .map((f) => `${f.label}: ${f.value}`)
        .join(BETWEEN);
    case "picks": {
      const labels = pickedIds(card, answer).map((id) => card.options.find((o) => o.id === id)?.label ?? id);
      const text = answer.text?.trim();
      if (text) labels.push(text);
      return labels.length > 0 ? labels.join(BETWEEN) : "Skipped";
    }
  }
}

/** What is chosen beforehand on a feature card: the usual ones are ticked, the others are "no". */
export const beforehand = (card: Card): Record<string, FeatureChoice> =>
  Object.fromEntries(card.options.map((o) => [o.id, o.choice ?? "no"]));

/** Every line with its choice: what the person changed over what stood there. */
export function choicesOf(card: Card, answer: Answer | undefined): Record<string, FeatureChoice> {
  return { ...beforehand(card), ...(answer?.kind === "choices" ? answer.choices : {}) };
}

export function withChoice(
  card: Card,
  answer: Answer | undefined,
  id: string,
  choice: FeatureChoice,
): Answer {
  const text = answer?.kind === "choices" ? answer.text : undefined;
  return {
    kind: "choices",
    choices: { ...choicesOf(card, answer), [id]: choice },
    ...(text ? { text } : {}),
  };
}

/**
 * The answer a question has without being touched: a feature card comes filled in, so going on takes it as
 * it stands. Every other question is blank until someone answers it.
 */
export const standing = (card: Card, answer: Answer | undefined): Answer | undefined =>
  answer ?? (card.type === "features" ? { kind: "choices", choices: beforehand(card) } : undefined);

/** "8 in the first version, 2 later, 3 left out" */
function choicesText(card: Card, answer: Extract<Answer, { kind: "choices" }>): string {
  const all = Object.values(choicesOf(card, answer));
  const of = (c: FeatureChoice) => all.filter((x) => x === c).length;
  const parts = [`${of("first")} in the first version`];
  if (of("later") > 0) parts.push(`${of("later")} later`);
  if (of("no") > 0) parts.push(`${of("no")} left out`);
  const text = answer.text?.trim();
  return [parts.join(", "), ...(text ? [text] : [])].join(BETWEEN);
}

/** Two answers that say the same thing. */
export function sameAnswer(a: Answer | undefined, b: Answer | undefined): boolean {
  if (!a || !b || a.kind !== b.kind) return a === b;
  if (a.kind === "picks" && b.kind === "picks") {
    return a.ids.join("|") === b.ids.join("|") && (a.text ?? "").trim() === (b.text ?? "").trim();
  }
  if (a.kind === "text" && b.kind === "text") return a.text.trim() === b.text.trim();
  if (a.kind === "choices" && b.kind === "choices")
    return (
      JSON.stringify(Object.entries(a.choices).sort()) === JSON.stringify(Object.entries(b.choices).sort()) &&
      (a.text ?? "").trim() === (b.text ?? "").trim()
    );
  if (a.kind === "fields" && b.kind === "fields")
    return JSON.stringify(a.values) === JSON.stringify(b.values);
  return true;
}
