/** The shape of agent 3's records.json (spec.book.v1). Strict about types; extra keys are kept and reported (design 2.3). */
import { z } from 'zod';

const s = z.string();
const n = z.number();
const b = z.boolean();
const list = z.array(s);
const rec = <T extends z.ZodRawShape>(shape: T) => z.looseObject(shape);

const line = rec({ id: s, text: s, topic: s });
const field = rec({
  id: s, name: s, type: s, means: s, required: b, many: b, choices: list, refers_to: s, unit: s, limits: s,
  written_by: s, seen_by: s, formula: s, example: s,
});
const thing = rec({
  id: s, name: s, label: s, means: s, how_many: s, whose: s, screens: list, fields: z.array(field),
  states: z.array(rec({ id: s, name: s, label: s, means: s, start: b, final: b })),
  moves: z.array(rec({ id: s, frm: s, to: s, who: s, by: s, others_see: s, message: s })),
});
const route = rec({
  id: s, name: s, path: s, needs: z.array(rec({ name: s, type: s, means: s, required: b })), works_on: list, who: list,
  sign_in: z.enum(['needed', 'not_needed', 'either']), not_allowed: s, when_missing: s, back: s, after_leaving: s,
  opened_from: list, from_outside: list, main_place: n, main_for: list,
});
const shared = rec({
  id: s, name: s, means: s, kept: s, written_by: list, read_by: list, emptied_when: list, reload_after: list,
  fields: z.array(rec({ name: s, type: s, many: b, means: s, refers_to: s, choices: list })),
});
const value = rec({ name: s, type: s, many: b, required: b, ref: s, means: s, of: s, with_error: s });
const operation = rec({
  id: s, name: s, method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']), path: s, does: s, sign_in: b, who: list,
  whose: s, ins: z.array(value), outs: z.array(value), errors: z.array(rec({ code: s, when: s, status: n })),
  second_call: s, all_or_nothing: s, paging: s, live: s, reloads: list, screens: list,
});
const rule = rec({
  id: s, text: s, exceptions: s, figures: list, screens: list, operations: list, people: list,
  example: rec({ formula: s, inputs: list, expected: s, text: s }),
});
const message = rec({
  id: s, when: s, to: list, to_whom: s, channel: s, text_key: s, text: s, opens: s, with_values: list, switch: s, if_refused: s,
});
const phone = rec({
  id: s, ability: s, asked_when: s, asks_with: s, if_refused: s, iphone: s, android: s, expo_part: s, screens: list,
});
const journey = rec({
  id: s, name: s, who: list, starts: s, left_half_way: s, others_see: s, done_when: z.array(line),
  steps: z.array(rec({ screen: s, action: s, does: s, hands_over: s, worries: s })),
  branches: z.array(rec({ id: s, at: n, case: s, way_out: s, leads_to: s })),
});
const brief = rec({ id: s, name: s, main: b, kind: s, family: s, rules: list });
const failure = rec({ id: s, code: s, mode: s, kept: s, says: s, next: s, leads_to: s });
const action = rec({
  id: s, label: s, does: s, stands: s, works_when: z.array(rec({ condition: s, says_otherwise: s })), operation: s,
  sends: z.array(rec({ name: s, comes_from: s })), never: list, second_press: s, locked: s, danger: s, changes: s, says: s,
  leads_to: s, hands_over: list, back_from_there: s, reloads: list, empties: list, failures: z.array(failure),
  no_internet: s, answer_lost: s, others_see: s,
  other_ways: z.array(rec({ leads_to: s, when: s, hands_over: list })),
});
const works = rec({
  id: s, job: s, first_question: s, kind: s, main: b, modes: z.array(rec({ name: s, when: s })),
  parts: z.array(rec({
    id: s, what: s, says: s, sources: list, format: s, missing: s, longest: s, modes: list, in_place_of: s, rules: list,
  })),
  inputs: z.array(rec({
    id: s, label: s, what: s, type: s, required: b, limits: s, starts_as: s, when_wrong: s, kept: s, writes: s,
  })),
  actions: z.array(action),
  moments: z.array(rec({ id: s, moment: s, happens: s, says: s, can_do: s, question: s, leads_to: s })),
  rules: list, handover: z.array(line), reader_order: list, for_everybody: z.array(line),
  tests: z.array(rec({ id: s, given: s, when: s, then: s, rules: list })), still_open: list,
});
const layout = rec({
  id: s, name: s, idea: s, recommended: b, leads: s, grouping: s, action_place: s, bar: s, thumb: s,
  zones: z.array(rec({
    name: s, from_percent: n, to_percent: n, stays: b, parts: z.array(rec({ part: s, component: s, place: s })),
  })),
  moves: z.array(rec({ what: s, why: s, without_motion: s })), moments: z.array(rec({ moment: s, looks: s })),
  small_phone: s, large_text: s, remembered_for: s, good_when: s.optional(), weak_when: s.optional(),
});
const look = rec({
  number: n, name: s, idea: s, recommended: b,
  colours: z.array(rec({ role: s, light: s, dark: s, used_for: s })),
  own_colours: z.array(rec({ name: s, light: s, dark: s, letters_light: s, letters_dark: s, used_for: s })),
  fonts: z.array(rec({
    name: s, uses: z.array(rec({ role: s, family: s, points: n, weight: n, line_height: n, note: s })),
  })),
  shapes: s, corner_points: n, spacing: s, spacing_points: n, depth: s, icons: s, pictures: s, touch_feedback: s, sound: s,
  motion: z.array(rec({ what: s, why: s, how_fast: s, without_motion: s })),
  parts: z.array(rec({ component: s, looks: s, states: s })),
  spoilers: z.array(rec({ would_spoil: s, better: s })), patterns: list,
});
const anyRows = z.array(z.looseObject({}));

export const bookSchema = rec({
  schema: z.literal('spec.book.v1'),
  meta: rec({
    name: s, language: s, languages: list, size: s, research: s, only: list, label: s, chosen_look: n, look_chosen_by: s,
  }),
  lines: anyRows, not_needed: anyRows, refused: anyRows, decisions: anyRows, names: anyRows, name_requests: anyRows,
  ideas: anyRows, research: anyRows, page: z.looseObject({}),
  app: z.array(line),
  people: z.array(rec({ id: s, name: s, first_screen: s, main_places: list, lines: z.array(line) })),
  open_points: z.array(rec({ id: s, question: s, options: z.array(rec({ text: s })), answer: s })),
  offers: z.array(rec({ id: s, title: s, taken: b.nullable() })),
  things: z.array(thing), routes: z.array(route), shared: z.array(shared), operations: z.array(operation),
  rules: z.array(rule), everywhere: z.array(line), phone: z.array(phone), messages: z.array(message),
  paths: z.array(journey), briefs: z.array(brief), works: z.array(works),
  pretend: z.array(rec({ thing: s, set: z.enum(['typical', 'full', 'broken']), values: z.record(s, z.unknown()) })),
  recipes: z.array(rec({ thing: s, more: s, empty: s })),
  character: rec({ in_short: s, must_hold: list, must_not: list }),
  looks: z.array(look), patterns: z.array(rec({ id: s, topic: s, name: s, how: s, for_looks: z.array(n) })),
  components: z.array(rec({ id: s, name: s, job: s, holds: s, states: list, used_on: list, reader: s })),
  screen_looks: z.array(rec({ id: s, layouts: z.array(layout), same_in_all: list })),
  words: z.array(rec({ key: s, language: s, text: s, where: s })),
  flags: z.array(rec({ id: s, code: s, where: s, text: s })),
});
export type Book = z.infer<typeof bookSchema>;
export type BookRoute = Book['routes'][number];
export type BookWorks = Book['works'][number];
export type BookAction = BookWorks['actions'][number];
export type BookCall = Book['operations'][number];
export type BookLook = Book['looks'][number];

/** Top-level keys this version does not know: listed as info, never an error. */
export function unknownKeys(raw: Record<string, unknown>): string[] {
  return Object.keys(raw).filter((key) => !(key in bookSchema.shape)).sort();
}
