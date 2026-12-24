import type { LookChoice, LookColour, Offer, OpenPoint, SecondYes } from "../second-yes";
import { AGENTS } from "./http";
import { capital, type Json, number, object, rows, text, texts } from "./json";

/*
 * The page of the second yes as Spec sends it (GET /spec/runs/{run}/views/looks), in the website's words.
 * Pure: answer in, page out. What has not the expected shape is left out.
 */

const HOLES_AT_MOST = 6;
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
    // Spec groups them and words them for a person; a handful is enough on the page
    holes: rows(v.holes)
      .map((h) => text(h.text))
      .filter(Boolean)
      .slice(0, HOLES_AT_MOST),
    researchNote: text(v.research_note),
    practice: text(v.label) === "MOCK",
  };
}
