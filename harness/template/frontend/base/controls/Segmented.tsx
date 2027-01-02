/** Two to four choices in one track; a raised piece slides to the chosen one. With very large text they go below each other. */
import { useEffect, useRef, useState } from 'react';
import { View, type LayoutRectangle, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { alpha, useTheme } from '@theme';
import { itemId } from '../ids';
import { OnGround } from '../layout/on';
import { Txt } from '../layout/Txt';
import { useMotion } from '../motion/motion';
import { Press } from '../press/Press';
import { raised, Reason, well } from './shared';

export interface SegmentedProps<V extends string = string> {
  testID: string;
  /** what is being chosen */
  label: string;
  /** two to four */
  options: readonly { value: V; label: string; blocked?: string | null }[];
  value: V;
  onChange: (value: V) => unknown;
  /** writes `label` above the track */
  showLabel?: boolean;
  blocked?: string | null;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const INSET = 4;

export function Segmented<V extends string>({ testID, label, options, value, onChange, showLabel = false, blocked, className, style }: SegmentedProps<V>) {
  const theme = useTheme();
  const move = useMotion('swap');
  const stacked = theme.largeText;
  const [places, setPlaces] = useState<Record<string, LayoutRectangle>>({});
  const at = places[value];
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const stands = useRef<V | null>(null);

  useEffect(() => {
    if (!at) return;
    // It slides when the choice changes; a first place or a new size is taken at once.
    const slides = stands.current !== null && stands.current !== value;
    stands.current = value;
    if (slides) move.started();
    for (const [shared, to] of [[x, at.x], [y, at.y], [width, at.width], [height, at.height]] as const) shared.set(slides ? move.to(to) : to);
  }, [at, value, move, x, y, width, height]);
  const slid = useAnimatedStyle(() => ({ width: width.value, height: height.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));

  const outer = stacked ? Math.min(theme.radius.l, theme.buttonCorner + INSET) : theme.buttonCorner + INSET;
  const inner = stacked ? Math.max(0, outer - INSET) : theme.buttonCorner;
  const piece: ViewStyle = { borderRadius: inner, backgroundColor: theme.dark ? alpha(theme.tone.onGround, 0.16) : theme.tone.card, ...raised(theme) };

  return (
    <View testID={testID} role="radiogroup" aria-label={label} className={className} style={[{ gap: theme.space(0.5) }, style]}>
      {showLabel ? <Txt role="label">{label}</Txt> : null}
      <View style={{ padding: INSET, borderRadius: outer, backgroundColor: well(theme), opacity: blocked ? 0.6 : 1 }}>
        <OnGround><View style={{ flexDirection: stacked ? 'column' : 'row' }}>
          {at ? <Animated.View testID={`${testID}.piece`} aria-hidden style={[{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }, piece, slid]} /> : null}
          {options.map((one) => {
            const on = one.value === value;
            return (
              <View key={one.value} style={stacked ? null : { flex: 1, flexBasis: 0 }}
                onLayout={(event) => { const rect = event.nativeEvent.layout; setPlaces((before) => ({ ...before, [one.value]: rect })); }}>
                <Press testID={itemId(testID, one.value)} label={one.label} role="radio" checked={on} veil={0.05} blocked={blocked ?? one.blocked}
                  onPress={() => { if (!on) return onChange(one.value); }}
                  style={[{ flexGrow: 1, alignItems: 'center', paddingHorizontal: theme.space(1), paddingVertical: theme.space(0.5), borderRadius: inner }, on && !at ? piece : null]}>
                  <Txt role="label" align="center" tone={on ? 'onCard' : 'quiet'}>{one.label}</Txt>
                </Press>
              </View>
            );
          })}
        </View></OnGround>
      </View>
      <Reason testID={testID} blocked={blocked} />
    </View>
  );
}
