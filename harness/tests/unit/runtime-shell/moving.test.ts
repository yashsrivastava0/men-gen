/** Moving between screens: values, gate order, circles, jump lock, links (design 3.2). */
import { describe, expect, it } from 'vitest';
import type { NavigationSpec, RouteSpec } from '../../../template/runtime/contract.ts';
import { askGate, createRedirectLimit } from '../../../template/runtime/app/moving/gate-order.ts';
import { createJumpLock } from '../../../template/runtime/app/moving/jump-lock.ts';
import { matchLink, splitAddress } from '../../../template/runtime/app/moving/link-match.ts';
import { addressOf, barLeads, barName, parseValue, parseValues, tabName } from '../../../template/runtime/app/moving/values.ts';
import type { ScreenModel } from '../../../src/contracts/index.ts';
import { placeOf } from '../../../src/generators/app/places.ts';

const route = (o: Partial<RouteSpec>): RouteSpec => ({
  screen: 'SCR-1', name: 'here', title: 'Here', path: '/here', needs: [], roles: [], signIn: 'needed', fallback: null, main: false, jumps: [], ...o,
});
const navigation: NavigationSpec = { kind: 'bottom-bar', places: { owner: ['list'] }, barOn: [], first: { owner: 'list' }, start: 'welcome' };
const owner = { id: 'u1', role: 'owner' };

describe('the places of the bar', () => {
  // Expo Router's Tabs draws only the screens its layout declares by file name, so these two must never drift apart.
  it('each main screen is declared under the name of the route file the generator writes', () => {
    for (const path of ['/', '/tools', '/tools/mine', '/lists/:list_id', '/lists/{list_id}/items']) {
      const place = placeOf({ id: 'SCR-1', name: 'here', path } as ScreenModel, true);
      expect(place.file).toBe(`app/(main)/${tabName(place.path)}.tsx`);
    }
  });
});

describe('values from the address', () => {
  it('turns text into the real type and refuses what does not fit', () => {
    expect(parseValue('whole_number', '12')).toBe(12);
    expect(parseValue('whole_number', '1.5')).toBeUndefined();
    expect(parseValue('yes_no', 'false')).toBe(false);
    expect(parseValue('date', '2027-02-30')).toBeUndefined();
    expect(parseValue('date', '2028-02-29')).toBe('2028-02-29');
    expect(parseValue('moment', '2027-01-05T18:40:00Z')).toBe('2027-01-05T18:40:00Z');
    expect(parseValue('time', '24:00')).toBeUndefined();
  });
  it('names missing and wrong values, and drops what the route does not need', () => {
    const needs: RouteSpec['needs'] = [{ name: 'id', type: 'id', required: true }, { name: 'n', type: 'number', required: false }];
    expect(parseValues(needs, { id: 'a', other: 'x' })).toEqual({ values: { id: 'a' }, wrong: [] });
    expect(parseValues(needs, { n: 'abc' }).wrong).toEqual(['id', 'n']);
  });
  it('writes an address that reads back the same, also with odd letters', () => {
    const address = addressOf('/tasks/:task_id', { task_id: 'a/b ü', from: 'x&y', none: null });
    expect(address).toBe('/tasks/a%2Fb%20%C3%BC?from=x%26y');
    expect(matchLink([{ from: 'l', route: 'task', path: '/tasks/:task_id' }], address)?.values).toEqual({ task_id: 'a/b ü', from: 'x&y' });
  });
});

describe('the gate', () => {
  it('signed out goes to the start, even with a missing value', () => {
    expect(askGate({ route: route({}), wrong: ['id'], person: null, navigation })).toMatchObject({ route: 'welcome', why: 'signed_out' });
  });
  it('a wrong role goes to its own first place', () => {
    expect(askGate({ route: route({ roles: ['helper'] }), wrong: [], person: owner, navigation })).toMatchObject({ route: 'list', why: 'not_allowed' });
  });
  it('the app\'s own gate wins over the plain place, but null never opens a protected screen', () => {
    expect(askGate({ route: route({}), wrong: [], person: null, navigation, gate: () => 'choose_name' })).toMatchObject({ route: 'choose_name' });
    expect(askGate({ route: route({}), wrong: [], person: null, navigation, gate: () => null })).toMatchObject({ route: 'welcome' });
  });
  it('a missing value opens the fallback; a place that sends to itself stops', () => {
    expect(askGate({ route: route({ fallback: 'list' }), wrong: ['id'], person: owner, navigation })).toMatchObject({ route: 'list', why: 'missing' });
    expect(askGate({ route: route({ name: 'welcome' }), wrong: [], person: null, navigation })).toEqual({ kind: 'stop', why: 'nowhere' });
  });
  it('opens when all is well, and needs no sign-in where the route needs none', () => {
    expect(askGate({ route: route({}), wrong: [], person: owner, navigation })).toEqual({ kind: 'open' });
    expect(askGate({ route: route({ signIn: 'either', roles: ['owner'] }), wrong: [], person: null, navigation })).toEqual({ kind: 'open' });
  });
  it('stops a circle after three redirects, and counts anew after a screen opened', () => {
    const limit = createRedirectLimit(3);
    expect([1, 2, 3, 4].map(() => limit.redirect('a', 'b'))).toEqual([true, true, true, false]);
    limit.opened();
    expect(limit.redirect('a', 'b')).toBe(true);
  });
});

describe('jumps and links', () => {
  it('ignores the same jump during a transition, not another one and not a later one', () => {
    const lock = createJumpLock(600);
    expect([lock.take('/a', 0), lock.take('/a', 100), lock.take('/b', 100), lock.take('/b', 800)]).toEqual([true, false, true, true]);
    lock.arrived();
    expect(lock.take('/b', 810)).toBe(true);
  });
  it('reads web addresses, the app\'s own scheme and plain paths alike', () => {
    for (const a of ['https://x.org/join/k1?y=1', 'moves://join/k1?y=1', '/join/k1?y=1#z']) {
      expect(splitAddress(a, 'moves')).toEqual({ path: '/join/k1', query: { y: '1' } });
    }
  });
  it('a fixed word wins over a place for a value; an unknown path is no link', () => {
    const links = [{ from: 'l', route: 'show', path: '/t/:id' }, { from: 'l', route: 'new', path: '/t/new' }];
    expect(matchLink(links, '/t/new')?.route).toBe('new');
    expect(matchLink(links, '/t/5')).toMatchObject({ route: 'show', values: { id: '5' } });
    expect(matchLink(links, '/other')).toBeNull();
  });
});

it('a long name in the bar drops its time phrase, and a bar with nowhere to go is left out', () => {
  expect(['Classes this week', 'My bookings', 'Profile', 'What is on today', 'Shopping basket'].map(barName)).toEqual(['Classes', 'My bookings', 'Profile', 'What is on', 'Shopping basket']);
  expect(barLeads(['home'], 'home')).toBe(false);
  expect(barLeads(['home'], 'settings')).toBe(true); // a page that shows the bar without being in it: it leads home
  expect(barLeads(['home', 'profile'], 'home')).toBe(true);
  expect(barLeads([], 'home')).toBe(false);
});
