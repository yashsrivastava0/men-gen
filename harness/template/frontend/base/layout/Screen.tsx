/**
 * The frame of every screen: safe area, keyboard, scrolling, a head that stays, a foot that sits on the keyboard, pull
 * to refresh and the arriving motion. A screen never handles any of these itself (design 3.2).
 */
import type { ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@theme';
import { Appear } from '../motion/Appear';

export interface ScreenProps {
  /** the screen's book ID, for example SCR-007 */
  testID: string;
  children: ReactNode;
  /** stays at the top */
  head?: ReactNode;
  /** stays at the bottom, on top of the keyboard */
  foot?: ReactNode;
  /** false: the content fills the screen and does not scroll (a List inside scrolls itself) */
  scroll?: boolean;
  /** room at the sides and between the children, in steps of the look's spacing */
  pad?: number;
  gap?: number;
  /** pull to refresh, only when both are given */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** the main-places bar stands below: it keeps the lower safe area itself */
  aboveBar?: boolean;
  /** name of the motion style the content arrives with; false: none */
  arrive?: string | false;
  className?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function Screen({ testID, children, head, foot, scroll = true, pad = 1, gap = 1, onRefresh, refreshing = false, aboveBar, arrive = 'enter', className, style, contentStyle }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = aboveBar ? 0 : insets.bottom;
  const inside: ViewStyle = { paddingHorizontal: theme.space(pad), paddingTop: theme.space(pad), paddingBottom: theme.space(pad) + (foot ? 0 : bottom), gap: theme.space(gap) };
  const content = arrive === false
    ? <View style={[inside, scroll ? null : { flex: 1 }, contentStyle]}>{children}</View>
    : <Appear motion={arrive} style={[inside, scroll ? null : { flex: 1 }, contentStyle]}>{children}</Appear>;
  const body = (
    <>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.tone.onGround} colors={[theme.tone.onGround]} /> : undefined}
        >
          {content}
        </ScrollView>
      ) : content}
      {foot ? <View style={{ paddingHorizontal: theme.space(pad), paddingTop: theme.space(0.5), paddingBottom: theme.space(0.5) + bottom }}>{foot}</View> : null}
    </>
  );
  return (
    <View testID={testID} role="main" className={className} style={[{ flex: 1, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }, className?.includes('bg-') ? null : { backgroundColor: theme.tone.ground }, style]}>
      {head}
      {Platform.OS === 'web' ? <View style={{ flex: 1 }}>{body}</View> : <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>{body}</KeyboardAvoidingView>}
    </View>
  );
}
