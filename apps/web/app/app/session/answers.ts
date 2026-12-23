import type { Answer, Batch, Card } from "./types";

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
  answer?.kind === "picks" ? (answer.text ?? "") : answer?.kind === "text" ? answer.text : "";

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
  if (card.options.length === 0) return { kind: "text", text };
  const ids = allowsMany(card) || card.type === "form" ? pickedIds(card, answer) : [];
  return text ? { kind: "picks", ids, text } : { kind: "picks", ids };
}

/** Moves an option of a ranking up (-1) or down (+1), or to a place given by its index. */
export function movePick(ids: readonly string[], id: string, to: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const next = ids.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
  return next;
}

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
    case "fields":
      return (card.fields ?? [])
        .map((f) => ({ label: f.label, value: answer.values[f.id]?.trim() }))
        .filter((f) => f.value)
        .map((f) => `${f.label}: ${f.value}`)
        .join(", ");
    case "picks": {
      const labels = pickedIds(card, answer).map((id) => card.options.find((o) => o.id === id)?.label ?? id);
      const text = answer.text?.trim();
      if (text) labels.push(text);
      return labels.length > 0 ? labels.join(", ") : "Skipped";
    }
  }
}

/** Two answers that say the same thing. */
export function sameAnswer(a: Answer | undefined, b: Answer | undefined): boolean {
  if (!a || !b || a.kind !== b.kind) return a === b;
  if (a.kind === "picks" && b.kind === "picks") {
    return a.ids.join("|") === b.ids.join("|") && (a.text ?? "").trim() === (b.text ?? "").trim();
  }
  if (a.kind === "text" && b.kind === "text") return a.text.trim() === b.text.trim();
  if (a.kind === "fields" && b.kind === "fields")
    return JSON.stringify(a.values) === JSON.stringify(b.values);
  return true;
}
