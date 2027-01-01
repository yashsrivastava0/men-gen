/**
 * The other two ways between the main places, for `navigation.kind` side-menu and hub. Like Bar they know no route: they
 * draw the places they are given, the first being home, and say which one was touched.
 */
import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@theme';
import type { BarPlace, BarProps } from './Bar';
import { Txt } from './layout/Txt';
import { Icon } from './media/Icon';
import { Press } from './press/Press';

function Strip({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingBottom: Math.max(insets.bottom, 4), paddingHorizontal: theme.space(1), paddingTop: 4, borderTopWidth: 1, borderColor: theme.tone.line, backgroundColor: theme.tone.ground }}>
      {children}
    </View>
  );
}

function Entry({ place, onPress, wide }: { place: BarPlace; onPress: () => void; wide?: boolean }) {
  const theme = useTheme();
  return (
    <Press testID={place.testID ?? `bar.${place.route}`} role="menuitem" selected={place.active} label={place.label} onPress={onPress}
      style={[{ minHeight: 48, justifyContent: 'center', borderRadius: theme.radius.m, paddingHorizontal: theme.space(1) }, wide ? { width: '48%', minHeight: 64, borderWidth: 1, borderColor: theme.tone.line, alignItems: 'center' } : null]}>
      <Txt align={wide ? 'center' : 'start'} style={place.active ? { fontWeight: '700' } : null}>{place.label}</Txt>
    </Press>
  );
}

/** A slim "Menu" strip; the places stand in a panel that comes in from the side. */
export function SideMenu({ places, onGo, label = 'Menu' }: BarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  if (places.length === 0) return null;
  const here = places.find((p) => p.active)?.label ?? '';
  const go = (route: string) => { setOpen(false); onGo(route); };
  return (
    <Strip>
      <Press testID="nav.menu" role="button" label={label} onPress={() => setOpen(true)} style={{ minHeight: 48, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space(1) }}>
          <Icon name="menu" />
          <Txt>{here ? `${label} · ${here}` : label}</Txt>
        </View>
      </Press>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View testID="nav.menu.panel" role="menu" aria-label={label} style={{ width: '76%', maxWidth: 340, backgroundColor: theme.tone.card, paddingTop: insets.top + theme.space(1), paddingBottom: insets.bottom, paddingHorizontal: theme.space(0.5) }}>
            <ScrollView>
              {places.map((place) => <Entry key={place.route} place={place} onPress={() => go(place.route)} />)}
            </ScrollView>
          </View>
          <Pressable testID="nav.menu.close" accessibilityLabel="Close" onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
        </View>
      </Modal>
    </Strip>
  );
}

/** At home the other places stand as tiles; anywhere else one button leads back home. */
export function Hub({ places, onGo }: BarProps) {
  const theme = useTheme();
  const [home, ...others] = places;
  if (!home) return null;
  return (
    <Strip>
      {home.active ? (
        <View role="menu" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: theme.space(0.75), paddingVertical: theme.space(0.5) }}>
          {others.map((place) => <Entry key={place.route} place={place} wide onPress={() => onGo(place.route)} />)}
        </View>
      ) : (
        <Press testID={home.testID ?? `bar.${home.route}`} role="button" label={home.label} onPress={() => onGo(home.route)} style={{ minHeight: 48, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space(0.5) }}>
            <Icon name="chevron-left" />
            <Txt>{home.label}</Txt>
          </View>
        </Press>
      )}
    </Strip>
  );
}
