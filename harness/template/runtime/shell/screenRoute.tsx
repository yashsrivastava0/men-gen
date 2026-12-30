/** `screenRoute(name, Screen)`: the frame around every screen. Checks, values, error fence, testID (design 3.2). */
import { sharedSpecs } from '@generated/shared-values';
import * as rules from '@rules';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { ComponentType } from 'react';
import { View } from 'react-native';
import { front, takeOrigin } from '../app/moving/front';
import type { Origin } from '../app/moving/front';
import { askGate, createRedirectLimit } from '../app/moving/gate-order';
import { allRoutes, jumpLock, jumpTo, nav } from '../app/moving/go';
import { host } from '../app/moving/host';
import type { Person } from '../app/moving/host';
import { parseValues } from '../app/moving/values';
import type { Values } from '../app/moving/values';
import { announce } from '../app/words/toasts';
import { useLook } from '../app/words/look';
import { hasWord, sayAny } from '../app/words/say';
import type { SharedSpec } from '../contract';
import { ErrorFence, Plain } from './ErrorPage';
import { enterScreen, me, screenLeft } from './seam';

type Gate = (q: { route: string; user: Person | null; role: string | null; shared: Record<string, unknown> }) => string | null;
const redirects = createRedirectLimit(3);
const emptied = Object.values(sharedSpecs as Record<string, SharedSpec>).filter((s) => s.emptyOn.includes('screen_left')).map((s) => s.name);

export function screenRoute<P extends object>(routeName: string, Screen: ComponentType<P>): ComponentType {
  const route = allRoutes[routeName];
  if (!route) throw new Error(`No route is named "${routeName}". Generate the routes again.`);

  function Frame() {
    const raw = useLocalSearchParams() as Values;
    const { colour } = useLook();
    const person = useSyncExternalStore(me.subscribe, me.get, me.get);
    const [state, setState] = useState<'waiting' | 'open' | 'stopped'>('waiting');
    const [origin] = useState<Origin>(() => takeOrigin(routeName));
    const asText = JSON.stringify(raw);
    const { values, wrong } = parseValues(route!.needs, raw);

    // On every focus, not only on entry: the browser's back button can return here after a sign-out.
    useFocusEffect(useCallback(() => {
      const now = parseValues(route!.needs, JSON.parse(asText) as Values);
      const user = me.get();
      // `unknown` first: what the rules worker's file exports is not known here, and a direct cast is a type error
      const own = (rules as unknown as { gate?: Gate }).gate;
      const answer = askGate({
        route: route!, wrong: now.wrong, person: user, navigation: nav,
        gate: own ? () => own({ route: routeName, user, role: user?.role ?? null, shared: host.shared() }) : undefined,
      });
      if (answer.kind === 'elsewhere' && redirects.redirect(routeName, answer.route)) {
        host.log('redirect', { from: routeName, to: answer.route, why: answer.why, wrong: now.wrong });
        const line = route!.whenMissingKey;
        if (answer.why === 'missing' && line && hasWord(line)) announce(sayAny(line), { show: true, testID: `${route!.screen}.when_missing` });
        setState('waiting');
        jumpLock.arrived();
        jumpTo(answer.route, {}, { replace: true });
        return undefined;
      }
      if (answer.kind !== 'open') {
        host.log('redirect_circle', { route: routeName, trail: redirects.trail() });
        redirects.opened();
        setState('stopped');
        return undefined;
      }
      redirects.opened();
      jumpLock.arrived();
      front.set({ route: routeName, screen: route!.screen, values: now.values, origin });
      host.log('screen', { screen: route!.screen, route: routeName, from: origin });
      setState('open');
      return enterScreen(); // its timers end when another screen comes to the front
    }, [asText, origin, person?.id, person?.role]));

    useEffect(() => () => screenLeft(emptied), []);

    const ground = { flex: 1, backgroundColor: colour.ground ?? 'transparent' } as const;
    if (state === 'stopped') {
      return <Plain testID={`${route!.screen}.stopped`} title="This page cannot open right now."
        buttons={[{ label: 'Start again', testID: `${route!.screen}.start_again`, run: () => jumpTo(nav.start, {}, { first: true }) }]} />;
    }
    // A signed-out person never sees one frame of a protected screen.
    if (state === 'waiting' || wrong.length > 0 || (route!.signIn === 'needed' && !person)) return <View style={ground} />;
    return (
      <View testID={route!.screen} style={ground}>
        <ErrorFence where={route!.screen}>
          <Screen key={person?.id ?? 'nobody'} {...(values as P)} />
        </ErrorFence>
      </View>
    );
  }
  Frame.displayName = `Route(${routeName})`;
  return Frame;
}
