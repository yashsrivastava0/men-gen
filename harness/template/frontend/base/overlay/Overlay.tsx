/**
 * What lies on top of a screen, drawn with React Native's Modal: a Dialog everywhere, and in the web preview a Sheet too
 * (a phone's Sheet is TrueSheet, Sheet.tsx). The Modal keeps the focus inside and gives it back on the web; Escape,
 * Android back and a touch beside it close it, unless `held`.
 */
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@theme';
import { useMotion } from '../motion/motion';

export interface SheetProps {
  testID: string;
  open: boolean;
  onClose: () => void;
  /** what a screen reader calls it */
  label: string;
  children: ReactNode;
  /** stays below the scrolling part */
  foot?: ReactNode;
  /** only an answer inside closes it */
  held?: boolean;
  scroll?: boolean;
  motion?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

/** On the gallery page a dialog is drawn where it stands, without its veil: on top of everything it would hide the other parts. */
export const InPlace = createContext(false);

export function Overlay({ place, ...p }: SheetProps & { place: 'below' | 'middle' }) {
  const here = useContext(InPlace);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const move = useMotion(p.motion ?? 'enter');
  const shown = useSharedValue(0);
  const { open } = p;
  useEffect(() => {
    if (!open) { shown.set(0); return; }
    move.started();
    shown.set(move.to(1));
  }, [open, move, shown]);
  const veil = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value) * 0.45 }));
  const body = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value * 2), transform: [{ translateY: (1 - shown.value) * (place === 'below' ? 60 : 12) }] }));
  const close = () => { if (!p.held) p.onClose(); };
  const corner = theme.radius.l;
  const shape: ViewStyle = place === 'below'
    ? { borderTopStartRadius: corner, borderTopEndRadius: corner, paddingBottom: theme.space(1) + insets.bottom, alignSelf: 'stretch' }
    : { borderRadius: corner, marginHorizontal: theme.space(1), paddingBottom: theme.space(1), width: '90%', maxWidth: 420, alignSelf: 'center' };
  if (here) {
    return open ? (
      <View testID={p.testID} role="group" aria-label={p.label} className={p.className}
        style={[{ padding: theme.space(1), gap: theme.space(1), borderRadius: corner, backgroundColor: theme.tone.card }, theme.elevation(2), p.style]}>
        {p.children}
        {p.foot}
      </View>
    ) : null;
  }
  const content = (
    <View style={{ flex: 1, justifyContent: place === 'below' ? 'flex-end' : 'center', paddingTop: insets.top + theme.space(1) }}>
      {/* The veil has no place in the reading order: Escape, back and the buttons inside do the same. */}
      <Animated.View aria-hidden style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: theme.dark ? theme.tone.ground : theme.tone.onGround }, veil]}>
        <Pressable tabIndex={-1} accessible={false} style={{ flex: 1 }} onPress={close} />
      </Animated.View>
      <Animated.View
        testID={p.testID}
        role={place === 'middle' ? 'alertdialog' : 'dialog'}
        aria-modal
        aria-label={p.label}
        className={p.className}
        style={[{ maxHeight: '92%', flexShrink: 1, paddingTop: theme.space(1), paddingHorizontal: theme.space(1), gap: theme.space(1) }, p.className?.includes('bg-') ? null : { backgroundColor: theme.tone.card }, shape, p.style, body]}
      >
        {p.scroll === false ? p.children : <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: theme.space(1) }}>{p.children}</ScrollView>}
        {p.foot}
      </Animated.View>
    </View>
  );
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      {Platform.OS === 'web' ? content : <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>{content}</KeyboardAvoidingView>}
    </Modal>
  );
}
