/**
 * Pages side by side, one swipe each, with dots that show the place and go there. With `peek` the next page shows at
 * the side, which makes it a carousel. The scrolling is the system's own, so it feels as the phone does.
 */
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, useWindowDimensions, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { alpha, useTheme } from '@theme';
import { itemId } from '../ids';
import { useMotion } from '../motion/motion';
import { Press } from '../press/Press';
import { clamp } from './shared';

export interface PagerProps {
  testID: string;
  /** what the pages are */
  label: string;
  /** one child is one page */
  children: ReactNode;
  /** the page shown, from 0 */
  value: number;
  onChange: (page: number) => unknown;
  /** what a page and its dot are called, counted from 1, for example “Photo 2 of 3” */
  pageLabel: (page: number, of: number) => string;
  /** points of the next page that show at the side */
  peek?: number;
  /** between two pages, in steps of the look's spacing */
  gap?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

function Dot({ on }: { on: boolean }) {
  const theme = useTheme();
  const move = useMotion('swap');
  const share = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    if (share.value === (on ? 1 : 0)) return;
    move.started();
    share.set(move.to(on ? 1 : 0));
  }, [on, move, share]);
  const stretched = useAnimatedStyle(() => ({ width: 8 + share.value * 16 }));
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: on ? theme.tone.main : alpha(theme.tone.onGround, 0.2) }, stretched]} />;
}

export function Pager({ testID, label, children, value, onChange, pageLabel, peek = 0, gap = 1, className, style }: PagerProps) {
  const theme = useTheme();
  const move = useMotion('swap');
  const window = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const pages = Children.toArray(children);
  const count = pages.length;
  const at = clamp(value, 0, Math.max(0, count - 1));
  const beside = count > 1 ? peek : 0;
  const between = theme.space(gap);
  const room = width || window.width;
  const pageWidth = room - beside;
  const step = pageWidth + between;
  // The last page ends at the right edge, so the one before it shows at the left.
  const most = Math.max(0, count * step - between - room);
  const bleed = theme.space(2); // room for the shadow of a raised page, which the scrolling would cut off

  const scroller = useRef<ScrollViewInstance>(null);
  const stands = useRef(0); // the page the view is on
  const going = useRef<number | null>(null); // the page it was sent to, while it travels there
  const placed = useRef(0); // the width it was last placed for
  useEffect(() => {
    if (!width) return;
    const resized = placed.current !== width;
    if (!resized && stands.current === at) return;
    placed.current = width;
    stands.current = at;
    going.current = resized ? null : at;
    if (!resized) move.started();
    scroller.current?.scrollTo({ x: Math.min(at * step, most), animated: !resized && !move.still });
  }, [at, width, step, most, move]);
  const byHand = () => { going.current = null; };

  return (
    <View testID={testID} role="region" aria-label={label} className={className} style={[{ gap: theme.space(0.5), alignSelf: 'stretch' }, style]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <ScrollView testID={`${testID}.pages`} ref={scroller} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
        snapToInterval={step} decelerationRate="fast" keyboardShouldPersistTaps="handled" onScrollBeginDrag={byHand} onTouchStart={byHand}
        {...((Platform.OS === 'web' ? { onWheel: byHand } : null) as object | null)}
        style={[{ flexGrow: 0, marginVertical: -bleed }, Platform.OS === 'web' ? { scrollSnapType: 'x mandatory' } as unknown as ViewStyle : null]}
        contentContainerStyle={{ gap: between, paddingVertical: bleed }}
        onScroll={(event) => {
          const x = event.nativeEvent.contentOffset.x;
          if (going.current !== null) {
            if (Math.abs(x - Math.min(going.current * step, most)) < 2) going.current = null;
            return;
          }
          const page = most > 0 && x >= most - 2 ? count - 1 : clamp(Math.round(x / step), 0, count - 1);
          if (page !== stands.current) { stands.current = page; onChange(page); }
        }}>
        {pages.map((page, n) => (
          <View key={n} role="group" aria-label={pageLabel(n + 1, count)} style={[{ width: pageWidth }, Platform.OS === 'web' ? { scrollSnapAlign: 'start' } as unknown as ViewStyle : null]}>
            {page}
          </View>
        ))}
      </ScrollView>
      {count > 1 ? (
        <View role="tablist" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', direction: 'ltr' }}>
          {pages.map((_, n) => (
            <Press key={n} testID={itemId(testID, String(n))} label={pageLabel(n + 1, count)} role="tab" selected={n === at} onPress={() => onChange(n)} veil={false}
              style={{ width: 44, height: 44, alignItems: 'center' }}>
              <Dot on={n === at} />
            </Press>
          ))}
        </View>
      ) : null}
    </View>
  );
}
