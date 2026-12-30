/** Pure logic of the right column: why there is no app yet, the phone's size, and the look cards. */
import type { LookCard } from '../../../src/web/looks.ts';
import type { BuildSnapshot, Change, Envelope } from './api.ts';

export type { LookCard };
/** The server adds the look card to a finished change of looks (src/web/index.ts). */
export type ShownChange = Change & { look?: LookCard | null };

/** The phone's screen, in the app's own CSS pixels, and the dark edge round it. */
export const SCREEN = { width: 390, height: 844 } as const;
export const BEZEL = 10;
export const PHONE = { width: SCREEN.width + 2 * BEZEL, height: SCREEN.height + 2 * BEZEL } as const;

/** How much the phone must shrink to fit a box. Never larger than life. */
export function fitScale(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 0;
  return Math.min(1, width / PHONE.width, height / PHONE.height);
}

/** v0 is what there is before the first version a person can try. */
export const versionLabel = (version: string): string => (version === 'v0' ? 'Before the first version' : `Version ${version}`);

export interface NoApp {
  title: string;
  detail: string;
  tone: 'quiet' | 'warn' | 'bad';
}

const SET_UP = 'The app appears as soon as its empty screens run (Set up).';

/** Why the phone is empty, from what the harness says is true now. Nothing is guessed. */
export function whyNoApp(s: BuildSnapshot, intake: Envelope['intake']): NoApp {
  const { status, phase, paused_because: why } = s.build;
  if (status === 'failed') return { title: 'The builder broke before the app could run', detail: why || 'The log has the reason.', tone: 'bad' };
  if (status === 'stopped') return { title: 'The build stopped before the app could run', detail: why || 'It was stopped. What is written stays on disk.', tone: 'bad' };
  if (status === 'stopping') return { title: 'The build is stopping', detail: 'The app has not run yet.', tone: 'warn' };
  if (status === 'paused') return { title: 'Paused before the app could run', detail: why || 'Press resume to go on.', tone: 'warn' };
  const blocker = phase === '0' && intake?.result === 'blocked' ? intake.blockers[0] : undefined;
  if (blocker) return { title: 'The app cannot be built yet', detail: blocker.say, tone: 'warn' };
  if (status === 'needs_user') return { title: 'The build waits for you before the app can run', detail: why || 'Answer under "Your turn".', tone: 'warn' };
  if (status === 'finished') return { title: 'The app is not running', detail: 'The build is finished, but no preview is running.', tone: 'warn' };
  if (phase === '0') return { title: 'Checking your plan', detail: SET_UP, tone: 'quiet' };
  if (phase === '1') return { title: 'Setting up', detail: SET_UP, tone: 'quiet' };
  return { title: 'The preview is not running yet', detail: 'If it stays like this, look under Problems for the reason.', tone: 'quiet' };
}

/** An element of the app a person tapped, to go with a wish (template/runtime/shell/pick.ts). */
export interface Picked {
  screen: string;
  element: string;
}

/**
 * What the app says is data: only from our own frame, from the preview's origin, about a screen we know.
 * Anything else is null.
 */
export function readPicked(
  message: { source: unknown; origin: string; data: unknown },
  own: { frame: unknown; url: string; screens: readonly string[] },
): Picked | null {
  if (!own.frame || message.source !== own.frame || message.origin !== originOf(own.url)) return null;
  const data = message.data as { type?: unknown; screen?: unknown; element?: unknown } | null;
  if (data?.type !== 'mde:picked') return null;
  const { screen, element } = data;
  if (typeof screen !== 'string' || typeof element !== 'string' || element.length > 200) return null;
  return own.screens.includes(screen) ? { screen, element } : null;
}

export function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/** What the conversation shows besides the messages: changes under way, and looks nobody has decided on. */
export function openWork(changes: ShownChange[]): { open: ShownChange[]; looks: (ShownChange & { look: LookCard })[] } {
  return {
    open: changes.filter((c) => c.status !== 'done' && c.status !== 'cancelled'),
    looks: changes.filter((c): c is ShownChange & { look: LookCard } => !!c.look && !c.look.decided),
  };
}
