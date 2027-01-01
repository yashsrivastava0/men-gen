/**
 * The parts of a whole as a ring, with the total in the middle and a legend that writes each value. With very large text
 * the total goes below the ring. Drawn with react-native-svg, the same on the phone and in the browser.
 */
import { View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';
import { alpha, useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { useDrawIn } from './draw';

export interface DonutChartProps {
  testID: string;
  /** what the chart shows, for those who cannot see it */
  label: string;
  /** `shown` is how a value is written; a value below 0 counts as 0; `tone` for a part with a meaning of its own */
  items: { label: string; value: number; shown?: string; tone?: keyof Tones }[];
  /** what stands in the middle; without `shown` it is the sum */
  total?: { label: string; shown?: string };
  size?: number;
  thickness?: number;
  /** said in the middle when there is nothing to show */
  empty?: string;
}

export function DonutChart({ testID, label, items, total, size = 184, thickness = 22, empty }: DonutChartProps) {
  const theme = useTheme();
  const drawn = useDrawIn();
  const known = items.map((item) => ({ ...item, value: Number.isFinite(item.value) ? Math.max(0, item.value) : 0 }));
  const sum = known.reduce((all, item) => all + item.value, 0);
  const none = sum <= 0;

  const hues = [...new Set([theme.tone.main, theme.tone.second])];
  const ramp = [...[1, 0.55, 0.28].flatMap((strength) => hues.map((hue) => (strength === 1 ? hue : alpha(hue, strength)))), theme.tone.quiet];
  const parts = known.map((item, i) => ({ ...item, colour: item.tone ? theme.tone[item.tone] : ramp[i % ramp.length]!, written: item.shown ?? String(item.value) }));

  const middle = size / 2;
  const radius = (size - thickness) / 2;
  const around = 2 * Math.PI * radius;
  const seen = parts.map((part, key) => ({ key, value: part.value, colour: part.colour })).filter((part) => part.value > 0);
  const gap = seen.length > 1 ? 3 : 0;
  const arcs = seen.map(({ key, value, colour }, n) => {
    const from = (seen.slice(0, n).reduce((all, part) => all + part.value, 0) / sum) * around;
    return { key, from, length: Math.max(1, (value / sum) * around - gap), colour };
  });

  const amount = total?.shown ?? String(Math.round(sum * 100) / 100);
  const words = none && empty ? empty : [total?.label, amount].filter(Boolean).join(': ');
  const centre = (
    <View testID={`${testID}.${none && empty ? 'empty' : 'total'}`} style={{ alignItems: 'center' }}>
      {none && empty ? <Txt role="note" tone="quiet" align="center">{empty}</Txt> : (
        <>
          <Txt role="title" align="center">{amount}</Txt>
          {total ? <Txt role="note" tone="quiet" align="center">{total.label}</Txt> : null}
        </>
      )}
    </View>
  );

  return (
    <View testID={testID} style={{ gap: theme.space(2) }}>
      <View accessible role="img" aria-label={[label, words].filter(Boolean).join('. ')} style={{ alignItems: 'center', gap: theme.space(1) }}>
        <View style={{ width: size, height: size }}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Circle cx={middle} cy={middle} r={radius} fill="none" stroke={alpha(theme.tone.onGround, 0.07)} strokeWidth={thickness} />
            {arcs.map(({ key, ...arc }) => <Arc key={key} testID={`${testID}.part_${key + 1}`} drawn={drawn} around={around} radius={radius} middle={middle} thickness={thickness} {...arc} />)}
          </Svg>
          {theme.largeText ? null : (
            <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, justifyContent: 'center', alignItems: 'center', padding: thickness + 2 }}>{centre}</View>
          )}
        </View>
        {theme.largeText ? centre : null}
      </View>
      {none ? null : (
        <View style={{ gap: theme.space(1) }}>
          {parts.map((part, i) => (
            <View key={`${i}:${part.label}`} accessible aria-label={`${part.label}: ${part.written}`} style={{ flexDirection: 'row', alignItems: theme.largeText ? 'flex-start' : 'center', gap: theme.space(1) }}>
              <View style={{ width: 12, height: 12, marginTop: theme.largeText ? Math.max(0, ((theme.letters('body').lineHeight ?? 24) - 12) / 2) : 0, borderRadius: Math.min(4, theme.radius.s), backgroundColor: part.colour }} />
              <View style={{ flex: 1, flexDirection: theme.largeText ? 'column' : 'row', justifyContent: 'space-between', alignItems: theme.largeText ? 'flex-start' : 'center', gap: theme.space(theme.largeText ? 0 : 1) }}>
                <View style={{ flexShrink: 1 }}><Txt>{part.label}</Txt></View>
                <Txt role="label">{part.written}</Txt>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const Ring = Animated.createAnimatedComponent(Circle);

interface ArcProps { testID: string; drawn: SharedValue<number>; from: number; length: number; around: number; radius: number; middle: number; thickness: number; colour: string }

/** One part: a dash of its length, turned to where it starts. The sweep shows the parts one after the other. */
function Arc({ testID, drawn, from, length, around, radius, middle, thickness, colour }: ArcProps) {
  const sweep = useAnimatedProps(() => ({ strokeDashoffset: length - Math.max(0, Math.min(length, drawn.value * around - from)) }));
  return (
    <G transform={`rotate(${(from / around) * 360 - 90} ${middle} ${middle})`}>
      <Ring testID={testID} cx={middle} cy={middle} r={radius} fill="none" stroke={colour} strokeWidth={thickness} strokeDasharray={[length, around]} animatedProps={sweep} />
    </G>
  );
}
