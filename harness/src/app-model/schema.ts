/** Zod shapes of one screen and of the whole app model (design 2.5). Strict: an unknown key is an error. */
import { z } from 'zod';
import {
  appFacts, assetRecord, callRecord, componentRecord, demoRecipe, demoRow, fieldType, groupRecord, journeyRecord, lookRecord,
  messageRecord, phoneRecord, roleRecord, ruleRecord, sharedRecord, thingRecord, wordRecord,
} from './schema-records.ts';

const s = z.string();
const list = z.array(z.string());
const by = z.string().min(1);
const rec = <T extends z.ZodType>(value: T) => z.record(z.string(), value);

export const partRecord = z.strictObject({
  what: s, says: s, word: s, sources: list, format: s, missing: s, longest: s, modes: list, in_place_of: s, rules: list, by,
});
export const inputRecord = z.strictObject({
  label: s, word: s, what: s, type: s, required: z.boolean(), limits: s, starts_as: s, when_wrong: s, kept: s, writes: s, by,
});
export const failureRecord = z.strictObject({ code: s, mode: s, kept: s, says: s, next: s, leads_to: s });
export const actionRecord = z.strictObject({
  label: s, word: s, does: s, stands: s, works_when: z.array(z.strictObject({ condition: s, says_otherwise: s })), call: s,
  sends: rec(s), never: list, second_press: s, locked: s, danger: s, changes: s, says: s, leads_to: s,
  other_ways: z.array(z.strictObject({ leads_to: s, when: s, hands_over: rec(s) })), hands_over: rec(s), back_from_there: s,
  reloads: list, empties: list, failures: rec(failureRecord), no_internet: s, answer_lost: s, others_see: s, by,
});
export const momentRecord = z.strictObject({ moment: s, happens: s, says: s, can_do: s, question: s, leads_to: s });
export const modeRecord = z.strictObject({ when: s });
export const zoneRecord = z.strictObject({
  name: s, from_percent: z.number(), to_percent: z.number(), stays: z.boolean(), parts: list, components: list,
});
export const layoutRecord = z.strictObject({
  name: s, idea: s, recommended: z.boolean(), leads: s, grouping: s, action_place: s, zones: z.array(zoneRecord), bar: s, thumb: s,
  moves: z.array(z.strictObject({ what: s, why: s, without_motion: s })), moments: z.array(z.strictObject({ moment: s, looks: s })),
  small_phone: s, large_text: s, same_in_all: list, remembered_for: s, good_when: s.optional(), weak_when: s.optional(),
});
export const testLine = z.strictObject({ given: s, when: s, then: s, rules: list, replaced_by: s.optional() });
export const needRecord = z.strictObject({ name: s, type: fieldType, means: s, required: z.boolean() });

export const screenModel = z.strictObject({
  id: s, name: s, title: s, path: s.startsWith('/'), group: s, family: s, kind: s, main: z.boolean(), job: s, first_question: s,
  needs: z.array(needRecord), who: list, sign_in: z.enum(['needed', 'not_needed', 'either']), not_allowed: s, when_missing: s,
  back: s, after_leaving: s, opened_from: list, from_outside: list, works_on: list, modes: rec(modeRecord), parts: rec(partRecord),
  inputs: rec(inputRecord), actions: rec(actionRecord), moments: rec(momentRecord),
  order: z.strictObject({ parts: list, inputs: list, actions: list }), handover: list, reader_order: list, for_everybody: list,
  rules: list, layouts: rec(layoutRecord), layout: s, layout_why: s.optional(), tests: rec(testLine), still_open: list, by,
});

export const modelSchema = z.strictObject({
  model_schema: z.literal('agent5.app.v1'), model_version: z.number().int().min(1), shape_version: z.number().int().min(1).optional(),
  source: z.strictObject({ book_schema: s, book_hash: s, label: s }), app: appFacts, roles: rec(roleRecord), groups: rec(groupRecord),
  journeys: rec(journeyRecord), things: rec(thingRecord), calls: rec(callRecord), shared: rec(sharedRecord), rules: rec(ruleRecord),
  messages: rec(messageRecord), phone: rec(phoneRecord), everywhere: rec(z.strictObject({ topic: s, text: s })),
  words: rec(rec(wordRecord)), look: lookRecord, components: rec(componentRecord),
  demo: z.strictObject({ rows: z.array(demoRow), recipes: rec(demoRecipe) }), assets: rec(assetRecord), screens: rec(screenModel),
  examples: list, hard_screen: s.nullable(), removed: list,
});
/** app.json is the model without its screens; each screen has its own file. */
export const appFileSchema = modelSchema.omit({ screens: true });
