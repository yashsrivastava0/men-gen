/** `clock`: what a screen sees of the app clock. Its timers end with the screen that started them. */
import { runtime } from '../the-runtime';
const { clock: c, scopes } = runtime;
export const clock = { now: c.now, serverNow: c.serverNow, today: c.today, ms: c.ms, after: scopes.after, every: scopes.every, advance: (ms: number) => c.advance(ms, () => runtime.idle.idle(5_000)) };
/** For the shell: called when a screen comes to the front; the returned function ends that screen's timers. */
export const enterScreen = (): (() => void) => scopes.enter();
/** For the shell: the screen was left for good; shared values the book empties then are emptied. */
export const screenLeft = (sharedNames: string[]): void => runtime.shared.happened('screen_left', { names: sharedNames });
/** For the ready parts: a timer that does not end with the page that happens to be in front. */
export const partTimer = scopes.lasting;
export const trackMotion = runtime.idle.trackMotion;
