/** Which screen is in front, and how it was opened. */
import { createStore } from './store';
import type { Values } from './values';

export type Origin = string; // a route name, 'message', 'link' or 'start'
export interface Front { route: string; screen: string; values: Values; origin: Origin }

export const front = createStore<Front>({ route: '', screen: '', values: {}, origin: 'start' });

let next: { route: string; origin: Origin } | null = null;
/** Called just before a jump: the screen that opens takes this as its origin. */
export function noteOrigin(route: string, origin: Origin): void {
  next = { route, origin };
}
export function takeOrigin(route: string): Origin {
  const mine = next && next.route === route ? next.origin : null;
  if (mine) next = null;
  return mine ?? (front.get().route && front.get().route !== route ? front.get().route : 'start');
}

/** How the screen in front was opened: the name of a route, 'message', 'link' or 'start'. */
export function openedFrom(): Origin {
  return front.get().origin;
}
