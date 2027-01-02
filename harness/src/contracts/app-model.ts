/**
 * The app model: the one working description of the app being built (design 2.5).
 * On disk: `shared/model/app.json` and `shared/model/screens/<SCR-ID>.json`. In memory: one object.
 * Records with an ID are objects keyed by that ID. `order` lists hold the reading order.
 */

export type By = string; // 'book' | 'harness' | 'art-director' | 'chg_…' | 'flt_…'

export interface AppModel {
  model_schema: 'agent5.app.v1';
  model_version: number;
  shape_version?: number; // rises by one when stored data changes shape; absent means 1
  source: { book_schema: string; book_hash: string; label: string };
  app: AppFacts;
  roles: Record<string, RoleRecord>; // ROL-001
  groups: Record<string, GroupRecord>; // G1, G2 …
  journeys: Record<string, JourneyRecord>; // FLW-001
  things: Record<string, ThingRecord>; // by name: Task
  calls: Record<string, CallRecord>; // by name: markTaskDone
  shared: Record<string, SharedRecord>; // by name: task_draft
  rules: Record<string, RuleRecord>; // RUL-001
  messages: Record<string, MessageRecord>; // MSG-001
  phone: Record<string, PhoneRecord>; // by ability: push_remote
  everywhere: Record<string, { topic: string; text: string }>; // EVW.failed
  words: Record<string, Record<string, WordRecord>>; // language -> key -> word
  look: LookRecord;
  components: Record<string, ComponentRecord>; // by name: MainButton
  demo: { rows: DemoRow[]; recipes: Record<string, { more: string; empty: string }> };
  assets: Record<string, AssetRecord>; // ast_…
  screens: Record<string, ScreenModel>; // SCR-006
  examples: string[]; // the 2 or 3 example screens, in order
  hard_screen: string | null; // the first screen built alone
  removed: string[];
}

export interface AppFacts {
  name: string;
  slug: string;
  scheme: string;
  languages: string[]; // the first one is the main one
  currency: string | null; // ISO 4217
  country: string | null;
  story_day: string; // YYYY-MM-DD: "today" of the demo rows
  about: string[]; // the book's app lines, plain text
}

export interface RoleRecord {
  name: string;
  who: string[];
  first_screen: string | null;
  main_places: string[]; // screen IDs, in bar order
}

export interface GroupRecord { root: string; name: string; screens: string[] }

export interface JourneyRecord {
  name: string;
  who: string[];
  starts: string;
  steps: { screen: string; action: string; does: string; hands_over: string; worries: string }[];
  branches: { id: string; at: number; case: string; way_out: string; leads_to: string }[];
  left_half_way: string;
  others_see: string;
  done_when: { id: string; text: string }[];
}

export type FieldType =
  | 'id' | 'text' | 'long_text' | 'whole_number' | 'number' | 'money' | 'yes_no' | 'date' | 'moment' | 'time'
  | 'choice' | 'reference' | 'picture' | 'file' | 'place' | 'record' | 'other';

export interface FieldRecord {
  name: string;
  type: FieldType;
  book_type: string; // the book's own word for the type
  required: boolean;
  many: boolean;
  choices: string[];
  refers_to: string; // thing name, or ''
  unit: string;
  limits: string;
  means: string;
  written_by: string;
  seen_by: string;
  formula: string;
  example: string;
  fill?: unknown; // what rows saved before this field get; only of a field that was added later
  by: By;
}

export interface ThingRecord {
  id: string; // ENT-003
  label: string;
  means: string;
  whose: string;
  how_many: string;
  fields: Record<string, FieldRecord>;
  field_order: string[];
  states: { name: string; label: string; means: string; start: boolean; final: boolean }[];
  moves: { id: string; from: string; to: string; who: string; by: string; others_see: string; message: string }[];
  unique: { fields: string[]; when?: string }[]; // store facts; code or the rules worker fills them
  on_delete: 'refuse' | 'delete-too' | 'clear' | 'state' | 'unknown';
  screens: string[];
  by: By;
}

export interface CallField {
  type: FieldType;
  book_type: string;
  required: boolean;
  many: boolean;
  ref: string; // 'Task.id', a call-local name, or ''
  of: string; // the parent output when nested, or ''
  means: string;
  with_error: string;
  choices: string[];
}

export type RepeatKind = 'none' | 'key' | 'state' | 'delete'; // what a second send does (design 3.5)

export interface CallRecord {
  id: string; // OP-25
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string; // /tasks/{task_id}/done
  area: string; // folder under shared/calls/
  does: string;
  sign_in: boolean;
  who: string[];
  whose: string;
  in: Record<string, CallField>;
  in_order: string[];
  out: Record<string, CallField>;
  out_order: string[];
  errors: Record<string, { status: number; when: string }>;
  reloads: string[]; // call names
  screens: string[];
  second_call: string;
  all_or_nothing: string;
  paging: string;
  live: boolean;
  live_text: string;
  writes: boolean;
  repeat: RepeatKind;
  key_field: string; // for repeat 'key'
  time_limit_ms: number;
  refresh_ms: number; // for live calls
  by: By;
}

export type KeptIn = 'memory' | 'phone' | 'secure' | 'fixed';
export type EmptyOn = 'sign_out' | 'other_user' | 'account_deleted' | 'screen_left' | 'app_closed' | 'call_ok';
export type ReloadOn = 'app_open' | 'online' | 'foreground' | 'every' | 'call_ok';

export interface SharedRecord {
  id: string; // SHD-01
  means: string;
  fields: Record<string, { type: FieldType; many: boolean; means: string; refers_to: string; choices: string[] }>;
  field_order: string[];
  kept: string; // the book's prose
  kept_in: KeptIn;
  owner: 'user' | 'phone';
  empty_on: EmptyOn[];
  reload_on: ReloadOn[];
  emptied_when: string[];
  reload_after: string[];
  written_by: string[];
  read_by: string[];
  by: By;
}

export interface RuleRecord {
  text: string;
  exceptions: string;
  figures: string[];
  formula: string;
  inputs: Record<string, string>; // as the book wrote them: numbers, lists
  expected: string;
  example_text: string;
  screens: string[];
  calls: string[];
  people: string[];
  by: By;
}

export interface MessageRecord {
  when: string;
  to: string[];
  to_whom: string;
  channel: string;
  text_key: string;
  text: string;
  opens: string;
  with_values: Record<string, string>;
  switch: string;
  if_refused: string;
}

export interface PhoneRecord {
  id: string;
  asked_when: string;
  asks_with: string;
  if_refused: string;
  iphone: string;
  android: string;
  expo_part: string;
  screens: string[];
}

export interface WordRecord { text: string; at: string; placeholders: string[]; by: By }

export interface ColourPair { light: string; dark: string; used_for: string }

export interface LookRecord {
  chosen: number;
  name: string;
  idea: string;
  colours: Record<string, ColourPair>; // role -> pair: ground, main, on_main …
  fonts: { role: string; family: string; points: number; weight: number; line_height: number; note: string; tracking?: number; caps?: boolean }[];
  /** how raised things are told apart; where absent it is read from `depth` */
  elevation?: 'flat' | 'line' | 'soft' | 'lifted' | 'hard' | 'glow';
  /** corner of buttons and chips, 999 for a pill; where absent it follows `shapes` and `corner` */
  button_corner?: number;
  /** how a screen arrives; where absent it follows the `enter` motion */
  page_motion?: 'slide' | 'rise' | 'fade' | 'zoom';
  /** the top of every main place: in the app's own colour from edge to edge, or plain; where absent plain */
  top?: { style: 'band' | 'plain'; pattern?: 'none' | 'checks' | 'stripes' | 'tiles' | 'dots' | 'grid' | 'waves' | 'rays'; strength?: number; round?: boolean };
  /** the sign on the app's icon and splash, a name of the icon library; where absent the initials of the name */
  app_icon?: string;
  /** the ready bar of the main places: a strip or a free pill, and how the open place is marked */
  bar?: { form: 'strip' | 'floating'; mark: 'line' | 'pill' };
  corner: number;
  spacing: number;
  spacing_text: string;
  shapes: string;
  depth: string;
  icons: string;
  pictures: string; // the picture style, added to every picture search
  touch_feedback: string;
  sound: string;
  motion: MotionStyle[]; // 4 for each app
  parts: Record<string, { looks: string; states: string }>; // by component name
  spoilers: { would_spoil: string; better: string }[];
  patterns: Record<string, { topic: string; name: string; how: string }>;
  character: { in_short: string; must_hold: string[]; must_not: string[] };
  navigation: { kind: 'bottom-bar' | 'side-menu' | 'hub' | 'none'; places: Record<string, string[]>; bar_on: string[] }; // places: role -> screen IDs
  chosen_assets: string[];
  by: By;
}

export interface MotionStyle {
  name: string; // code name used by the kit: 'enter', 'press', 'confirm', 'special' …
  what: string;
  why: string;
  how_fast: string;
  duration_ms: number;
  easing: 'ease-out' | 'ease-in-out' | 'spring' | 'linear';
  without_motion: string;
}

export interface ComponentRecord {
  id: string; // CMP-01
  job: string;
  holds: string;
  states: string[];
  used_on: string[];
  reader: string;
  by: By;
}

export type DemoSet = 'typical' | 'full' | 'broken';
export interface DemoRow { thing: string; set: DemoSet; values: Record<string, unknown> }

export interface AssetRecord {
  file: string;
  kind: 'lottie' | 'sound' | 'icon' | 'illustration' | 'font' | 'logo' | 'photo';
  title: string;
  source: string;
  licence: string;
  may_ship: 'yes';
  sha256: string;
}

// ---------------------------------------------------------------- one screen

export interface ScreenModel {
  id: string; // SCR-006
  name: string; // task_list: the route name
  title: string; // the human name
  path: string; // /tasks/:task_id
  group: string;
  family: string;
  kind: string;
  main: boolean;
  job: string;
  first_question: string;
  needs: { name: string; type: FieldType; means: string; required: boolean }[];
  who: string[];
  sign_in: 'needed' | 'not_needed' | 'either';
  not_allowed: string;
  when_missing: string;
  back: string;
  after_leaving: string;
  opened_from: string[]; // screen IDs only; other book IDs are dropped
  from_outside: string[];
  works_on: string[];
  modes: Record<string, { when: string }>;
  parts: Record<string, PartRecord>;
  inputs: Record<string, InputRecord>;
  actions: Record<string, ActionRecord>;
  moments: Record<string, { moment: string; happens: string; says: string; can_do: string; question: string; leads_to: string }>;
  order: { parts: string[]; inputs: string[]; actions: string[] };
  handover: string[];
  reader_order: string[];
  for_everybody: string[];
  rules: string[];
  layouts: Record<string, LayoutRecord>;
  layout: string; // the chosen one
  layout_why?: string; // why it is the chosen one, where the book offers several
  tests: Record<string, { given: string; when: string; then: string; rules: string[]; replaced_by?: string }>;
  still_open: string[];
  by: By;
}

export interface PartRecord {
  what: string;
  says: string;
  word: string; // word key, or ''
  sources: string[];
  format: string;
  missing: string;
  longest: string;
  modes: string[];
  in_place_of: string;
  rules: string[];
  by: By;
}

export interface InputRecord {
  label: string;
  word: string;
  what: string;
  type: string;
  required: boolean;
  limits: string;
  starts_as: string;
  when_wrong: string;
  kept: string;
  writes: string;
  by: By;
}

export interface ActionRecord {
  label: string;
  word: string;
  does: string;
  stands: string;
  works_when: { condition: string; says_otherwise: string }[];
  call: string; // call name, or ''
  sends: Record<string, string>; // input -> where it comes from
  never: string[];
  second_press: string;
  locked: string;
  danger: string;
  changes: string;
  says: string;
  leads_to: string; // screen ID, or ''
  other_ways: { leads_to: string; when: string; hands_over: Record<string, string> }[];
  hands_over: Record<string, string>;
  back_from_there: string;
  reloads: string[];
  empties: string[];
  failures: Record<string, { code: string; mode: string; kept: string; says: string; next: string; leads_to: string }>;
  no_internet: string;
  answer_lost: string;
  others_see: string;
  by: By;
}

export interface LayoutRecord {
  name: string;
  idea: string;
  recommended: boolean;
  leads: string;
  grouping: string;
  action_place: string;
  zones: { name: string; from_percent: number; to_percent: number; stays: boolean; parts: string[]; components: string[] }[];
  bar: string;
  thumb: string;
  moves: { what: string; why: string; without_motion: string }[];
  moments: { moment: string; looks: string }[];
  small_phone: string;
  large_text: string;
  same_in_all: string[];
  remembered_for: string;
  /** the book's own reasons for and against this layout */
  good_when?: string;
  weak_when?: string;
}

// ---------------------------------------------------------------- named operations (design 2.6)

/** Every change to the model is one of these. Arguments are checked by the operation itself. */
export const MODEL_OPS = [
  'screen.add', 'screen.change', 'screen.remove', 'element.add', 'element.change', 'element.remove',
  'test_line.add', 'test_line.replace', 'layout.set', 'field.add', 'field.change', 'field.remove',
  'thing.add', 'thing.remove', 'state.set', 'call.add', 'call.change', 'call.remove',
  'shared.add', 'shared.change', 'shared.remove', 'rule.add', 'rule.change', 'rule.remove',
  'journey.set', 'journey.remove', 'message.set', 'message.remove', 'phone.set', 'phone.remove',
  'word.add', 'word.set_text', 'word.remove', 'look.set', 'demo.set_row', 'demo.set_recipe', 'demo.remove',
  'app.set', 'language.add', 'asset.add',
] as const;
export type ModelOpName = (typeof MODEL_OPS)[number];
export interface ModelOp { op: ModelOpName; why: string; [arg: string]: unknown }

export type OpActor = 'art-director' | 'rules' | 'shared-fixer' | 'editor' | 'request' | 'intake' | 'code';

export interface OpContext {
  actor: OpActor;
  by: By; // written into the records it touches
  /** true while screens are built side by side: add or correct only, no rename or removal */
  add_only: boolean;
  /** true only inside a user's change: book facts may change */
  user_change: boolean;
}

export type OpResult =
  | { ok: true; model: AppModel; applied: ModelOp[]; touched: string[] /* record IDs */; warnings: string[] }
  | { ok: false; at: number /* index of the refused operation */; code: string; why: string };
