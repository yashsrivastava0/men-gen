/** Yes or no, and one or many of a few: Switch, Check and Choice. The state is always said in a form other than colour too. */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useEffect } from 'react';
import { laidOver, useTheme } from '@theme';
import { itemId, subId } from '../ids';
import { Scroll } from '../layout/pieces';
import { Txt } from '../layout/Txt';
import { useMotion } from '../motion/motion';
import { Press } from '../press/Press';

export interface MarkProps {
  testID: string;
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => unknown;
  blocked?: string | null;
  busy?: boolean;
  haptic?: boolean;
  error?: string | null;
  errorCode?: string;
  /** draws the mark itself, in the app's own look */
  mark?: (on: boolean) => ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

function MarkLine({ kind, mark, markFirst, ...p }: MarkProps & { kind: 'switch' | 'checkbox'; markFirst: boolean; mark: (on: boolean) => ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space(0.25) }}>
      <Press testID={p.testID} label={p.label} role={kind} checked={p.value} onPress={() => p.onChange(!p.value)} blocked={p.blocked} busy={p.busy} haptic={p.haptic} className={p.className} style={[{ minHeight: 48 }, p.style]}>
        <View style={{ flexDirection: markFirst ? 'row' : 'row-reverse', alignItems: 'center', gap: theme.space(0.75), opacity: p.blocked ? 0.6 : 1 }}>
          {mark(p.value)}
          <View style={{ flex: 1 }}>
            <Txt>{p.label}</Txt>
            {p.hint ? <Txt role="note" tone="quiet">{p.hint}</Txt> : null}
          </View>
        </View>
      </Press>
      {p.blocked ? <Txt role="note" tone="quiet" testID={subId(p.testID, 'not_1')}>{p.blocked}</Txt> : null}
      {p.error ? <Txt role="note" tone="wrong" testID={subId(p.testID, p.errorCode ?? 'error')} live>{p.error}</Txt> : null}
    </View>
  );
}

function SwitchMark({ on }: { on: boolean }) {
  const theme = useTheme();
  const move = useMotion('press');
  const place = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    if (place.value === (on ? 1 : 0)) return;
    move.started();
    place.set(move.to(on ? 1 : 0));
  }, [on, move, place]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: place.value * 20 }] }));
  return (
    <View style={{ direction: 'ltr', width: 52, height: 32, borderRadius: 16, borderWidth: 2, borderColor: on ? theme.tone.main : theme.tone.quiet, backgroundColor: on ? theme.tone.main : 'transparent', justifyContent: 'center', padding: 3 }}>
      <Animated.View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: on ? theme.tone.onMain : theme.tone.quiet }, knob]} />
    </View>
  );
}

function CheckMark({ on, round }: { on: boolean; round?: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ width: 26, height: 26, borderRadius: round ? 13 : Math.min(theme.corner, 8), borderWidth: 2, borderColor: on ? theme.tone.main : theme.tone.quiet, backgroundColor: on ? theme.tone.main : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on && round ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: theme.tone.onMain }} /> : null}
      {on && !round ? <View style={{ width: 7, height: 13, marginTop: -3, borderColor: theme.tone.onMain, borderRightWidth: 2.5, borderBottomWidth: 2.5, transform: [{ rotate: '45deg' }] }} /> : null}
    </View>
  );
}

export function Switch({ mark, ...props }: MarkProps) {
  return <MarkLine {...props} kind="switch" markFirst={false} mark={mark ?? ((on) => <SwitchMark on={on} />)} />;
}

export function Check({ mark, ...props }: MarkProps) {
  return <MarkLine {...props} kind="checkbox" markFirst mark={mark ?? ((on) => <CheckMark on={on} />)} />;
}

export interface Option<V extends string = string> { value: V; label: string; hint?: string; blocked?: string | null }

/** More letters than this in an option's second line, and the option is a row, not a chip. */
const LONG_HINT = 24;

export interface ChoiceProps<V extends string = string> {
  testID: string;
  label: string;
  showLabel?: boolean;
  options: readonly Option<V>[];
  /** the chosen ones; for `many` false at most one */
  value: readonly V[];
  onChange: (value: V[]) => void;
  many?: boolean;
  /** side by side (chips) or below each other (rows) */
  as?: 'rows' | 'chips';
  /** chips in one line that goes sideways: for the kinds above a list. With very large letters they wrap */
  oneLine?: boolean;
  error?: string | null;
  errorCode?: string;
  /** draws one option in the app's own look */
  option?: (option: Option<V>, on: boolean) => ReactNode;
  optionClassName?: string;
  optionStyle?: (on: boolean) => StyleProp<ViewStyle>;
}

/** One or many of a few. Each option has the test ID `<testID>:<value>`. */
export function Choice<V extends string>({ testID, label, showLabel = true, options, value, onChange, many = false, as = 'rows', oneLine = false, error, errorCode = 'error', option: draw, optionClassName, optionStyle }: ChoiceProps<V>) {
  const theme = useTheme();
  // a second line that is a sentence (an address, opening hours) makes chips of uneven width: those stand below each other
  const chips = as === 'chips' && (oneLine || !options.some((one) => (one.hint?.length ?? 0) > LONG_HINT));
  const line = chips && oneLine && !theme.largeText;
  const pick = (one: V) => {
    if (!many) onChange([one]);
    else onChange(value.includes(one) ? value.filter((other) => other !== one) : [...value, one]);
  };
  const drawn = options.map((one) => {
    const on = value.includes(one.value);
    const face: ViewStyle = chips
      ? { paddingHorizontal: theme.space(1.75), paddingVertical: theme.space(0.75), borderRadius: theme.buttonCorner, borderWidth: on ? 2 : 1, borderColor: on ? theme.tone.main : theme.tone.quiet }
      // each row is a card of its own: one sees what can be touched, and which one is taken without looking for the mark
      : { minHeight: 56, justifyContent: 'center', paddingHorizontal: theme.space(1.5) - (on ? 1 : 0), paddingVertical: theme.space(1) - (on ? 1 : 0), borderRadius: theme.radius.m, borderWidth: on ? 2 : 1, borderColor: on ? theme.tone.main : theme.tone.line, backgroundColor: on ? laidOver(theme.tone.card, theme.tone.main, theme.dark ? 0.16 : 0.08) : theme.tone.card };
    return (
      <Press key={one.value} testID={itemId(testID, one.value)} label={one.label} role={many ? 'checkbox' : 'radio'} checked={on} blocked={one.blocked} onPress={() => pick(one.value)} className={optionClassName} style={[face, optionStyle?.(on)]}>
        {draw ? draw(one, on) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space(chips ? 0.5 : 1), opacity: one.blocked ? 0.6 : 1 }}>
            {chips ? null : <CheckMark on={on} round={!many} />}
            <View style={{ flexShrink: 1, gap: chips ? 0 : 2 }}>
              <Txt role={chips ? 'body' : 'label'}>{one.label}</Txt>
              {one.hint ? <Txt role="note" tone="quiet">{one.hint}</Txt> : null}
            </View>
          </View>
        )}
      </Press>
    );
  });
  return (
    <View testID={testID} role={many ? 'group' : 'radiogroup'} aria-label={label} style={{ gap: theme.space(0.5) }}>
      {showLabel ? <Txt role="label">{label}</Txt> : null}
      {line ? <Scroll sideways contentStyle={{ gap: theme.space(0.5) }}>{drawn}</Scroll>
        : <View style={chips ? { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space(0.5) } : { gap: theme.space(0.75) }}>{drawn}</View>}
      {error ? <Txt role="note" tone="wrong" testID={subId(testID, errorCode)} live>{error}</Txt> : null}
    </View>
  );
}
