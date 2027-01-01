/** The layout of app/(main): every main place of every role as a tab; the bar shows only the person's own. */
import * as kit from '@kit';
import { Tabs } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { ComponentType } from 'react';
import { Bar as ReadyBar } from '../../frontend/base/Bar';
import { Hub, SideMenu } from '../../frontend/base/Places';
import { front } from '../app/moving/front';
import { allRoutes, jumpTo, nav } from '../app/moving/go';
import { barLeads, barName, tabName } from '../app/moving/values';
import { hasWord, sayAny } from '../app/words/say';
import { ownBar, type BarPart } from './bar-parts';
import { me } from './seam';

export interface Place { route: string; label: string; testID: string; active: boolean }
export interface BarProps { places: readonly Place[]; onGo: (route: string) => void }

type KitBar = ComponentType<BarProps> & BarPart;
/** The app's own bar (a part named PlaceBar, TabBar …, see bar-parts.ts) when it draws the places, else the ready one of frontend/base. */
export const barFor = (parts: Record<string, KitBar | undefined>): ComponentType<BarProps> => ownBar(parts) ?? ReadyBar;
const Drawn = barFor(kit as unknown as Record<string, KitBar | undefined>);

/** The places of a role, at most 5 in a bar and 8 otherwise; without a role those of the only role there is. Empty: no bar. */
export function placesFor(role: string | null): string[] {
  const all = Object.values(nav.places);
  const mine = role ? nav.places[role] : all.length === 1 ? all[0] : undefined;
  return (mine ?? []).slice(0, nav.kind === 'bottom-bar' ? 5 : 8);
}

export function MainBar() {
  const person = useSyncExternalStore(me.subscribe, me.get, me.get);
  const { route } = front.useValue();
  const names = placesFor(person?.role ?? null);
  if (nav.kind === 'none' || !barLeads(names, route)) return null;
  const places = names.map((name) => ({
    route: name, active: name === route, testID: `bar.${name}`,
    label: hasWord(`bar.${name}`) ? sayAny(`bar.${name}`) : barName(allRoutes[name]?.title ?? name),
  }));
  // the app's own bar part draws a bar; the two other kinds have ready parts
  const Places = nav.kind === 'side-menu' ? SideMenu : nav.kind === 'hub' ? Hub : Drawn;
  return <Places places={places} onGo={(name) => void jumpTo(name)} />;
}

export function MainPlaces() {
  // Every main screen is declared by name: Expo Router's Tabs draws only declared screens, and nothing at all with none.
  const tabs = Object.values(allRoutes).filter((route) => route.main).map((route) => tabName(route.path));
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => <MainBar />}>
      {tabs.map((name) => <Tabs.Screen key={name} name={name} />)}
    </Tabs>
  );
}
