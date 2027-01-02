/**
 * The seam between generated code and the runtime. The generators write objects of these types into
 * shared/generated/; the runtime (app side, server side, testing) reads them. Types only: no logic, no imports.
 */

export type FieldKind =
  | 'id' | 'text' | 'long_text' | 'whole_number' | 'number' | 'money' | 'yes_no' | 'date' | 'moment' | 'time'
  | 'choice' | 'reference' | 'picture' | 'file' | 'place' | 'record' | 'other';

/** @generated/app -> `app` */
export interface AppSpec {
  name: string;
  slug: string;
  scheme: string;
  languages: string[]; // the first one is the main one
  currency: string | null;
  country: string | null;
  storyDay: string; // YYYY-MM-DD, "today" of the demo rows
  modelVersion: number;
  standIn: boolean;
  person?: string; // the thing a signed-in person is a row of: User, or Phone in an app that knows phones, not people
}

/** @generated/calls -> `calls: Record<CallName, CallSpec>`, `type CallName`, `interface CallTypes` */
export interface CallSpec {
  name: string;
  id: string; // OP-25
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string; // /tasks/{task_id}/done
  pathFields: string[];
  area: string;
  signIn: boolean;
  signsIn?: boolean; // this call is how a person signs in; its answer names the user
  personIn?: string; // under this name its answer carries the ID of the signed-in person: phone_id, member.id
  roles: string[]; // role names; empty: every signed-in user
  writes: boolean;
  repeat: 'none' | 'key' | 'state' | 'delete';
  keyField: string; // '' unless repeat is 'key'
  timeLimitMs: number;
  live: boolean;
  refreshMs: number;
  reloads: string[]; // call names
  errors: Record<string, number>; // code -> status
}

/** @generated/routes -> `routes: Record<RouteName, RouteSpec>`, `type RouteName`, `interface RouteValues`, `navigation` */
export interface RouteSpec {
  screen: string; // SCR-006
  name: string; // task_list
  title: string;
  path: string; // /tasks/:task_id
  needs: { name: string; type: FieldKind; required: boolean }[];
  roles: string[];
  signIn: 'needed' | 'not_needed' | 'either';
  fallback: string | null; // route name `go.back()` uses when there is no history
  main: boolean; // a main place of some role
  jumps: string[]; // route names this screen may open; for lint
  whenMissingKey?: string; // word shown when a needed value is missing and the person is sent on
}
export interface NavigationSpec {
  kind: 'bottom-bar' | 'side-menu' | 'hub' | 'none';
  places: Record<string, string[]>; // role name -> route names in order (the first is home): at most 5 in a bar, else 8
  barOn: string[]; // route names that also show the bar though they are not a main place
  first: Record<string, string>; // role name -> route name after sign-in
  start: string; // the route the app opens when nobody is signed in
}

/** @generated/shared-values -> `sharedSpecs: Record<SharedName, SharedSpec>`, `type SharedName`, `interface SharedTypes` */
export interface SharedSpec {
  name: string;
  fields: Record<string, { type: FieldKind; many: boolean }>;
  keptIn: 'memory' | 'phone' | 'secure' | 'fixed';
  owner: 'user' | 'phone';
  emptyOn: ('sign_out' | 'other_user' | 'account_deleted' | 'screen_left' | 'app_closed' | 'call_ok')[];
  reloadOn: ('app_open' | 'online' | 'foreground' | 'every' | 'call_ok')[];
  filledBy?: string; // the call whose answer fills it; without one, reloadOn does nothing
  everyMinutes?: number; // for reloadOn 'every'
  reloadAfter?: string[]; // call names, for reloadOn 'call_ok'
}

/** @generated/tables -> `tables: Record<ThingName, TableSpec>`, `type ThingName`, `interface Tables`, `shapeVersion` */
export interface TableSpec {
  thing: string;
  fields: Record<string, TableField>;
  unique: { fields: string[]; when?: string }[]; // when: "state=open"
  onDelete: 'refuse' | 'delete-too' | 'clear' | 'state' | 'unknown';
  states: string[];
  startState: string;
}
export interface TableField { type: FieldKind; required: boolean; many: boolean; choices: string[]; refersTo: string }

/** @generated/links -> `messages: MessageSpec[]`, `links: LinkSpec[]` */
export interface MessageSpec { id: string; channel: string; textKey: string; opens: string /* route name */; withValues: Record<string, string>; switch: string }
export interface LinkSpec { from: string; route: string; path: string }

/** @generated/look -> `look: LookSpec`. The same values are in global.css and frontend/theme/values.ts */
export interface LookSpec {
  name: string;
  colours: Record<string, { light: string; dark: string }>; // ground, main, on_main, letters …
  fonts: Record<string, { family: string; size: number; weight: number; lineHeight: number }>; // display, title, body …
  corner: number;
  spacing: number;
  motion: Record<string, { ms: number; easing: 'ease-out' | 'ease-in-out' | 'spring' | 'linear' }>;
}

/** @generated/demo -> `demoSets: Record<DemoSetName, DemoRow[]>` (plus what shared/demo/index.ts exports) */
export type DemoSetName = 'typical' | 'full' | 'broken' | 'empty';
/** dates are kept as text `@day+3` or `@moment-1T18:40` (distance from story day), turned into real values when loaded */
export interface DemoRow { thing: string; values: Record<string, unknown> }

/** What a call answers, on the wire and in the app. */
export type Result<T, C extends string = string> =
  | { ok: true; value: T }
  | { ok: false; code: C; value: Record<string, unknown> | null }
  | { ok: false; code: ''; value: null }; // no answer: too late, broken, or not our envelope
export interface Envelope { ok: boolean; code: string; value: unknown; requestId: string; now: string /* server time */; data: string /* data set ID */ }

/** Headers of every call. Names are fixed: client, server, call log and tests use them. */
export const HEADERS = {
  user: 'x-mde-user', tap: 'x-mde-tap', request: 'x-mde-req', phone: 'x-mde-phone',
  screen: 'x-mde-screen', element: 'x-mde-element', version: 'x-mde-version', by: 'x-mde-by', world: 'x-mde-world',
} as const;

/** One line of the call log (design 3.3). */
export interface CallLogRow {
  n: number; at: string; user: string; screen: string; element: string; request: string; call: string;
  values: Record<string, unknown>; result: string /* 'ok', a code, 'no_answer' */; ms: number; by: 'press' | 'refresh' | 'runtime';
}

/** A starting state for a test: tests/<SCR>/states/<name>.json (design 7.8). */
export interface StartingState {
  about?: string;
  base: DemoSetName;
  of_book?: true; // only the rows of the book, without those of shared/demo: the world of tests/calls
  now?: string; // moment of the app clock
  user?: string | null; // demo user ID; null: signed out
  rows?: Record<string, Record<string, unknown>[]>; // thing -> rows added or changed by id
  remove?: Record<string, string[]>;
  shared?: Record<string, Record<string, unknown>>; // shared values already on the phone
  route?: { name: string; values?: Record<string, unknown> };
  internet?: 'on' | 'off' | 'server_down';
  fail?: { call: string; code: string; times?: number }[]; // code '' : the answer is lost; '!': a crash
  delay?: { call: string; ms: number }[];
  device?: { size?: 'small' | 'large'; look?: 'light' | 'dark'; text_scale?: number; reduced_motion?: boolean; permissions?: Record<string, 'granted' | 'denied' | 'undetermined'> };
}

/** `window.__mde`, only when the build has EXPO_PUBLIC_MDE_MODE preview or test. `runtime/testing` and the trials drive the app with it. */
export interface MdeSwitches {
  ready: boolean;
  load(state: StartingState): Promise<void>; // phone side only; the server side is POST /__test/load
  clock: { now(): string; set(moment: string): void; advance(ms: number): Promise<void>; hold(): void; release(): void };
  idle(timeoutMs?: number): Promise<{ idle: boolean; waitingFor: string[] }>;
  screen(): { screen: string; route: string; values: Record<string, unknown> };
  /** `first`: nothing stays behind it, as when a starting state opens its screen. */
  go(route: string, values?: Record<string, unknown>, how?: { first?: boolean }): void;
  internet(state: 'on' | 'off' | 'server_down'): void;
  endSession(): void;
  signInAs(user: string | null): Promise<void>;
  permission(ability: string, answer: 'granted' | 'denied' | 'undetermined'): void;
  consulted(): Record<string, number>; // how often the app asked about each ability since it started
  background(): void;
  foreground(): void;
  message(id: string, values?: Record<string, unknown>): void; // a message arrives and is touched
  look(o: { dark?: boolean; largeText?: boolean; reducedMotion?: boolean; effects?: boolean }): void;
}

/**
 * The app server. Started as `tsx runtime/server/main.ts` with:
 *   MDE_MODE=preview|test|production  MDE_STORE=memory|pg  MDE_PORT=0 (0: any free port)  MDE_DATA=<folder>
 *   MDE_WEB=<web export folder>       MDE_LOG=<file, else stdout>  MDE_VERSION=<app version>  MDE_BUILD=<build id>
 * When it listens it prints one line `READY <port>` on stdout. It ends cleanly on SIGTERM.
 *
 *   GET  /_health            { ok, app, version, shape, store, data }
 *   POST /_log               lines of the app
 *   *    /api/<book path>    the calls
 *   GET  /files/<id>         pictures
 *   GET  /debug              this computer only, preview only
 * Test and preview mode only:
 *   POST /__test/load        StartingState -> { ok, data }
 *   POST /__test/clock       { set?, advance?, hold?, release? } -> { now }
 *   POST /__test/fail        { call, code, times? }   POST /__test/delay { call, ms }
 *   POST /__test/as          { user, call, values } -> Envelope
 *   POST /__test/session     { user, ended: boolean }
 *   GET  /__test/data?thing=Task&id=…     GET /__test/calls?call=…&user=…     GET /__test/messages
 *   POST /__demo/reset       { set }          GET /__demo/users          GET /__demo/messages
 */
export const SERVER_READY = 'READY';
