/**
 * The frame of every screen: safe area, keyboard, scrolling, a head that stays, a foot that sits on the keyboard, pull
 * to refresh and the arriving motion. A screen never handles any of these itself (design 3.2).
 */
import { useState, type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@theme';
import { Appear } from '../motion/Appear';
import { HeaderBar, LargeTitle, hasLargeTitle, headerFloats, type ScreenHeader } from './Header';

export interface ScreenProps {
  /** the screen's book ID, for example SCR-007 */
  testID: string;
  children: ReactNode;
  /** the way back and the title; see ScreenHeader */
  header?: ScreenHeader;
  /** stays at the top, under the header */
  head?: ReactNode;
  /** stays at the bottom, on top of the keyboard */
  foot?: ReactNode;
  /** false: the content fills the screen and does not scroll (a List inside scrolls itself) */
  scroll?: boolean;
  /** room at the sides and between the children, in steps of the look's spacing; left out: 16 to 24 points, by the look */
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

export function Screen({ testID, children, header, head, foot, scroll = true, pad, gap, onRefresh, refreshing = false, aboveBar, arrive = 'enter', className, style, contentStyle }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = aboveBar ? 0 : insets.bottom;
  const [scrolled, setScrolled] = useState(false);
  // Past this the large title is gone, so the bar takes it over; a small title only needs its line.
  const onScroll = header ? (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const past = event.nativeEvent.contentOffset.y > (header.large ? 44 : 4);
    if (past !== scrolled) setScrolled(past);
  } : undefined;
  // Generous margins are most of what makes a screen look considered; a look with a very small or large step keeps within bounds.
  const room = pad === undefined ? Math.min(24, Math.max(16, theme.space(2))) : theme.space(pad);
  const between = gap === undefined ? Math.min(24, Math.max(12, theme.space(2))) : theme.space(gap);
  const inside: ViewStyle = { paddingHorizontal: room, paddingTop: room, paddingBottom: room + (foot ? 0 : bottom), gap: between };
  const shown = hasLargeTitle(header) ? <><LargeTitle header={header} />{children}</> : children;
  const content = arrive === false
    ? <View style={[inside, scroll ? null : { flex: 1 }, contentStyle]}>{shown}</View>
    : <Appear motion={arrive} way={theme.transition} style={[inside, scroll ? null : { flex: 1 }, contentStyle]}>{shown}</Appear>;
  const body = (
    <>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScroll={onScroll}
          scrollEventThrottle={16}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.tone.onGround} colors={[theme.tone.onGround]} /> : undefined}
        >
          {content}
        </ScrollView>
      ) : content}
      {foot ? <View style={{ paddingHorizontal: room, paddingTop: theme.space(1), paddingBottom: theme.space(1) + bottom }}>{foot}</View> : null}
    </>
  );
  return (
    <View testID={testID} role="main" className={className} style={[{ flex: 1, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }, className?.includes('bg-') ? null : { backgroundColor: theme.tone.ground }, style]}>
      {header && !headerFloats(header) ? <HeaderBar header={header} scrolled={scrolled} /> : null}
      {/* the head keeps the side room of the page, as the content and the foot do */}
      {head ? <View style={{ paddingHorizontal: room, paddingTop: header ? 0 : room, gap: between }}>{head}</View> : null}
      <View style={{ flex: 1 }}>
        {header && headerFloats(header) ? <HeaderBar header={header} scrolled={scrolled} /> : null}
        {Platform.OS === 'web' ? <View style={{ flex: 1 }}>{body}</View> : <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>{body}</KeyboardAvoidingView>}
      </View>
    </View>
  );
}
