/**
 * How a value went over time: a smooth line with a soft area under it, the last value marked and written, a few quiet
 * labels below. Drawn with react-native-svg, so it is the same on the phone and in the browser with nothing to load.
 */
import { useId, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { alpha, useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { curveThrough } from './curve';
import { useDrawIn } from './draw';

export interface LineChartProps {
  testID: string;
  /** what the chart shows, for those who cannot see it */
  label: string;
  /** from the oldest to the newest; `shown` is how a value is written */
  items: { label: string; value: number; shown?: string }[];
  height?: number;
  tone?: keyof Tones;
  /** said in place of the line when there are no values */
  empty?: string;
}

export function LineChart({ testID, label, items, height = 160, tone = 'main', empty }: LineChartProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const known = items.filter((item) => Number.isFinite(item.value));
  const written = (item: LineChartProps['items'][number]) => item.shown ?? String(item.value);
  const last = known[known.length - 1];
  const spoken = [label, last ? known.map((item) => `${item.label}: ${written(item)}`).join(', ') : empty].filter(Boolean).join('. ');
  // A few labels only: all of a handful, else the two ends and, where there is one, the middle.
  const n = known.length;
  const named = known.filter((_, i) => i === 0 || i === n - 1 || (!theme.largeText && (n <= 5 || i === (n - 1) / 2)));
  const hair = (bottom: number) => <View key={bottom} style={{ position: 'absolute', start: 0, end: 0, bottom, height: 1, backgroundColor: theme.tone.line }} />;

  return (
    <View testID={testID} accessible role="img" aria-label={spoken} style={{ gap: theme.space(1) }}>
      {last ? (
        <View testID={`${testID}.last`} style={{ alignSelf: 'flex-end', paddingHorizontal: theme.space(1.25), paddingVertical: theme.space(0.5), borderRadius: theme.radius.full, backgroundColor: alpha(theme.tone[tone], 0.13) }}>
          <Txt role="label">{written(last)}</Txt>
        </View>
      ) : null}
      <View testID={`${testID}.plot`} style={{ height, justifyContent: 'center', alignItems: 'center' }} onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
        {last ? hair(0) : [0, height / 2, height - 1].map(hair)}
        {last && width > 0 ? <Plot testID={`${testID}.line`} values={known.map((item) => item.value)} width={width} height={height} colour={theme.tone[tone]} /> : null}
        {!last && empty ? (
          <View testID={`${testID}.empty`} style={{ paddingHorizontal: theme.space(1.5), paddingVertical: theme.space(0.5), borderRadius: theme.radius.full, backgroundColor: theme.tone.card }}>
            <Txt role="note" tone="quiet" align="center">{empty}</Txt>
          </View>
        ) : null}
      </View>
      {named.length ? (
        <View style={{ flexDirection: 'row', gap: theme.space(1) }}>
          {named.map((item, i) => (
            <View key={`${i}:${item.label}`} style={{ flex: 1 }}>
              <Txt role="note" tone="quiet" align={named.length > 1 && i === 0 ? 'start' : i === named.length - 1 ? 'end' : 'center'}>{item.label}</Txt>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** The drawing itself; it opens from the start side, once. */
function Plot({ testID, values, width, height, colour }: { testID: string; values: number[]; width: number; height: number; colour: string }) {
  const theme = useTheme();
  const drawn = useDrawIn();
  const opened = useAnimatedStyle(() => ({ width: Math.min(1, drawn.value) * width }));
  const shade = `shade${useId().replace(/\W/g, '')}`;

  const low = Math.min(...values);
  const high = Math.max(...values);
  // Some room under the lowest value, so that it does not lie on the floor; values that are not below 0 keep 0 as floor.
  const floor = low >= 0 ? Math.max(0, low - (high - low) * 0.35) : low - (high - low) * 0.35;
  const [start, end, top, foot] = [3, 12, 14, 6]; // room for the line's width and the mark at the end
  const points = values.map((value, i) => ({
    x: values.length > 1 ? start + (i * (width - start - end)) / (values.length - 1) : width - end,
    y: high === low ? height / 2 : top + (1 - (value - floor) / (high - floor)) * (height - top - foot),
  }));
  const line = curveThrough(points);
  const [first, last] = [points[0]!, points[points.length - 1]!];

  return (
    <Animated.View testID={testID} aria-hidden style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, overflow: 'hidden' }, opened]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colour} stopOpacity={0.26} />
            <Stop offset="1" stopColor={colour} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        {points.length > 1 ? <Path d={`${line} L${last.x} ${height} L${first.x} ${height} Z`} fill={`url(#${shade})`} /> : null}
        {points.length > 1 ? <Path d={line} fill="none" stroke={colour} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : null}
        <Circle cx={last.x} cy={last.y} r={11} fill={colour} fillOpacity={0.18} />
        <Circle cx={last.x} cy={last.y} r={5.5} fill={colour} stroke={theme.tone.card} strokeWidth={2.5} />
      </Svg>
    </Animated.View>
  );
}
