/** The layout of app/(main): every main place of every role as a tab; the bar shows only the person's own. */
import * as kit from '@kit';
import { Tabs } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { ComponentType } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { front } from '../app/moving/front';
import { allRoutes, jumpTo, nav } from '../app/moving/go';
import { tabName } from '../app/moving/values';
import { useLook } from '../app/words/look';
import { hasWord, sayAny } from '../app/words/say';
import { me } from './seam';

export interface Place { route: string; label: string; testID: string; active: boolean }
export interface BarProps { places: readonly Place[]; onGo: (route: string) => void }

/**
 * The app's own bar when the kit has one named PlaceBar or Bar, else the ready one of frontend/base, else the plain one below.
 * A part that is still the stub code wrote (`isStub`) draws its name and no place to press, so it is passed over.
 */
const parts = kit as unknown as Record<string, (ComponentType<BarProps> & { isStub?: boolean }) | undefined>;
const OwnBar = [parts.PlaceBar, parts.Bar].find((part) => part && !part.isStub);

/** The places of a role, at most 5; without a role those of the only role there is. Empty: no bar. */
export function placesFor(role: string | null): string[] {
  const all = Object.values(nav.places);
  const mine = role ? nav.places[role] : all.length === 1 ? all[0] : undefined;
  return (mine ?? []).slice(0, 5);
}

export function MainBar() {
  const person = useSyncExternalStore(me.subscribe, me.get, me.get);
  const { route } = front.useValue();
  const names = placesFor(person?.role ?? null);
  if (nav.kind === 'none' || names.length === 0) return null;
  const places = names.map((name) => ({
    route: name, active: name === route, testID: `bar.${name}`,
    label: hasWord(`bar.${name}`) ? sayAny(`bar.${name}`) : allRoutes[name]?.title ?? name,
  }));
  const Drawn = OwnBar ?? PlainBar;
  return <Drawn places={places} onGo={(name) => void jumpTo(name)} />;
}

function PlainBar({ places, onGo }: BarProps) {
  const { colour } = useLook();
  const { bottom } = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingBottom: bottom, backgroundColor: colour.ground ?? '#fff' }}>
      {places.map((p) => (
        <Pressable key={p.route} testID={p.testID} onPress={() => onGo(p.route)} accessibilityRole="tab" accessibilityState={{ selected: p.active }}
          style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
          <Text numberOfLines={2} style={{ textAlign: 'center', fontWeight: p.active ? '700' : '400', color: (p.active ? colour.main : colour.letters) ?? '#111' }}>{p.label}</Text>
        </Pressable>
      ))}
    </View>
  );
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
