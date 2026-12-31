/** Stars: to read (parts of a star too), or to set with a touch when `onChange` is given. */
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { alpha, useTheme, type Tones } from '@theme';
import { itemId } from '../ids';
import { Txt } from '../layout/Txt';
import { Confirm } from '../motion/Confirm';
import { Press } from '../press/Press';
import { clamp, Reason, well } from './shared';

export interface RatingProps {
  testID: string;
  /** what is rated */
  label: string;
  /** 0 to `max` */
  value: number;
  /** none: the stars are only read */
  onChange?: (value: number) => unknown;
  max?: number;
  /** written beside the stars, for example “4.6 (120)” */
  shown?: string;
  /** what each star says when it can be set; `label: n` when left out */
  starLabel?: (stars: number) => string;
  size?: number;
  tone?: keyof Tones;
  blocked?: string | null;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const STAR = 'M12 2.8l2.78 5.64 6.22.9-4.5 4.39 1.06 6.2L12 17.0l-5.56 2.93 1.06-6.2L3 9.34l6.22-.9z';

function Star({ size, part, tone }: { size: number; part: number; tone: keyof Tones }) {
  const theme = useTheme();
  const shape = (fill: string, line: string) => (
    <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={STAR} fill={fill} stroke={line} strokeWidth={1.8} strokeLinejoin="round" /></Svg>
  );
  return (
    <View style={{ width: size, height: size }}>
      {shape(well(theme), alpha(theme.tone.onGround, 0.22))}
      {part > 0 ? <View style={{ position: 'absolute', top: 0, left: 0, height: size, width: size * part, overflow: 'hidden' }}>{shape(theme.tone[tone], theme.tone[tone])}</View> : null}
    </View>
  );
}

export function Rating({ testID, label, value, onChange, max = 5, shown, starLabel, size, tone = 'main', blocked, className, style }: RatingProps) {
  const theme = useTheme();
  const have = clamp(value, 0, max);
  const stars = Array.from({ length: max }, (_, at) => at + 1);
  const side = Math.round((size ?? (onChange ? 34 : 18)) * (theme.largeText ? 1.25 : 1));
  const line: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', direction: 'ltr' };

  if (!onChange) {
    return (
      <View testID={testID} accessible role="img" aria-label={`${label}: ${shown ?? `${have}/${max}`}`} className={className} style={[line, { gap: theme.space(0.75) }, style]}>
        <View aria-hidden style={{ flexDirection: 'row', gap: 2 }}>
          {stars.map((n) => <Star key={n} size={side} tone={tone} part={clamp(have - (n - 1), 0, 1)} />)}
        </View>
        {shown ? <View aria-hidden><Txt role="label" tone="quiet">{shown}</Txt></View> : null}
      </View>
    );
  }
  const chosen = Math.round(have);
  return (
    <View testID={testID} role="radiogroup" aria-label={label} className={className} style={[{ gap: theme.space(0.25) }, style]}>
      <View style={[line, { opacity: blocked ? 0.5 : 1 }]}>
        {stars.map((n) => (
          <Press key={n} testID={itemId(testID, String(n))} label={starLabel?.(n) ?? `${label}: ${n}`} role="radio" checked={n === chosen} blocked={blocked} onPress={() => onChange(n)}
            veil={false} give={0.85} haptic style={{ width: Math.max(44, side + 8), height: Math.max(44, side + 8), alignItems: 'center', borderRadius: theme.radius.s }}>
            <Confirm when={n <= chosen}><Star size={side} tone={tone} part={n <= chosen ? 1 : 0} /></Confirm>
          </Press>
        ))}
        {shown ? <Txt role="label" tone="quiet" style={{ marginStart: theme.space(0.75) }}>{shown}</Txt> : null}
      </View>
      <Reason testID={testID} blocked={blocked} />
    </View>
  );
}
