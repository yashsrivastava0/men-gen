/** A few values as upright bars, drawn to the scale of the largest. Plain views, so it is the same on every phone and the web. */
import { View } from 'react-native';
import { useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';

export interface BarChartProps {
  testID: string;
  /** what the chart shows, for those who cannot see it */
  label: string;
  /** `shown` is how a value is written (money, a count with its unit); a value below 0 counts as 0 */
  items: { label: string; value: number; shown?: string }[];
  /** of the tallest bar, in points */
  height?: number;
  tone?: keyof Tones;
}

export function BarChart({ testID, label, items, height = 120, tone = 'main' }: BarChartProps) {
  const theme = useTheme();
  const most = Math.max(1, ...items.map((item) => item.value));
  return (
    <View testID={testID} aria-label={label} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.space(0.5) }}>
      {items.map((item, place) => (
        <View key={`${place}:${item.label}`} accessible aria-label={`${item.label}: ${item.shown ?? item.value}`} style={{ flex: 1, gap: theme.space(0.25) }}>
          <Txt role="note" align="center" lines={1}>{item.shown ?? item.value}</Txt>
          <View style={{ height, justifyContent: 'flex-end' }}>
            <View testID={`${testID}.bar_${place + 1}`} style={{ height: Math.round((Math.max(0, item.value) / most) * height), backgroundColor: theme.tone[tone], borderRadius: Math.min(theme.corner, 8) }} />
          </View>
          <Txt role="note" tone="quiet" align="center" lines={1}>{item.label}</Txt>
        </View>
      ))}
    </View>
  );
}
