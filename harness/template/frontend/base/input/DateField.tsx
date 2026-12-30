/** A day, chosen in a calendar of our own that is the same on the web and on the phone. The value is `YYYY-MM-DD`, never a moment. */
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@theme';
import { itemId } from '../ids';
import { Txt } from '../layout/Txt';
import { Sheet } from '../overlay/Sheet';
import { LinkText } from '../press/LinkText';
import { Press } from '../press/Press';
import { longDay, monthName, monthOf, moveMonth, weekdayNames, weeksOf } from './calendar';
import { Opener, type OpenerProps } from './Opener';

export interface DateFieldProps extends Omit<OpenerProps, 'shown'> {
  value: string | null;
  onChange: (day: string | null) => void;
  /** today by the app's clock: `useToday()` */
  today: string;
  /** how the chosen day is written; the long form of the language when left out */
  format?: (day: string) => string;
  language?: string;
  min?: string;
  max?: string;
  /** 1 Monday (default), 0 Sunday */
  firstDay?: 0 | 1 | 6;
  words: { previousMonth: string; nextMonth: string; /** a button that empties it; none when left out */ clear?: string };
}

export function DateField({ value, onChange, today, format, language, min, max, firstDay = 1, words, ...opener }: DateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => monthOf(value ?? today));
  const written = (day: string) => (format ? format(day) : longDay(day, language));
  const pick = (day: string | null) => { onChange(day); setOpen(false); };
  const { testID, label } = opener;
  const out = (day: string) => (min !== undefined && day < min) || (max !== undefined && day > max);
  const cell = { flex: 1, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <>
      <Opener {...opener} shown={value === null ? null : written(value)} open={open} onOpen={() => { setMonth(monthOf(value ?? today)); setOpen(true); }} />
      <Sheet testID={`${testID}.sheet`} open={open} onClose={() => setOpen(false)} label={label}>
        <Txt role="heading" heading={2} align="center" live>{monthName(month, language)}</Txt>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <LinkText testID={`${testID}.previous`} label={words.previousMonth} onPress={() => setMonth(moveMonth(month, -1))} />
          <LinkText testID={`${testID}.next`} label={words.nextMonth} onPress={() => setMonth(moveMonth(month, 1))} />
        </View>
        <View>
          <View aria-hidden style={{ flexDirection: 'row' }}>
            {weekdayNames(firstDay, language).map((name) => <View key={name} style={cell}><Txt role="note" tone="quiet" lines={1}>{name}</Txt></View>)}
          </View>
          {weeksOf(month, firstDay).map((week, line) => (
            <View key={line} style={{ flexDirection: 'row' }}>
              {week.map((day, place) => {
                if (day === null || out(day)) return <View key={day ?? place} style={[cell, { minHeight: 44 }]}>{day === null ? null : <Txt tone="onDisabled">{Number(day.slice(8))}</Txt>}</View>;
                const on = day === value;
                return (
                  <Press key={day} testID={itemId(testID, day)} label={longDay(day, language)} selected={on} onPress={() => pick(day)}
                    style={[cell, { minWidth: 0, borderRadius: theme.corner, borderWidth: day === today ? 1 : 0, borderColor: theme.tone.quiet }, on ? { backgroundColor: theme.tone.main } : null]}>
                    <Txt tone={on ? 'onMain' : 'onCard'}>{Number(day.slice(8))}</Txt>
                  </Press>
                );
              })}
            </View>
          ))}
        </View>
        {words.clear && value !== null ? <LinkText testID={`${testID}.clear`} label={words.clear} onPress={() => pick(null)} /> : null}
      </Sheet>
    </>
  );
}
