import type { LookChoice, LookColour, Offer, OpenPoint, SecondYes } from "../second-yes";
import type { ChangeCost } from "../types";
import { AGENTS } from "./http";
import { capital, type Json, number, object, rows, text, texts } from "./json";

/*
 * The page of the second yes as Spec sends it (GET /spec/runs/{run}/views/looks), in the website's words.
 * Pure: answer in, page out. What has not the expected shape is left out.
 */

const HEX = /^#[0-9a-f]{6}$/i;
/** Spec's address of a drawing. Only this shape is ever put into an image. */
const DRAWING = /^\/api\/runs\/(run_[0-9A-Za-z]{1,40})\/drawings\/(SCR-\d+\.[A-Z]\.svg)\?look=([1-3])$/;

const addressOf = (given: string): string => {
  const [, run, name, look] = DRAWING.exec(given) ?? [];
  return run ? `${AGENTS}/spec/runs/${run}/drawings/${name}?look=${look}` : "";
};

const colourOf = (c: Json): LookColour[] => {
  const [light, dark] = [text(c.light), text(c.dark)];
  if (!HEX.test(light)) return [];
  return [{ role: text(c.role), light, dark: HEX.test(dark) ? dark : light, yours: c.yours === true }];
};

const lookOf = (l: Json): LookChoice[] => {
  const n = number(l.number);
  if (n === null || n < 1) return [];
  const name = text(l.name) || `Look ${n}`;
  const sentence = text(l.sentence) || text(l.idea);
  return [
    {
      number: n,
      name,
      // the name stands above the sentence already
      sentence: sentence.startsWith(`${name}: `) ? capital(sentence.slice(name.length + 2)) : sentence,
      colours: rows(l.colours).flatMap(colourOf),
      letters: [...new Set(rows(l.typefaces).flatMap((t) => texts(t.families)))].map((f) =>
        f === "system" ? "The phone's own letters" : f,
      ),
      drawing: addressOf(text(l.drawing)),
    },
  ];
};

const offerOf = (o: Json): Offer[] =>
  text(o.id) && text(o.title)
    ? [
        {
          id: text(o.id),
          title: capital(text(o.title)),
          what: text(o.what),
          why: text(o.why),
          costs: text(o.costs),
          taken: o.taken === true,
        },
      ]
    : [];

const pointOf = (p: Json): OpenPoint[] =>
  text(p.id) && text(p.question)
    ? [
        {
          id: text(p.id),
          question: text(p.question),
          // the ready answer is offered once
          options: rows(p.options)
            .filter((o) => text(o.text) && text(o.text).toLowerCase() !== text(p.stand_in).toLowerCase())
            .map((o) => ({ text: text(o.text), changes: text(o.changes) })),
          standIn: text(p.stand_in),
        },
      ]
    : [];

const usd = (micros: number, round: (cents: number) => number) =>
  `USD ${(round(Math.max(0, micros) / 10_000) / 100).toFixed(2)}`;

/** Why Spec does not start a change, when it is about money or its keys; "" for every other reason. */
export function whyNoChange(error: Json): string {
  const [high, left] = [number(error.high_micros), number(error.remaining_micros)];
  switch (text(error.code)) {
    case "refused_estimate":
      return high === null || left === null
        ? "This change could cost more than what is left for this plan. You can still approve the plan as it is."
        : `This change could cost up to ${usd(high, Math.ceil)}, but only ${usd(left, Math.floor)} is left for this plan. Choose less at once, or approve the plan as it is.`;
    case "budget_blocked":
      return "The spending limit is reached, so nothing can be written again. You can still approve the plan as it is.";
    case "not_ready":
      return "Mobigen cannot write at this moment. You can still approve the plan as it is.";
  }
  return "";
}

const UNCOUNTED =
  "What writing your plan costs could not be counted just now. Shall I write it all the same?";

/** The sentence the person says yes to before the plan is written; "" when writing it costs nothing. */
export function askToWrite(answer: unknown): string {
  const a = object(answer);
  if (a.live === false) return "";
  const [low, high] = [number(a.low_micros), number(a.high_micros)];
  const [from, to] = [number(a.minutes_low), number(a.minutes_high)];
  if (low === null || high === null || from === null || to === null) return UNCOUNTED;
  const calls = number(a.calls);
  const size = calls ? `about ${calls} AI calls, ` : "";
  const money = `${usd(low, Math.ceil)} to ${usd(high, Math.ceil)}`;
  return `Writing your plan takes ${size}${money} and ${from} to ${to} minutes. Shall I write it?`;
}

/** What Spec says a change would cost (POST .../changes/preview). Null: nothing, or it did not say. */
export function costOf(answer: unknown): ChangeCost | null {
  const a = object(answer);
  const estimate = object(a.estimate);
  const [low, high] = [number(estimate.low_micros), number(estimate.high_micros)];
  const left = number(a.remaining_micros);
  if (a.mode !== "live" || low === null || high === null || left === null) return null;
  const why = whyNoChange(object(object(a.live).blocked));
  if (why) return { fits: false, text: why };
  return {
    fits: true,
    text: `This costs ${usd(low, Math.ceil)} to ${usd(high, Math.ceil)}. ${usd(left, Math.floor)} is left for this plan.`,
  };
}

/** Null when the answer is not such a page at all. */
export function secondYesOf(view: unknown): SecondYes | null {
  const v = object(view);
  if (!Array.isArray(v.looks)) return null;
  return {
    looks: rows(v.looks).flatMap(lookOf),
    suggested: number(v.recommended_look) ?? 0,
    picked: number(v.chosen_look) || (number(v.picked_look) ?? 0),
    mainScreen: text(object(v.main_screen).name),
    inShort: text(v.in_short),
    willBeBuilt: texts(v.will_be_built),
    differs: texts(v.differs),
    offers: rows(v.offers).flatMap(offerOf),
    points: rows(v.open_points).flatMap(pointOf),
    answered: rows(v.answered)
      .filter((a) => text(a.id) && text(a.answer))
      .map((a) => ({ id: text(a.id), question: text(a.question), answer: text(a.answer) })),
    // Spec groups them and words them for a person. None is left out: the page folds a long list
    holes: rows(v.holes)
      .map((h) => text(h.text))
      .filter(Boolean),
    secondRead: texts(v.second_read),
    researchNote: text(v.research_note),
    practice: text(v.label) === "MOCK",
  };
}
