/** Zod shapes of the app-wide records of the app model (design 2.5). They mirror contracts/app-model.ts field by field. */
import { z } from 'zod';

const s = z.string();
const list = z.array(z.string());
const by = z.string().min(1);
const whole = z.number().int();
const rec = <T extends z.ZodType>(value: T) => z.record(z.string(), value);

export const fieldType = z.enum([
  'id', 'text', 'long_text', 'whole_number', 'number', 'money', 'yes_no', 'date', 'moment', 'time',
  'choice', 'reference', 'picture', 'file', 'place', 'record', 'other',
]);

export const appFacts = z.strictObject({
  name: s, slug: s, scheme: s, languages: list, currency: s.nullable(), country: s.nullable(),
  story_day: s.regex(/^\d{4}-\d\d-\d\d$/), about: list,
});
export const roleRecord = z.strictObject({ name: s, who: list, first_screen: s.nullable(), main_places: list });
export const groupRecord = z.strictObject({ root: s, name: s, screens: list });
export const journeyRecord = z.strictObject({
  name: s, who: list, starts: s,
  steps: z.array(z.strictObject({ screen: s, action: s, does: s, hands_over: s, worries: s })),
  branches: z.array(z.strictObject({ id: s, at: z.number(), case: s, way_out: s, leads_to: s })),
  left_half_way: s, others_see: s, done_when: z.array(z.strictObject({ id: s, text: s })),
});
export const fieldRecord = z.strictObject({
  name: s, type: fieldType, book_type: s, required: z.boolean(), many: z.boolean(), choices: list, refers_to: s, unit: s,
  limits: s, means: s, written_by: s, seen_by: s, formula: s, example: s, fill: z.unknown().optional(), by,
});
export const thingState = z.strictObject({ name: s, label: s, means: s, start: z.boolean(), final: z.boolean() });
export const thingMove = z.strictObject({ id: s, from: s, to: s, who: s, by: s, others_see: s, message: s });
export const uniqueRule = z.strictObject({ fields: list, when: s.optional() });
export const onDelete = z.enum(['refuse', 'delete-too', 'clear', 'state', 'unknown']);
export const thingRecord = z.strictObject({
  id: s, label: s, means: s, whose: s, how_many: s, fields: rec(fieldRecord), field_order: list,
  states: z.array(thingState), moves: z.array(thingMove), unique: z.array(uniqueRule), on_delete: onDelete, screens: list, by,
});
export const callField = z.strictObject({
  type: fieldType, book_type: s, required: z.boolean(), many: z.boolean(), ref: s, of: s, means: s, with_error: s, choices: list,
});
export const callError = z.strictObject({ status: whole.min(400).max(599), when: s });
export const callRecord = z.strictObject({
  id: s, method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']), path: s.startsWith('/'), area: s, does: s,
  sign_in: z.boolean(), who: list, whose: s, in: rec(callField), in_order: list, out: rec(callField), out_order: list,
  errors: rec(callError), reloads: list, screens: list, second_call: s, all_or_nothing: s, paging: s,
  live: z.boolean(), live_text: s, writes: z.boolean(), repeat: z.enum(['none', 'key', 'state', 'delete']), key_field: s,
  time_limit_ms: whole.min(0), refresh_ms: whole.min(0), by,
});
export const sharedField = z.strictObject({ type: fieldType, many: z.boolean(), means: s, refers_to: s, choices: list });
export const sharedRecord = z.strictObject({
  id: s, means: s, fields: rec(sharedField), field_order: list, kept: s, kept_in: z.enum(['memory', 'phone', 'secure', 'fixed']),
  owner: z.enum(['user', 'phone']),
  empty_on: z.array(z.enum(['sign_out', 'other_user', 'account_deleted', 'screen_left', 'app_closed', 'call_ok'])),
  reload_on: z.array(z.enum(['app_open', 'online', 'foreground', 'every', 'call_ok'])),
  emptied_when: list, reload_after: list, written_by: list, read_by: list, by,
});
export const ruleRecord = z.strictObject({
  text: s, exceptions: s, figures: list, formula: s, inputs: rec(s), expected: s, example_text: s, screens: list, calls: list, people: list, by,
});
export const messageRecord = z.strictObject({
  when: s, to: list, to_whom: s, channel: s, text_key: s, text: s, opens: s, with_values: rec(s), switch: s, if_refused: s,
});
export const phoneRecord = z.strictObject({
  id: s, asked_when: s, asks_with: s, if_refused: s, iphone: s, android: s, expo_part: s, screens: list,
});
export const wordRecord = z.strictObject({ text: s, at: s, placeholders: list, by });
export const colourPair = z.strictObject({ light: s, dark: s, used_for: s });
export const fontRecord = z.strictObject({
  role: s, family: s, points: z.number(), weight: z.number(), line_height: z.number(), note: s,
  tracking: z.number().min(-0.08).max(0.3).optional(), caps: z.boolean().optional(),
});
export const motionStyle = z.strictObject({
  name: s, what: s, why: s, how_fast: s, duration_ms: z.number(), easing: z.enum(['ease-out', 'ease-in-out', 'spring', 'linear']), without_motion: s,
});
export const lookRecord = z.strictObject({
  chosen: z.number(), name: s, idea: s, colours: rec(colourPair), fonts: z.array(fontRecord), corner: z.number(), spacing: z.number(),
  spacing_text: s, shapes: s, depth: s, icons: s, pictures: s, touch_feedback: s, sound: s, motion: z.array(motionStyle),
  parts: rec(z.strictObject({ looks: s, states: s })), spoilers: z.array(z.strictObject({ would_spoil: s, better: s })),
  patterns: rec(z.strictObject({ topic: s, name: s, how: s })),
  character: z.strictObject({ in_short: s, must_hold: list, must_not: list }),
  navigation: z.strictObject({ kind: z.enum(['bottom-bar', 'side-menu', 'hub', 'none']), places: rec(list), bar_on: list }),
  chosen_assets: list, by,
  elevation: z.enum(['flat', 'line', 'soft', 'lifted', 'hard', 'glow']).optional(),
  button_corner: z.number().int().min(0).max(999).optional(),
  page_motion: z.enum(['slide', 'rise', 'fade', 'zoom']).optional(),
  top: z.strictObject({
    style: z.enum(['band', 'plain']), pattern: z.enum(['none', 'checks', 'stripes', 'tiles', 'dots', 'grid', 'waves', 'rays']).optional(),
    strength: z.number().min(0).max(0.4).optional(), round: z.boolean().optional(),
  }).optional(),
  app_icon: z.string().regex(/^[a-z0-9-]+$/).optional(),
  bar: z.strictObject({ form: z.enum(['strip', 'floating']), mark: z.enum(['line', 'pill']) }).optional(),
});
export const componentRecord = z.strictObject({ id: s, job: s, holds: s, states: list, used_on: list, reader: s, by });
export const demoSet = z.enum(['typical', 'full', 'broken']);
export const demoRow = z.strictObject({ thing: s, set: demoSet, values: z.record(z.string(), z.unknown()) });
export const demoRecipe = z.strictObject({ more: s, empty: s });
export const assetRecord = z.strictObject({
  file: s, kind: z.enum(['lottie', 'sound', 'icon', 'illustration', 'font', 'logo', 'photo']), title: s, source: s, licence: s,
  may_ship: z.literal('yes'), sha256: s,
});
