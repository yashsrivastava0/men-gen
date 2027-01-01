/**
 * The one special moment of a journey (“booked”): a disc comes in, a check draws itself and a short burst flies out.
 * It plays each time `when` turns true. Reduced motion or no effects: the finished picture, still. Light effects: no burst.
 */
import { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { alpha, useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { useMotion } from '../motion/motion';
import { lightTap, tell } from '../runtime-link';

export interface CelebrateProps {
  testID: string;
  when: boolean;
  /** what happened, said to a screen reader */
  label: string;
  /** written under the check */
  title?: string;
  note?: string;
  size?: number;
  tone?: keyof Tones;
  haptic?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const Stroke = Animated.createAnimatedComponent(Path);
const CHECK = 'M29 52 L44 66 L72 37';
const CHECK_LENGTH = 62;
const PIECES = 14;

/** How far a span of the whole run has got, 0 to 1, slowing at its end. */
function span(t: number, from: number, to: number): number {
  'worklet';
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return 1 - (1 - x) ** 3;
}

function Piece({ n, size, t, colour }: { n: number; size: number; t: SharedValue<number>; colour: string }) {
  const angle = (n / PIECES) * Math.PI * 2 + 0.2;
  const dash = n % 2 === 0;
  const far = size * (dash ? 1.05 : 0.86);
  const flown = useAnimatedStyle(() => {
    const out = span(t.value, 0.22, 0.95);
    const radius = size * 0.45 + (far - size * 0.45) * out;
    return {
      opacity: out <= 0 ? 0 : Math.min(1, (1 - out) * 4),
      transform: [{ translateX: Math.cos(angle) * radius }, { translateY: Math.sin(angle) * radius }, { rotate: `${angle}rad` }, { scale: 1 - out * 0.35 }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', width: dash ? size * 0.13 : size * 0.075, height: dash ? size * 0.045 : size * 0.075, borderRadius: size, backgroundColor: colour }, flown]} />;
}

function Moment({ testID, label, title, note, size = 104, tone = 'main', haptic = true, className, style }: Omit<CelebrateProps, 'when'>) {
  const theme = useTheme();
  const move = useMotion('confirm');
  const still = move.still || theme.effects === 'none';
  const burst = !still && theme.effects === 'full';
  // Three times the look's own `confirm`, kept between a short and a long moment.
  const total = Math.min(1300, Math.max(750, move.ms * 3));
  const t = useSharedValue(still ? 1 : 0);
  const played = useRef(false);
  useEffect(() => {
    if (still) t.set(1);
    if (played.current) return; // once: a later change of the theme does not play or say it again
    played.current = true;
    tell(label);
    if (haptic) lightTap();
    if (still) return;
    move.started(total);
    t.set(withTiming(1, { duration: total, easing: Easing.linear }));
  }, [label, haptic, still, total, move, t]);

  const disc = useAnimatedStyle(() => {
    const a = Math.min(1, t.value / 0.34);
    const back = 1 + 2.4 * (a - 1) ** 3 + 1.4 * (a - 1) ** 2; // a little past full size, then back
    return { opacity: Math.min(1, a * 3), transform: [{ scale: 0.4 + 0.6 * back }] };
  });
  const drawn = useAnimatedProps(() => {
    const done = span(t.value, 0.2, 0.55);
    return { strokeDashoffset: CHECK_LENGTH * (1 - done), strokeOpacity: done > 0 ? 1 : 0 };
  });
  const wave = useAnimatedStyle(() => {
    const out = span(t.value, 0.2, 0.85);
    return { opacity: out <= 0 ? 0 : 0.6 * (1 - out), transform: [{ scale: 1 + out * 0.85 }] };
  });
  const halo = useAnimatedStyle(() => ({ opacity: span(t.value, 0.1, 0.5), transform: [{ scale: 0.7 + 0.3 * span(t.value, 0.1, 0.6) }] }));
  const words = useAnimatedStyle(() => ({ opacity: span(t.value, 0.35, 0.75), transform: [{ translateY: (1 - span(t.value, 0.35, 0.75)) * 10 }] }));

  const colour = theme.tone[tone];
  const on = { main: theme.tone.onMain, second: theme.tone.onSecond, success: theme.tone.onSuccess, warning: theme.tone.onWarning } as Partial<Record<keyof Tones, string>>;
  const colours = [colour, theme.tone.second, alpha(colour, 0.55)];
  const round: ViewStyle = { position: 'absolute', width: size, height: size, borderRadius: size / 2 };

  return (
    <View testID={testID} accessible aria-label={label} className={className} style={[{ alignItems: 'center', gap: theme.space(1) }, style]}>
      <View aria-hidden style={{ width: size * 2.2, maxWidth: '100%', height: size * (burst ? 1.7 : 1.4), alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
        <Animated.View testID={`${testID}.halo`} style={[round, { width: size * 1.36, height: size * 1.36, borderRadius: size, backgroundColor: alpha(colour, theme.dark ? 0.2 : 0.12) }, halo]} />
        {burst ? <Animated.View testID={`${testID}.wave`} style={[round, { borderWidth: 2, borderColor: colour }, wave]} /> : null}
        {burst ? Array.from({ length: PIECES }, (_, n) => <Piece key={n} n={n} size={size} t={t} colour={colours[n % 3]!} />) : null}
        <Animated.View style={[round, { backgroundColor: colour }, theme.effects === 'full' ? theme.elevation(2) : null, disc]}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            <Stroke d={CHECK} fill="none" stroke={on[tone] ?? theme.tone.onMain} strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[CHECK_LENGTH, CHECK_LENGTH]} animatedProps={drawn} />
          </Svg>
        </Animated.View>
      </View>
      {title || note ? (
        <Animated.View style={[{ alignItems: 'center', gap: theme.space(0.5), alignSelf: 'stretch' }, words]}>
          {title ? <Txt role="title" heading={2} align="center">{title}</Txt> : null}
          {note ? <Txt tone="quiet" align="center">{note}</Txt> : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

export function Celebrate({ when, ...props }: CelebrateProps) {
  return when ? <Moment {...props} /> : null;
}
