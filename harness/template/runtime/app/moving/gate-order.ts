/** May this screen open for this person? The order of the questions, without any screen (design 3.2). Pure. */
import type { NavigationSpec, RouteSpec } from '../../contract';

export type GateAnswer =
  | { kind: 'open' }
  | { kind: 'elsewhere'; route: string; why: 'signed_out' | 'not_allowed' | 'gate' | 'missing' }
  | { kind: 'stop'; why: 'circle' | 'nowhere' };

export interface GateQuestion {
  route: RouteSpec;
  wrong: string[]; // needed values that are missing or do not fit
  person: { id: string; role: string | null } | null;
  navigation: NavigationSpec;
  /** the app's own `gate` of shared/rules, already bound to person and shared values */
  gate?: (() => string | null) | undefined;
}

/** Where a person starts: the first screen of the role, else the app's start. */
export function firstPlace(navigation: NavigationSpec, role: string | null): string {
  return (role ? navigation.first[role] : undefined) ?? navigation.start;
}

export function askGate(q: GateQuestion): GateAnswer {
  const { route, person, navigation } = q;
  const go = (to: string, why: 'signed_out' | 'not_allowed' | 'gate' | 'missing'): GateAnswer =>
    to === route.name ? { kind: 'stop', why: 'nowhere' } : { kind: 'elsewhere', route: to, why };

  const signedOut = route.signIn === 'needed' && !person;
  const notAllowed =
    // A role that is not known yet does not lock the person out: the screen asks again when it is, and the server refuses anyway.
    route.signIn === 'needed' && person !== null && person.role !== null && route.roles.length > 0 && !route.roles.includes(person.role);

  // The app's own gate knows better places ("choose your name first"), so its answer wins over the plain one.
  const own = q.gate?.() ?? null;
  if (own && own !== route.name) return go(own, signedOut ? 'signed_out' : notAllowed ? 'not_allowed' : 'gate');
  if (signedOut) return go(navigation.start, 'signed_out');
  if (notAllowed) return go(firstPlace(navigation, person?.role ?? null), 'not_allowed');
  if (q.wrong.length > 0) return go(route.fallback ?? firstPlace(navigation, person?.role ?? null), 'missing');
  return { kind: 'open' };
}

/** Counts redirects with no opened screen between them; the fourth in a row is a circle. */
export function createRedirectLimit(max = 3) {
  let trail: string[] = [];
  return {
    /** true: go on; false: stop, these screens send each other round */
    redirect(from: string, to: string): boolean {
      trail.push(`${from} -> ${to}`);
      return trail.length <= max;
    },
    opened(): void {
      trail = [];
    },
    trail: () => [...trail],
  };
}
