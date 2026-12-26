/** Who is signed in on this phone (a demo user), and what a screen may say about it. */
import { useSyncExternalStore } from 'react';
import { newMark } from '../client/marks';
import { nameOf, type CallRef } from '../client/server';
import { runtime } from '../the-runtime';

const user = runtime.session.user;
export const session = {
  user,
  signInAs: async (id: string | null): Promise<void> => { if (id === null) runtime.session.signOut(); else runtime.session.signInAs(id); },
  signOut: (): void => runtime.session.signOut(),
  subscribe: runtime.session.subscribe,
  useUser: (): string | null => useSyncExternalStore(runtime.session.subscribe, user, user),
};
export const signInAs = session.signInAs;
/** Does what `signed_out` says: the sign-in ends once, and the guards bring the person where the book wants. */
export const signInEnded = (): void => runtime.session.end();

let last: { id: string; role: string | null } | null = null;
/** The person of now for the shell: the same object until something changes. */
export const me = {
  get() {
    const id = user();
    if (id === null) return (last = null);
    const role = runtime.shared.names().includes('me') ? runtime.shared.get('me')?.role : null;
    const next = { id, role: typeof role === 'string' ? role : null };
    if (!last || last.id !== next.id || last.role !== next.role) last = next;
    return last;
  },
  subscribe(w: () => void) {
    const stops = [runtime.session.subscribe(w), ...(runtime.shared.names().includes('me') ? [runtime.shared.subscribe('me', w)] : [])];
    return () => { for (const s of stops) s(); };
  },
};
/** What failed and is done again when the app opens: data, not a function. */
export const atNextStart = (job: { call: CallRef; values: Record<string, unknown>; mark?: string }): void =>
  runtime.nextStart.add({ call: nameOf(job.call), values: job.values, mark: job.mark ?? newMark() });
