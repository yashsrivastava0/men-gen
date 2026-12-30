/** Preview and tests: asks the server's demo inbox every 5 seconds of the app clock (design 3.2). */
import { arrive, makeMessage, touch } from '../app/messages';
import { host } from '../app/moving/host';
import { announce } from '../app/words/toasts';
import { askServer } from './seam';

export interface InboxRow { id: string; to?: string; user?: string; message?: string; channel?: string; text?: string; code?: string; link?: string; values?: Record<string, unknown> | null; at?: string }

/** The answer may be a list or an object that holds one. */
export async function readInbox(): Promise<InboxRow[]> {
  // written out, so that the bundler drops the rest from a production build
  if (process.env.EXPO_PUBLIC_MDE_MODE !== 'preview' && process.env.EXPO_PUBLIC_MDE_MODE !== 'test') return [];
  const got = await askServer<InboxRow[] | { messages?: InboxRow[] }>('/__demo/messages');
  return Array.isArray(got) ? got : got?.messages ?? [];
}

export function listenForMessages(): () => void {
  let stopped = false;
  let heard = ''; // the person whose old messages are already known
  let cancel: () => void = () => undefined;
  const round = async () => {
    const person = host.person();
    if (person) {
      const rows = await readInbox();
      const first = heard !== person.id;
      heard = person.id;
      for (const row of rows) {
        if (stopped || (row.user ?? row.to) !== person.id || (row.channel ?? 'push') !== 'push') continue;
        const message = makeMessage(row.message ?? row.id, row.values ?? {}, `${row.id}:${row.at ?? ''}`);
        if (!message) continue;
        const text = row.text ?? message.text;
        // What came before this page opened is in the inbox, but does not pop up.
        if (arrive({ ...message, text }) && !first) announce(text, { show: true, testID: `message.${message.id}` });
      }
    }
    if (!stopped) cancel = host.after(5000, () => void round());
  };
  void round();
  return () => {
    stopped = true;
    cancel();
  };
}

/** A touch on a message of the phone itself: `{ message: 'MSG-001', values: {…} }`. */
export function touchedOnPhone(data: Record<string, unknown>): void {
  const message = makeMessage(String(data.message ?? ''), (data.values ?? {}) as Record<string, unknown>);
  if (message) touch(message);
}
