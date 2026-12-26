/** Messages: what arrives while the app is open, and what a touch on one opens. */
import { messages } from '@generated/links';
import type { MessageSpec } from '../../contract';
import { host } from '../moving/host';
import { jumpTo } from '../moving/go';
import { createStore } from '../moving/store';
import { sayAny } from '../words/say';

export interface Message { id: string; key: string; text: string; values: Record<string, unknown>; at: string; route: string }
type Handler = (message: Message) => void;

const specs = messages as readonly MessageSpec[];
const handlers = new Set<Handler>();
const seen = new Set<string>();
/** touched while signed out: opened after the sign-in */
const kept = createStore<Message | null>(null);

/** `onMessage(handler)`: each message once, while the app is open. Returns the function that stops it. */
export function onMessage(handler: Handler): () => void {
  handlers.add(handler);
  return () => void handlers.delete(handler);
}

export function makeMessage(id: string, values: Record<string, unknown> = {}, key = `${id}:${host.now()}`): Message | null {
  const spec = specs.find((m) => m.id === id);
  if (!spec) {
    host.log('message_unknown', { id });
    return null;
  }
  return { id, key, text: sayAny(spec.textKey, values), values, at: host.now(), route: spec.opens };
}

/** A message arrives. The same one never arrives twice. */
export function arrive(message: Message): boolean {
  if (seen.has(message.key)) return false;
  seen.add(message.key);
  host.log('message_arrived', { id: message.id });
  for (const fn of [...handlers]) {
    try {
      fn(message);
    } catch (error) {
      host.log('message_handler_failed', { id: message.id, error: String(error) });
    }
  }
  return true;
}

/** A touch opens the screen of the message with what holds now; signed out, it waits for the sign-in. */
export function touch(message: Message): void {
  const spec = specs.find((m) => m.id === message.id);
  if (!spec?.opens) return;
  if (!host.person()) kept.set(message);
  const values: Record<string, unknown> = {};
  for (const [name, from] of Object.entries(spec.withValues)) {
    values[name] = message.values[from] ?? message.values[from.split('.').pop() ?? from] ?? message.values[name];
  }
  jumpTo(spec.opens, values, {}, 'message');
}

/** After a sign-in: the message that was touched while signed out. */
export function openKept(): boolean {
  const message = kept.get();
  if (!message || !host.person()) return false;
  kept.set(null);
  touch(message);
  return true;
}
export const forgetMessages = () => {
  kept.set(null);
  seen.clear();
};
