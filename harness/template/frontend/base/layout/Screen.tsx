/**
 * The frame of every screen: safe area, keyboard, scrolling, a head that stays, a foot that sits on the keyboard, pull
 * to refresh and the arriving motion. A screen never handles any of these itself (design 3.2).
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isDark, sayTop, useTheme } from '@theme';
import { Appear } from '../motion/Appear';
import { Band, Folding, bandTone, type ScreenBand } from './Band';
import { HEADER_HEIGHT, HeaderBar, LargeTitle, hasLargeTitle, headerFloats, type ScreenHeader } from './Header';
import { SideRoom } from './on';
import { PageScroll, usePageArt } from './page';

export interface ScreenProps {
  /** the screen's book ID, for example SCR-007 */
  testID: string;
  children: ReactNode;
  /** the way back and the title; see ScreenHeader */
  header?: ScreenHeader;
  /** a coloured top from edge to edge that holds the title and what leads the page; see ScreenBand. A main place has the
   * look's own by itself; what is given here is added to it. false: none */
  band?: ScreenBand | false;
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

export function Screen({ testID, children, header, band: given, head, foot, scroll = true, pad, gap, onRefresh, refreshing = false, aboveBar, arrive = 'enter', className, style, contentStyle }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = aboveBar ? 0 : insets.bottom;
  const [scrolled, setScrolled] = useState(false);
  // Past this the large title is gone, so the bar takes it over; a small title only needs its line.
  const onScroll = header ? ({ nativeEvent: at }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (folds) return folding(at.contentOffset.y, at.contentSize.height - at.layoutMeasurement.height);
    const past = at.contentOffset.y > (header.large ? 44 : 4);
    if (past !== scrolled) setScrolled(past);
  } : undefined;
  // Generous margins are most of what makes a screen look considered; a look with a very small or large step keeps within bounds.
  const room = pad === undefined ? Math.min(24, Math.max(16, theme.space(2))) : theme.space(pad);
  const between = gap === undefined ? Math.min(24, Math.max(12, theme.space(2))) : theme.space(gap);
  const inside: ViewStyle = { paddingHorizontal: room, paddingTop: room, paddingBottom: room + (foot ? 0 : bottom), gap: between };
  const art = usePageArt();
  const main = !!header?.large;
  const { top } = theme;
  const band: ScreenBand | null = given === false || (!given && !(main && top.band)) ? null
    : { pattern: top.pattern, strength: top.strength, round: top.round, ...(main ? { art } : {}), ...given };
  const on = band ? bandTone(band) : 'ground';
  const title = hasLargeTitle(header) ? <LargeTitle header={header} on={on} /> : null;
  // The top scrolls away with the page. Where something below it stays, or a list scrolls itself, it folds down to the bar instead:
  // only when there is more to show than the top is high, so that folding cannot bring the list back to its start.
  const folds = !!band && !!title && (!scroll || !!head);
  const folding = useCallback((offset: number, spare: number) => setScrolled((now) => (now ? offset > 2 : offset > 24 && spare > 240)), []);
  const shown = title && !band ? <>{title}{children}</> : children;
  const under = band ? (isDark(theme.tone[on]) ? 'dark' : 'light') : null;
  useEffect(() => {
    sayTop(testID, under);
    return () => sayTop(testID, null);
  }, [testID, under]);
  const content = arrive === false
    ? <View style={[inside, scroll ? null : { flex: 1 }, contentStyle]}>{shown}</View>
    : <Appear motion={arrive} way={theme.transition} style={[inside, scroll ? null : { flex: 1 }, contentStyle]}>{shown}</Appear>;
  const bar = header ? HEADER_HEIGHT : 0;
  const topOf = band ? <Band band={band} title={title} room={room} between={between} above={insets.top + (header && !headerFloats(header) ? bar : 0)} /> : null;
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
          {band && !folds ? topOf : null}
          {content}
        </ScrollView>
      ) : (
        <PageScroll.Provider value={folds ? folding : null}>
          {band && !folds ? topOf : null}
          {content}
        </PageScroll.Provider>
      )}
      {foot ? <View style={{ paddingHorizontal: room, paddingTop: theme.space(1), paddingBottom: theme.space(1) + bottom }}>{foot}</View> : null}
    </>
  );
  return (
    <SideRoom.Provider value={room}><View testID={testID} role="main" className={className} style={[{ flex: 1, paddingTop: band ? 0 : insets.top, paddingLeft: insets.left, paddingRight: insets.right }, className?.includes('bg-') ? null : { backgroundColor: theme.tone.ground }, style]}>
      {band ? (header ? <HeaderBar header={header} scrolled={scrolled} on={on} above={insets.top} />
        : <View aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, height: insets.top, backgroundColor: theme.tone[on] }} />) : null}
      {folds ? <Folding folded={scrolled} small={insets.top + bar}>{topOf}</Folding> : null}
      {header && !band && !headerFloats(header) ? <HeaderBar header={header} scrolled={scrolled} /> : null}
      {/* the head keeps the side room of the page, as the content and the foot do */}
      {head ? <View style={{ paddingHorizontal: room, paddingTop: header && !band ? 0 : room, gap: between }}>{head}</View> : null}
      <View style={{ flex: 1 }}>
        {header && !band && headerFloats(header) ? <HeaderBar header={header} scrolled={scrolled} /> : null}
        {Platform.OS === 'web' ? <View style={{ flex: 1 }}>{body}</View> : <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>{body}</KeyboardAvoidingView>}
      </View>
    </View></SideRoom.Provider>
  );
}
