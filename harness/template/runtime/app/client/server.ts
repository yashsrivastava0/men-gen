/** `server.<call>(values)`: one typed function for each call of the book. It never throws. */
import { calls } from '@generated/calls';
import type { CallName, CallTypes } from '@generated/calls';
import type { Result } from '../../contract';
import { runtime } from '../the-runtime';
import type { Meta, Values } from './call';

export interface ServerCall<In, Out, Err extends string> {
  (values?: In, meta?: Meta): Promise<Result<Out, Err | 'failed' | 'signed_out' | 'not_valid'>>;
  readonly callName: string;
}
export type Server = { readonly [K in CallName]: ServerCall<CallTypes[K]['in'], CallTypes[K]['out'], CallTypes[K]['err'] & string> };
/** A call, given as `server.listTasks` or by its name. */
export type CallRef = { readonly callName: string } | string;
export const nameOf = (call: CallRef): string => (typeof call === 'string' ? call : call.callName);

export const server = Object.fromEntries(Object.keys(calls).map((name) => [
  name,
  Object.assign((values?: Values, meta?: Meta) => runtime.caller.send(name, values ?? {}, meta), { callName: name }),
])) as unknown as Server;

export const loadAgain = (...which: CallRef[]): Promise<void> => runtime.answers.loadAgain(...which.map(nameOf));
/** A screen hears that everything showing this call loads again. Returns the function that ends it. */
export const whenLoadAgain = (call: CallRef, handler: () => void): (() => void) => runtime.answers.whenLoadAgain(nameOf(call), handler);
