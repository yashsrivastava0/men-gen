/** The demo user of this phone, kept across restarts, with a counter for each sign-in (calls, rules 6 to 8). */
import { type Kept, keyOf, type Place } from './kept';
export type SessionChange = 'sign_in' | 'sign_out' | 'other_user' | 'ended';
/** `leaving` runs while the old user is still the user, so the old user's own values can be emptied. */
export function createSession(ports: { phone: Kept; place(): Place; leaving?(how: SessionChange): void }) {
  let user: string | null = null;
  let count = 0;
  const watchers = new Set<(change: SessionChange, before: string | null) => void>();
  const key = () => keyOf(ports.place(), null, 'session');
  const change = (to: string | null, how: SessionChange) => {
    const before = user;
    if (to === before) return;
    const tell = [...watchers];
    if (before !== null) ports.leaving?.(how);
    count += 1;
    user = to;
    if (to === null) ports.phone.remove(key()); else ports.phone.write(key(), to);
    for (const w of tell) w(how, before);
  };
  return {
    load() { const kept = ports.phone.read(key()); if (kept !== user) { user = kept; count += 1; } },
    key,
    user: () => user,
    count: () => count,
    signInAs: (id: string) => change(id, user === null ? 'sign_in' : 'other_user'),
    signOut: () => change(null, 'sign_out'),
    /** The server said signed_out, or a test did. Ends once: later answers belong to an older counter. */
    end: () => change(null, 'ended'),
    subscribe: (w: (change: SessionChange, before: string | null) => void) => { watchers.add(w); return () => { watchers.delete(w); }; },
  };
}
export type Session = ReturnType<typeof createSession>;
