/** The one place where the shell touches the client, the state and the clock. If a name there differs, fix it here only. */
import { enterScreen, installSwitches, log, me as known, RuntimeProvider, screenLeft, serverAddress, setInternet, sharedNow, signInAs, startRuntime as start } from '@runtime';
import { runtime } from '../app/the-runtime';
import { nav } from '../app/moving/go';
import { connectHost } from '../app/moving/host';
import type { Person } from '../app/moving/host';
import { createStore } from '../app/moving/store';

export { enterScreen, installSwitches, RuntimeProvider, screenLeft, setInternet, signInAs };
export const mode: string = process.env.EXPO_PUBLIC_MDE_MODE ?? 'production';
export const advanceClock = (ms: number): unknown => runtime.clock.advance(ms, () => runtime.idle.idle(5_000));

// ---- the person signed in, with the role. The session keeps only the ID (PLAN section 2 row 7), so a role that the
// shared value `me` does not hold comes from the demo users.
const person = createStore<Person | null>(null);
const roles = new Map<string, string>();
export const me = { get: person.get, subscribe: person.subscribe };

function readPerson(): void {
  const now = known.get();
  const only = Object.keys(nav.first);
  const role = now ? (now.role !== null && now.role in nav.first ? now.role : roles.get(now.id) ?? (only.length === 1 ? only[0] ?? null : null)) : null;
  const before = person.get();
  if (before?.id !== now?.id || before?.role !== (now ? role : undefined)) person.set(now ? { id: now.id, role } : null);
  if (now && !role && mode !== 'production') void learnRoles();
}
async function learnRoles(): Promise<void> {
  for (const u of await demoUsers()) if (u.role) roles.set(u.id, u.role);
  const now = person.get();
  if (now && !now.role && roles.has(now.id)) person.set({ id: now.id, role: roles.get(now.id) ?? null });
}
export interface DemoUser { id: string; name?: string; role?: string }
export async function demoUsers(): Promise<DemoUser[]> {
  // written out, so that the bundler drops the rest from a production build
  if (process.env.EXPO_PUBLIC_MDE_MODE !== 'preview' && process.env.EXPO_PUBLIC_MDE_MODE !== 'test') return [];
  const got = await askServer<DemoUser[] | { users?: DemoUser[] }>('/__demo/users');
  return Array.isArray(got) ? got : got?.users ?? [];
}

let connected = false;
export function connect(): void {
  if (connected) return;
  connected = true;
  connectHost({
    log, shared: sharedNow, person: person.get,
    now: () => runtime.clock.now(),
    today: () => runtime.clock.today(),
    // the clock itself, not the screen's own timers: a toast outlives the screen that showed it
    after: (ms, fn) => runtime.clock.after(ms, fn),
  });
  known.subscribe(readPerson);
}
/** Reads the stored values; nothing is drawn before this ends. */
export async function startRuntime(): Promise<void> {
  await start();
  readPerson();
}

/** Reads a page of the app's own server; null when it does not answer. */
export async function askServer<T>(path: string, body?: unknown): Promise<T | null> {
  try {
    const r = await fetch(serverAddress(path), body === undefined ? {} : {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
