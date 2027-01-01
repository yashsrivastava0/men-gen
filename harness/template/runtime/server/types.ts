/** What a call handler sees, and what the generators give the server. */
import type { AppSpec, CallSpec, DemoRow, DemoSetName, MessageSpec, NavigationSpec, TableSpec } from '../contract';
import type { Tx as StoreTx } from './store/contract';

/** Who asks. `userId` is '' when nobody is signed in, so `tx.get('…', me.userId)` gives null. */
export interface Me { userId: string; role: string; name: string; phone: string }

export interface Fail<Code extends string = string> { (code: Code, value?: Record<string, unknown> | null, options?: { keep?: boolean }): never }
export type Sent = { ok: true; id: string } | { ok: false; code: string };
/** The outside services. In the demo nothing real leaves this computer: everything lands in the message log. */
export interface Send {
  mail(o: { to: string; subject?: string; text: string; link?: string; code?: string }): Promise<Sent>;
  sms(o: { to: string; text: string; code?: string }): Promise<Sent>;
  /** a message on the phone; `message` is an ID of @generated/links */
  push(o: { to: string; message: string; values?: Record<string, unknown> }): Promise<Sent>;
  /** makes a sign-in code (six digits), hands it to mail or sms and keeps it with its time: the app stores nothing */
  code(o: { to: string; by: 'mail' | 'sms'; length?: number }): Promise<{ ok: true; id: string; digits: string } | { ok: false; code: string }>;
  /** how many codes went to this address in the last minutes (10 unless said): for a limit such as "5 in 10 minutes" */
  codesSent(o: { to: string; minutes?: number }): Promise<number>;
  /** the newest code of the address, usable once; `tries` limits wrong ones (keep them with fail(…, { keep: true })) */
  checkCode(o: { to: string; code: string; minutes?: number; tries?: number }): Promise<'ok' | 'wrong' | 'expired' | 'too_many'>;
  /** a key nobody can guess, and the address that opens the app with it */
  link(o: { path: string }): { key: string; url: string };
  /** one charge for each key */
  payment(o: { key: string; amount: number; currency: string; about?: string }): Promise<Sent>;
  social(o: { provider: string }): Promise<{ ok: true; account: { id: string; name: string; email: string } } | { ok: false; code: string }>;
  file(id: string): Promise<{ id: string; type: string; size: number } | null>;
}
/** Work for later: `job` is a name in `export const jobs = { … }` of the same call file. The same key replaces the job before. */
export interface Later { (o: { key: string; at: string; job: string; values?: Record<string, unknown> }): Promise<void>; cancel(key: string): Promise<void> }

export interface HandlerArgs<Input = Record<string, unknown>, Code extends string = string, Tables = Record<string, { id: string } & Record<string, unknown>>> {
  input: Input; me: Me; tx: StoreTx<Tables>; now: string; fail: Fail<Code>; send: Send; later: Later;
}
/** The default export of shared/calls/<area>/<call>.ts, made by `handle(name, run)`. */
export interface Handler { callName: string; isStub: boolean; run(args: HandlerArgs): Promise<unknown> }
/** Runs on its own at its time, in its own transaction. It checks again whether it still should. */
export type Job = (args: Omit<HandlerArgs, 'fail' | 'input'> & { values: Record<string, unknown> }) => Promise<void>;
export interface HandlerModule { default: Handler; jobs?: Record<string, Job>; isStub?: boolean }

export interface SchemaLike { safeParse(value: unknown): { success: true; data: unknown } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }
export interface Generated {
  app: AppSpec;
  calls: Record<string, CallSpec>;
  handlers: Record<string, () => Promise<HandlerModule>>;
  inputs: Record<string, SchemaLike>;
  outputs: Record<string, SchemaLike>;
  tables: Record<string, TableSpec>;
  shapeVersion: number;
  demoSets: Record<DemoSetName, DemoRow[]>;
  extra?: Partial<Record<DemoSetName, DemoRow[]>>;
  messages?: MessageSpec[];
  navigation?: NavigationSpec;
  words?: Record<string, Record<string, string>>;
}
export type Mode = 'preview' | 'test' | 'production';
