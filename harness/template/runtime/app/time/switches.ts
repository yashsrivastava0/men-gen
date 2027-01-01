/**
 * The phone half of `window.__mde`, for tests and the demo panel. The compile-time constant below is false in a
 * production build, so the bundler drops the whole body.
 */
import type { MdeSwitches, StartingState } from '../../contract';
import { runtime } from '../the-runtime';
import { setAppOpen } from './phone-events';

export const SWITCHES_ON = process.env.EXPO_PUBLIC_MDE_MODE === 'preview' || process.env.EXPO_PUBLIC_MDE_MODE === 'test';

async function load(state: StartingState, own: Partial<MdeSwitches>): Promise<void> {
  runtime.wipe();
  runtime.internet.force(state.internet ?? null);
  runtime.caller.delayed.clear();
  for (const d of state.delay ?? []) runtime.caller.delayed.add(d.call);
  if (state.now) { runtime.clock.hold(); runtime.clock.set(state.now); }
  if (state.user) runtime.session.signInAs(state.user);
  for (const [name, value] of Object.entries(state.shared ?? {})) runtime.shared.seed(name, value);
  const d = state.device;
  if (d) own.look?.({ ...(d.look ? { dark: d.look === 'dark' } : {}), ...(d.text_scale ? { largeText: d.text_scale > 1 } : {}), ...(d.reduced_motion === undefined ? {} : { reducedMotion: d.reduced_motion }) });
  for (const [ability, answer] of Object.entries(d?.permissions ?? {})) own.permission?.(ability, answer);
  // the state's screen is where the person is, with nothing behind it: "back" takes the route's own way
  if (state.route) own.go?.(state.route.name, state.route.values, { first: true });
}

export function installSwitches(own: Partial<MdeSwitches>): void {
  if (process.env.EXPO_PUBLIC_MDE_MODE === 'preview' || process.env.EXPO_PUBLIC_MDE_MODE === 'test') {
    const { clock, idle, internet, session } = runtime;
    const mine: Partial<MdeSwitches> = {
      ready: true,
      load: (state) => load(state, own),
      clock: { now: clock.now, set: clock.set, hold: clock.hold, release: clock.release, advance: (ms) => clock.advance(ms, () => idle.idle(5_000)) },
      idle: idle.idle,
      internet: internet.force,
      endSession: session.end,
      signInAs: async (user) => { if (user === null) session.signOut(); else session.signInAs(user); },
      background: () => setAppOpen(false),
      foreground: () => setAppOpen(true),
    };
    (globalThis as { __mde?: Partial<MdeSwitches> }).__mde = { ...mine, ...own };
  }
}
