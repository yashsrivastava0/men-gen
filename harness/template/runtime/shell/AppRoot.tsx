/** The root layout: stored values first, then theme, screens, questions, messages, demo panel (design 3.2). */
import { app } from '@generated/app';
import '@generated/plurals';
import * as kit from '@kit';
import { Stack, useRootNavigationState } from 'expo-router';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect, useState, useSyncExternalStore } from 'react';
import type { ComponentType } from 'react';
import { Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { front } from '../app/moving/front';
import { nav } from '../app/moving/go';
import { host } from '../app/moving/host';
import { openLink } from '../app/moving/links';
import { openKept } from '../app/messages';
import { onNotificationTouch } from '../app/phone/notifications';
import { useLook } from '../app/words/look';
import { spoken } from '../app/words/toasts';
import { clearShell } from './clear';
import { ErrorFence } from './ErrorPage';
import { loadFonts } from './fonts';
import { listenForMessages, touchedOnPhone } from './inbox';
import { useTop } from '../../frontend/theme';
import { MainBar } from './MainPlaces';
import { connect, me, mode, RuntimeProvider, startRuntime } from './seam';
import { usePageOptions } from '../../frontend/base/motion/pages';
import { takeLink, takeStartLink } from './server-link';

connect();
const demo = mode === 'preview' || mode === 'test';
// Listening from the start: the preview page asks as soon as its frame has loaded. A production bundle does not hold it.
if (process.env.EXPO_OS === 'web' && typeof window !== 'undefined'
  && (process.env.EXPO_PUBLIC_MDE_MODE === 'preview' || process.env.EXPO_PUBLIC_MDE_MODE === 'test')) {
  (require('./pick') as typeof import('./pick')).listenForPick(window, () => front.get().screen);
}
const base = kit as unknown as Record<string, ComponentType | undefined>;
const AskHost = base.AskHost ?? Fragment;
const ToastHost = base.MessageHost ?? base.ToastHost ?? Fragment;
// `require` inside the condition: a production bundle does not hold the panel at all.
const DemoPanel: ComponentType | null = process.env.EXPO_PUBLIC_MDE_MODE === 'preview'
  ? (require('./demo-panel') as { DemoPanel: ComponentType }).DemoPanel : null;

export function AppRoot() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let here = true;
    // A phone reads the link that opened it first: it may carry the server's address. The web waits for nothing.
    const start = process.env.EXPO_OS === 'web' ? startRuntime() : takeStartLink().then(() => startRuntime());
    Promise.all([start, loadFonts()])
      .catch((error: unknown) => host.log('start_failed', { error: String(error) }))
      .finally(() => here && setReady(true));
    return () => {
      here = false;
    };
  }, []);
  if (!ready) return <View testID="app.starting" style={{ flex: 1 }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <RuntimeProvider>
            <ErrorFence where="app" canGoBack={false}><Inside /></ErrorFence>
          </RuntimeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Inside() {
  const { dark, colour } = useLook();
  const { route, screen } = front.useValue();
  const under = useTop(screen) ?? (dark ? 'dark' : 'light'); // the clock lies on the screen's band, or on the ground
  const person = useSyncExternalStore(me.subscribe, me.get, me.get);
  const pages = usePageOptions();
  const mounted = Boolean(useRootNavigationState()?.key);

  useEffect(() => {
    if (!mounted) return undefined;
    // Only now can `__mde.go` really go, so only now is it ready. A production bundle drops the file with the condition.
    if (process.env.EXPO_PUBLIC_MDE_MODE === 'preview' || process.env.EXPO_PUBLIC_MDE_MODE === 'test') {
      (require('./switches') as typeof import('./switches')).installShellSwitches();
    }
    const link = Linking.addEventListener('url', ({ url }) => {
      takeLink(url); // a new address of the server, from a QR code scanned while the app is open
      void openLink(url);
    });
    // The web's own address is opened by the router; on the phone a link of the table goes through its rule.
    if (process.env.EXPO_OS !== 'web') Linking.getInitialURL().then((url) => url && openLink(url)).catch(() => undefined);
    const stopTouch = onNotificationTouch(touchedOnPhone);
    const stopInbox = demo ? listenForMessages() : () => undefined;
    return () => {
      link.remove();
      stopTouch();
      stopInbox();
    };
  }, [mounted]);

  // Another person: nothing old may still ask or show; a message touched while signed out opens now.
  useEffect(() => {
    if (!person) return clearShell;
    openKept();
    return undefined;
  }, [person?.id]);

  return (
    <View style={{ flex: 1, backgroundColor: colour.ground ?? '#fff' }}>
      <StatusBar style={under === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colour.ground ?? '#fff' }, ...pages }} />
      {nav.barOn.includes(route) ? <MainBar /> : null}
      <AskHost />
      <ToastHost />
      <Spoken />
      {DemoPanel ? <DemoPanel /> : null}
    </View>
  );
}

/** What `announce` says, for a screen reader in the browser. */
function Spoken() {
  const { n, text } = spoken.useValue();
  if (process.env.EXPO_OS !== 'web') return null;
  return (
    <View style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }} accessibilityLiveRegion="polite">
      <Text key={n}>{text}</Text>
    </View>
  );
}
export const appName = app.name;
