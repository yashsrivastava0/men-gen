/** How far something is, as a ring that fills, with words in the middle. With very large text the words go below. */
import { useEffect, useId, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { useMotion } from '../motion/motion';
import { clamp, well } from './shared';

export interface ProgressRingProps {
  testID: string;
  /** what is measured */
  label: string;
  /** 0 to 1 */
  value: number;
  /** written large in the middle, for example “3 of 5” */
  words?: string;
  /** written small under them */
  note?: string;
  size?: number;
  thickness?: number;
  tone?: keyof Tones;
  /** stands in the middle instead of the words */
  children?: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const Arc = Animated.createAnimatedComponent(Circle);

export function ProgressRing({ testID, label, value, words, note, size = 132, thickness = Math.max(6, Math.round(size * 0.085)), tone = 'main', children, className, style }: ProgressRingProps) {
  const theme = useTheme();
  const move = useMotion('enter');
  const share = clamp(Number.isFinite(value) ? value : 0, 0, 1);
  const percent = Math.round(share * 100);
  const radius = (size - thickness) / 2;
  const round = 2 * Math.PI * radius;
  const gradient = `ring${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const full = theme.effects === 'full';

  const done = useSharedValue(move.still ? share : 0);
  useEffect(() => {
    if (done.value === share) return;
    move.started();
    done.set(move.to(share));
  }, [share, move, done]);
  // A round end would leave a dot when nothing is done yet.
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - done.value), strokeOpacity: done.value > 0.004 ? 1 : 0 }));

  // Short words stay inside the ring even when text is very large.
  const below = theme.largeText && !children && ((words?.length ?? 0) > 4 || !!note);
  const text = (
    <>
      {words ? <Txt role="title" align="center">{words}</Txt> : null}
      {note ? <Txt role="note" tone="quiet" align="center">{note}</Txt> : null}
    </>
  );
  return (
    <View testID={testID} accessible role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      aria-valuetext={[words, note].filter(Boolean).join(' ') || `${percent}%`} className={className} style={[{ alignItems: 'center', gap: theme.space(0.5) }, style]}>
      <View aria-hidden style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
          {full ? (
            <Defs>
              <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={theme.tone[tone]} stopOpacity={0.68} />
                <Stop offset="1" stopColor={theme.tone[tone]} stopOpacity={1} />
              </LinearGradient>
            </Defs>
          ) : null}
          <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={well(theme)} strokeWidth={thickness} />
          <Arc testID={`${testID}.arc`} cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={full ? `url(#${gradient})` : theme.tone[tone]}
            strokeWidth={thickness} strokeLinecap="round" strokeDasharray={[round, round]} animatedProps={drawn} />
        </Svg>
        <View style={{ position: 'absolute', top: thickness, bottom: thickness, left: thickness, right: thickness, alignItems: 'center', justifyContent: 'center', paddingHorizontal: theme.space(0.5) }}>
          {children ?? (below ? <Txt role="title" align="center">{`${percent}%`}</Txt> : text)}
        </View>
      </View>
      {below ? <View aria-hidden>{text}</View> : null}
    </View>
  );
}
