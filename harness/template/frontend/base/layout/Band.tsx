/**
 * The coloured top of a screen: it runs from edge to edge and up under the phone's clock, holds the title and what leads
 * the page, and can carry a pattern and one large drawing. A screen asks for it with `<Screen band={…}>`.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useTheme, type PatternKind, type Tones } from '@theme';
import { Marks } from '../effects/PatternSurface';
import { useMotion } from '../motion/motion';
import { Letters, lettersOn } from './on';

export interface ScreenBand {
  /** the surface; left out: the app's own colour, deep in the dark */
  tone?: keyof Tones;
  pattern?: PatternKind | null;
  /** how strongly the pattern is seen, 0 to 1 */
  strength?: number;
  /** one large drawing or picture at the end side, cut by the lower edge; decoration, 120 to 200 points wide. On a main place the kit's TopArt stands there by itself; null: none */
  art?: ReactNode;
  /** under the title: the figure, the sentence or the action that leads the page */
  children?: ReactNode;
  /** the lower corners: the look's large corner, or none */
  round?: boolean;
}

export const bandTone = (band: ScreenBand): keyof Tones => band.tone ?? 'band';

/** `above`: room for the phone's clock and for the way back, which lie on it */
export function Band({ band, title, room, between, above }: { band: ScreenBand; title: ReactNode; room: number; between: number; above: number }) {
  const theme = useTheme();
  const tone = bandTone(band);
  const corner = band.round ? theme.radius.l : 0;
  const art = theme.largeText ? null : band.art; // very large words need the whole width
  return (
    <>
      {/* pulled down, the page shows the band's own colour above it, not the ground */}
      <View aria-hidden style={{ position: 'absolute', top: -400, height: 401, left: 0, right: 0, backgroundColor: theme.tone[tone] }} />
      <View style={{ backgroundColor: theme.tone[tone], overflow: 'hidden', borderBottomLeftRadius: corner, borderBottomRightRadius: corner }}>
        {band.pattern ? <Marks kind={band.pattern} on={tone} strength={band.strength} /> : null}
        {art ? <View aria-hidden style={{ position: 'absolute', end: -theme.space(1), bottom: -theme.space(2), pointerEvents: 'none' }}>{art}</View> : null}
        <Letters.Provider value={lettersOn(tone)}>
          <View style={{ paddingHorizontal: room, paddingTop: above + theme.space(1), paddingBottom: room, gap: between / 2, paddingEnd: art ? '38%' : room, minHeight: art ? 148 + above : undefined, justifyContent: 'flex-end' }}>
            {title}
            {band.children}
          </View>
        </Letters.Provider>
      </View>
    </>
  );
}

/** Above a list that scrolls itself the top folds down to the height of the small bar, and opens again at the start. */
export function Folding({ folded, small, children }: { folded: boolean; small: number; children: ReactNode }) {
  const move = useMotion('swap');
  const full = useRef(0);
  const height = useSharedValue(-1);
  useEffect(() => {
    if (!full.current) return;
    move.started();
    if (height.value < 0) height.set(full.current);
    height.set(move.to(folded ? small : full.current));
  }, [folded]);
  const style = useAnimatedStyle(() => (height.value < 0 ? {} : { height: height.value }));
  return (
    <Animated.View style={[{ overflow: 'hidden', justifyContent: 'flex-end' }, style]}>
      <View onLayout={(event) => { full.current = event.nativeEvent.layout.height; }}>{children}</View>
    </Animated.View>
  );
}
