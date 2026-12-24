import { answerText, choicesOf, usualIds } from "../answers";
import type { Answer, AnswerRecord, Card, CardGroup, CardOption, CardType } from "../types";
import { plain, topicLabel, valueWords } from "./compass-words";
import { type Json, object, rows, text, texts } from "./json";
import { choiceOf, drawingOf, sketchOf } from "./looks";

/** A question of Compass: how the page asks it, and what is needed to answer it in Compass's own way. */
export interface Asked {
  card: Card;
  /** Compass's kind of question: it decides the shape of an answer. */
  kind: string;
  slots: string[];
  /** What it is about, by Compass's name. */
  topic: string;
}

const TYPES: Record<string, CardType> = {
  choose_one: "choose_one",
  // the older looks of Compass are words, there is nothing to draw
  look_signals: "choose_one",
  look: "look",
  features: "features",
  pick_many: "pick_many",
  priority: "rank",
  confirm: "confirm",
  upload_or_link: "file",
  open_prompt: "open",
};

const YES: CardOption[] = [
  { id: "yes", label: "Yes" },
  { id: "no", label: "No" },
];

const optionOf = (o: Json): CardOption => ({
  id: text(o.id),
  label: plain(o.label),
  ...(text(o.description) ? { description: plain(o.description) } : {}),
  ...(o.recommended === true ? { suggested: true } : {}),
  ...(o.recommended === true && text(o.reason) ? { reason: plain(o.reason) } : {}),
});

/** A line of the feature card and an option of a look card carry more than words. */
function richer(type: CardType, o: Json): CardOption {
  const base = optionOf(o);
  if (type === "features") {
    const choice = choiceOf(o.choice) ?? (o.ticked === true ? "first" : "no");
    return { ...base, choice, ...(text(o.group) ? { group: plain(o.group) } : {}) };
  }
  const drawing = drawingOf(o.look);
  return drawing ? { ...base, drawing } : base;
}

const LOOK_QUESTIONS = ["style", "colours", "main_screen", "liked_app"] as const;

export function askedCard(x: Json): Asked | null {
  const id = text(x.id);
  const question = plain(x.question);
  if (!id || !question) return null;
  const kind = text(x.type);
  const slots = texts(x.slots);
  const given = rows(x.options)
    .map((o) => richer(TYPES[kind] ?? "open", o))
    .filter((o) => o.id && o.label);
  const options = kind === "confirm" && given.length === 0 ? YES : given;
  // one field alone is a question like any other
  const form = kind === "quick_form" && slots.length > 1;
  const type = form ? "form" : (TYPES[kind] ?? (options.length > 0 ? "choose_one" : "open"));
  const free = x.must_confirm !== true;
  const decide = object(x.you_decide);
  // what Compass takes when it decides: the one it named, or else what it recommends
  const named = rows(x.options).filter((o) => o.id === decide.assumes);
  const taken = named.length > 0 ? named : rows(x.options).filter((o) => o.recommended === true);
  // a feature card says on every line what is chosen beforehand
  const decideAs = type === "features" ? "" : taken.map((o) => plain(o.label)).join(", ");
  const lookQuestion = LOOK_QUESTIONS.find((q) => q === x.look_question);
  const sketch = sketchOf(x.sketch);
  return {
    kind,
    slots,
    topic: texts(x.need_ids)[0] ?? slots[0] ?? id,
    card: {
      id,
      type,
      question,
      ...(text(x.why_we_ask) ? { why: plain(x.why_we_ask) } : {}),
      options,
      ...(texts(x.examples).length > 0 ? { examples: texts(x.examples).map(plain) } : {}),
      ...(form ? { fields: slots.map((s) => ({ id: s, label: topicLabel(s) })) } : {}),
      allowOther: object(x.custom_input).enabled !== false && given.length > 0,
      allowDecide: free && decide.enabled !== false,
      allowSkip: free && object(x.skip).enabled !== false,
      ...(decideAs ? { decideAs } : {}),
      ...(text(x.language) ? { language: text(x.language) } : {}),
      ...(lookQuestion ? { lookQuestion } : {}),
      ...(sketch ? { sketch } : {}),
      ...(x.can_show_others === true ? { canShowOthers: true } : {}),
    },
  };
}

/** The questions of a batch, by group; a group without a question is not there. */
export function askedGroups(batch: Json): { groups: CardGroup[]; asked: Asked[] } {
  const all: Asked[] = [];
  const groups = rows(batch.groups).flatMap((g, i): CardGroup[] => {
    const asked = rows(g.cards).flatMap((c) => askedCard(c) ?? []);
    if (asked.length === 0) return [];
    all.push(...asked);
    const title = plain(g.title) || topicLabel(asked[0]?.topic ?? "");
    // Compass's own numbers come again in every batch, and even inside one
    return [{ id: `${text(batch.batch_id)}.${i + 1}`, title, cards: asked.map((a) => a.card) }];
  });
  return { groups, asked: all };
}

/** An answer as Compass takes it. */
export interface CompassAnswer {
  action: "answer" | "skip" | "you_decide" | "none";
  value: unknown;
  custom_text: string | null;
}
const said = (value: unknown, words = ""): CompassAnswer => ({
  action: "answer",
  value,
  custom_text: words.trim() || null,
});

export function toCompass({ card, kind, slots }: Asked, answer: Answer | undefined): CompassAnswer {
  // the feature card always says every line, also those nobody touched
  if (card.type === "features" && answer?.kind === "choices")
    return said(choicesOf(card, answer), answer.text);
  switch (answer?.kind) {
    case "decide":
      return { action: "you_decide", value: null, custom_text: null };
    case "text": {
      const words = answer.text.trim();
      if (kind === "quick_form" && slots[0]) return said({ [slots[0]]: words });
      // on a question with options these are words of their own
      return card.options.length > 0 ? said(null, words) : said(words);
    }
    case "fields":
      return said(Object.fromEntries(Object.entries(answer.values).filter(([, v]) => v.trim())));
    case "picks": {
      const words = answer.text ?? "";
      if (card.options === YES) return answer.ids[0] === "yes" ? said("yes") : said(null, words || "No");
      if (answer.ids.length === 0) return said(null, words);
      const many = card.type === "pick_many" || card.type === "rank";
      return said(many ? answer.ids : answer.ids[0], words);
    }
    default:
      return { action: "skip", value: null, custom_text: null };
  }
}

/** "You decide" where Compass takes only an answer: the option it would pick, when we know which. */
export function decided({ card }: Asked): Answer | null {
  const ids = usualIds(card);
  return ids.length > 0 ? { kind: "picks", ids } : null;
}

const oneLine = (value: unknown): string => [valueWords(value)].flat().join(", ");

/** The other way round, from Compass's log: a refresh shows the answer as it was given. */
export function recordOf(asked: Asked, given: Json): AnswerRecord {
  const { card } = asked;
  const answer = answerIn(asked, given);
  const none = answer.kind === "picks" && answer.ids.length === 0 && !answer.text;
  return {
    cardId: card.id,
    answer,
    text: none ? "None of these" : answerText(card, answer),
    assumed: answer.kind === "decide",
  };
}

function answerIn({ card, kind }: Asked, given: Json): Answer {
  const { action = "answer", value } = given;
  const words = text(given.custom_text);
  if (action === "you_decide") return { kind: "decide" };
  if (action === "skip") return { kind: "skip" };
  if (card.type === "features") {
    const choices = Object.fromEntries(
      Object.entries(object(value)).flatMap(([id, v]) => {
        const choice = choiceOf(v);
        return choice ? [[id, choice] as const] : [];
      }),
    );
    return { kind: "choices", choices, ...(words ? { text: words } : {}) };
  }
  if (card.type === "form")
    return {
      kind: "fields",
      values: Object.fromEntries(Object.entries(object(value)).map(([k, v]) => [k, oneLine(v)])),
    };
  if (kind === "quick_form") return { kind: "text", text: words || oneLine(value) };
  if (card.options.length === 0) return { kind: "text", text: words || text(value) };
  if (card.options === YES && !text(value)) return { kind: "picks", ids: ["no"] };
  const ids = (Array.isArray(value) ? texts(value) : [text(value)]).filter((id) =>
    card.options.some((o) => o.id === id),
  );
  return { kind: "picks", ids, ...(words ? { text: words } : {}) };
}
