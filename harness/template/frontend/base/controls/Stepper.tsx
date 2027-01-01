/** A small number set by two buttons: fewer, the value, more. At an end its button is grey. */
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { alpha, useTheme } from '@theme';
import { subId } from '../ids';
import { OnGround } from '../layout/on';
import { Txt } from '../layout/Txt';
import { Icon } from '../media/Icon';
import { Swap } from '../motion/Swap';
import { Press } from '../press/Press';
import { bookSentence } from '../runtime-link';
import { clamp, raised, readable, Reason, well } from './shared';

export interface StepperProps {
  testID: string;
  /** what is counted */
  label: string;
  value: number;
  onChange: (value: number) => unknown;
  min?: number;
  max?: number;
  step?: number;
  /** what the two buttons say, for example “One guest fewer”; without it “Less” and “More” in the app's language, with the label */
  lessLabel?: string;
  moreLabel?: string;
  /** how the value is written */
  shown?: (value: number) => string;
  showLabel?: boolean;
  blocked?: string | null;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export function Stepper({ testID, label, value, onChange, min = 0, max = Number.MAX_SAFE_INTEGER, step = 1, lessLabel, moreLabel, shown = String, showLabel = true, blocked, className, style }: StepperProps) {
  const theme = useTheme();
  const written = shown(value);
  const to = (next: number) => clamp(Math.round(next * 1e6) / 1e6, min, max);

  const named = (word: string): string => [bookSentence(word, {}), label].filter(Boolean).join(', ');

  const button = (part: 'less' | 'more', words: string, icon: string, next: number) => {
    const off = !!blocked || next === value;
    // a light main colour, such as yellow, is drawn towards the words' colour until the sign can be seen
    const sign = off ? theme.tone.quiet : theme.dark ? theme.tone.onGround : readable(theme.tone.main, theme.tone.card, 0, theme.tone.onGround);
    return (
      <Press testID={subId(testID, part)} label={words} blocked={off ? (blocked ?? words) : null} onPress={() => onChange(next)} give={0.9} haptic
        style={[{ width: 44, height: 44, borderRadius: theme.buttonCorner, alignItems: 'center' },
          off ? null : { backgroundColor: theme.dark ? alpha(theme.tone.onGround, 0.16) : theme.tone.card, ...raised(theme) }]}>
        <View style={{ opacity: off ? 0.35 : 1 }}><Icon name={icon} size={20} colour={sign} thickness={2.5} /></View>
      </Press>
    );
  };

  return (
    <View testID={testID} role="group" aria-label={label} className={className} style={[{ gap: theme.space(0.5) }, style]}>
      <View style={{ flexDirection: theme.largeText ? 'column' : 'row', alignItems: theme.largeText ? 'flex-start' : 'center', justifyContent: 'space-between', gap: theme.space(1) }}>
        {showLabel ? <Txt role="body" style={theme.largeText ? null : { flexShrink: 1 }}>{label}</Txt> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', direction: 'ltr', padding: 4, borderRadius: theme.buttonCorner + 4, backgroundColor: well(theme) }}>
          <OnGround>
          {button('less', lessLabel ?? named('common.less'), 'minus', to(value - step))}
          <View testID={subId(testID, 'value')} accessible aria-live="polite" aria-label={`${label}: ${written}`} style={{ minWidth: 52, paddingHorizontal: theme.space(1), alignItems: 'center' }}>
            <Swap of={value}><Txt role="title" align="center">{written}</Txt></Swap>
          </View>
          {button('more', moreLabel ?? named('common.more'), 'plus', to(value + step))}
          </OnGround>
        </View>
      </View>
      <Reason testID={testID} blocked={blocked} />
    </View>
  );
}
