/** `go.<route>(values, { first?, replace? })` and `go.back()`: the only way to change the screen (design 3.2). */
import { router } from 'expo-router';
import { navigation, routes } from '@generated/routes';
import type { RouteName, RouteValues } from '@generated/routes';
import type { NavigationSpec, RouteSpec } from '../../contract';
import { front, noteOrigin } from './front';
import type { Origin } from './front';
import { firstPlace } from './gate-order';
import { host } from './host';
import { createJumpLock } from './jump-lock';
import { addressOf } from './values';
import type { Values } from './values';

export interface How { first?: boolean; replace?: boolean }
type Jump<V> = object extends V ? (values?: V, how?: How) => void : (values: V, how?: How) => void;
export type Go = { [R in RouteName]: Jump<RouteValues[R]> } & { back(): void };

export const allRoutes = routes as unknown as Record<string, RouteSpec>;
export const nav = navigation as NavigationSpec;
export const jumpLock = createJumpLock();
type Address = Parameters<typeof router.push>[0];

/** A jump by name. `go` uses it, and so do links, messages, guards and the test switches. */
export function jumpTo(name: string, values: Values = {}, how: How = {}, origin?: Origin): boolean {
  const route = allRoutes[name];
  if (!route) {
    host.log('jump_unknown', { route: name });
    return false;
  }
  const address = addressOf(route.path, values);
  if (!jumpLock.take(`${address}|${how.first ?? false}|${how.replace ?? false}`, Date.parse(host.now()))) return false;
  noteOrigin(name, origin ?? (front.get().route || 'start'));
  host.log('jump', { from: front.get().screen, to: route.screen, how });
  const to = address as Address;
  // The screen in front, opened again with the same values, takes its own place: "back" never lands on a copy of it.
  const again = front.get().route === name && addressOf(route.path, front.get().values) === address;
  if (how.first) {
    if (router.canDismiss()) router.dismissAll();
    router.replace(to);
  } else if (how.replace || again) router.replace(to);
  else if (route.main) {
    // A main place is a tab. From another tab: switch. From a screen above the tabs: go back down to them, never pile them up.
    if (allRoutes[front.get().route]?.main) router.navigate(to);
    else router.dismissTo(to);
  }
  else router.push(to);
  return true;
}

/** Back in the history, else the route's own fallback, else the first place of the person. */
export function goBack(): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  const here = allRoutes[front.get().route];
  const to = here?.fallback ?? firstPlace(nav, host.person()?.role ?? null);
  if (to !== front.get().route) jumpTo(to, {}, { replace: true });
}

export const go = new Proxy({} as Go, {
  get: (_target, name) => {
    if (typeof name !== 'string') return undefined;
    if (name === 'back') return goBack;
    return (values?: Values, how?: How) => void jumpTo(name, values, how);
  },
});
