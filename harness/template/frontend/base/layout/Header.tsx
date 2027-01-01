/**
 * The top of a screen: the way back, the title, one or two signs on the right. With `large` the title stands big at the
 * start of the page, scrolls away, and comes back small in the bar. A screen asks for it with `<Screen header={…}>`.
 */
import { useEffect, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useTheme, type Tones } from '@theme';
import { Icon } from '../media/Icon';
import { useMotion } from '../motion/motion';
import { IconButton } from '../press/IconButton';
import { goBack } from '../runtime-link';
import { Letters, lettersOn } from './on';
import { Txt } from './Txt';

export interface ScreenHeader {
  /** left out when the page draws its own title block and only needs the way back */
  title?: string;
  /** of the title words */
  testID?: string;
  /** the way back: the book's ID and words for it; it goes one page back unless `onPress` says otherwise */
  back?: { testID: string; label: string; onPress?: () => unknown };
  /** the title stands big on the page and comes into the bar when the page is scrolled: for the main places */
  large?: boolean;
  /** one quiet line under a large title */
  line?: string;
  lineTestID?: string;
  /** one or two IconButtons on the right */
  side?: ReactNode;
}

export const HEADER_HEIGHT = 52;

/** A large title with nothing beside it needs no bar until it has scrolled away. */
export const headerFloats = (header: ScreenHeader): boolean => !!header.large && !header.back && !header.side;
export const hasLargeTitle = (header: ScreenHeader | undefined): header is ScreenHeader => !!header?.large && !!header.title;

/** `on`: the surface it lies on, when the screen has a coloured band; it lies over the band then, with the clock `above` it */
export function HeaderBar({ header, scrolled, on = 'ground', above = 0 }: { header: ScreenHeader; scrolled: boolean; on?: keyof Tones; above?: number }) {
  const theme = useTheme();
  const move = useMotion('swap');
  const floats = headerFloats(header);
  const over = on !== 'ground';
  const shown = !header.large || scrolled;
  const opacity = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    move.started();
    opacity.set(move.to(shown ? 1 : 0));
  }, [shown]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const centred = Platform.OS === 'ios';
  const title = header.title ? (
    <Txt role="heading" lines={1} heading={header.large ? undefined : 1} testID={header.large ? undefined : header.testID}
      align={centred ? 'center' : 'start'} style={{ fontSize: Math.min(theme.letters('heading').fontSize ?? 18, 19), lineHeight: undefined }}>
      {header.title}
    </Txt>
  ) : null;
  const bar = (
    <Letters.Provider value={lettersOn(on)}><View style={{
      height: HEADER_HEIGHT + above, paddingTop: above, flexDirection: 'row', alignItems: 'center', gap: theme.space(0.5), paddingHorizontal: theme.space(0.5),
      backgroundColor: over && !scrolled ? 'transparent' : theme.tone[on], borderBottomWidth: over ? 0 : 1, borderBottomColor: scrolled ? theme.tone.line : 'transparent',
    }}>
      {header.back ? (
        <IconButton testID={header.back.testID} label={header.back.label} onPress={header.back.onPress ?? goBack}
          icon={<Icon name={Platform.OS === 'ios' ? 'chevron-left' : 'arrow-left'} size={24} />} />
      ) : <View style={{ width: centred && header.side ? 44 : theme.space(1.5) }} />}
      {/* The small copy of a large title is for the eye only: the large one is the heading. */}
      <Animated.View style={[{ flex: 1 }, fade]} aria-hidden={header.large ? true : undefined}>{title}</Animated.View>
      {header.side ? <View style={{ flexDirection: 'row', alignItems: 'center' }}>{header.side}</View> : <View style={{ width: centred && header.back ? 44 : theme.space(1.5) }} />}
    </View></Letters.Provider>
  );
  if (!floats) return over ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }}>{bar}</View> : bar;
  // Over the page, and out of the way of the finger.
  return <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, pointerEvents: 'none', opacity: scrolled ? 1 : 0 }}>{bar}</View>;
}

export function LargeTitle({ header, on = 'ground' }: { header: ScreenHeader; on?: keyof Tones }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space(0.5) }}>
      <Txt role="display" heading={1} testID={header.testID}>{header.title}</Txt>
      {header.line ? <Txt tone={on === 'ground' ? 'quiet' : undefined} testID={header.lineTestID}>{header.line}</Txt> : null}
    </View>
  );
}
