/** The plain rules of the feature card: what it is set to, and how one change is made. No React here. */
import type { Answer, Card, CardOption, Decision } from "./types";

export const DECISIONS: readonly { id: Decision; label: string; short: string }[] = [
  { id: "first", label: "First version", short: "First" },
  { id: "later", label: "Later", short: "Later" },
  { id: "no", label: "No", short: "No" },
];

/** What the card stands at before anybody touches it. */
export const preset = (card: Card): Record<string, Decision> =>
  Object.fromEntries(card.options.map((o) => [o.id, o.decision ?? "first"]));

/** The answer as it stands: the person's, or else what the card is set to. */
export function featureAnswer(card: Card, answer: Answer | undefined): Extract<Answer, { kind: "features" }> {
  return answer?.kind === "features"
    ? { ...answer, choices: { ...preset(card), ...answer.choices } }
    : { kind: "features", choices: preset(card) };
}

export function withDecision(card: Card, answer: Answer | undefined, id: string, to: Decision): Answer {
  const now = featureAnswer(card, answer);
  return { ...now, choices: { ...now.choices, [id]: to } };
}

export function withFeatureWords(card: Card, answer: Answer | undefined, text: string): Answer {
  const { choices } = featureAnswer(card, answer);
  return { kind: "features", choices, ...(text ? { text } : {}) };
}

/** The features by group, in the order the card has them. */
export function featureGroups(card: Card): { id: string; options: CardOption[] }[] {
  const groups = new Map<string, CardOption[]>();
  for (const option of card.options) {
    const id = option.group ?? "";
    groups.set(id, [...(groups.get(id) ?? []), option]);
  }
  return [...groups].map(([id, options]) => ({ id, options }));
}

export function tally(choices: Record<string, Decision>): string {
  const n = (d: Decision) => Object.values(choices).filter((x) => x === d).length;
  return [
    `${n("first")} in the first version`,
    n("later") > 0 ? `${n("later")} later` : "",
    n("no") > 0 ? `${n("no")} not wanted` : "",
  ]
    .filter(Boolean)
    .join(", ");
}
