import { cardsOf } from "~/session/answers";
import type { BriefRow, ProjectState } from "~/session/types";

/** Where a line came from, in the person's own words when there are any. */
export interface Origin {
  /** The question that was asked, or all there is to say. */
  text: string;
  words?: string;
}

/** Answers "says who?" for every line of the Brief: their answer, their first message, or our reason. */
export function originsOf({
  batches,
  answers,
  idea,
}: Pick<ProjectState, "batches" | "answers" | "idea">): (row: BriefRow) => Origin {
  const cards = new Map(batches.flatMap(cardsOf).map((c) => [c.id, c]));
  return (row) => {
    if (row.missing) return { text: "You have not said this yet, and we did not want to guess." };
    const card = row.cardId ? cards.get(row.cardId) : undefined;
    const record = row.cardId ? answers[row.cardId] : undefined;
    switch (row.source) {
      case "you": {
        const words = row.quote ?? (record && !record.assumed ? record.text : undefined);
        if (words) return { text: card ? card.question : "You said", words };
        if (row.understoodId && idea) return { text: "Your first message", words: idea };
        return { text: "From what you told us." };
      }
      case "file":
        return row.quote
          ? { text: "Your file says", words: row.quote }
          : { text: "From a file you gave us." };
      case "assumed":
        return {
          text: card
            ? `You left this one to us: “${card.question}”`
            : "Nobody had said it, so we assumed it.",
        };
      case "typical":
        return { text: "You did not say, so this is the usual choice for apps like yours." };
      case "suggested":
        return { text: "You did not say. This is our suggestion." };
      case "researched":
        return { text: "From our research on the web." };
    }
  };
}
