/** Fields for one kind of value: a number, a code of digits, a long text, a search. All are the Field with other settings. */
import { useState, type ReactNode } from 'react';
import { Field, type FieldProps } from './Field';
import { Icon } from '../media/Icon';
import { IconButton } from '../press/IconButton';
import { asNumber, asTyped, digitsOnly, typedNumber } from './typed';

export interface NumberFieldProps extends Omit<FieldProps, 'value' | 'onChange' | 'clean' | 'keyboard'> {
  value: number | null;
  /** null: nothing typed */
  onChange: (value: number | null) => void;
  /** digits after the point; 0 for whole numbers */
  decimals?: number;
  negative?: boolean;
}

export function NumberField({ value, onChange, decimals = 0, negative = false, ...field }: NumberFieldProps) {
  const [text, setText] = useState(asTyped(value));
  // “1.” is still being typed: what is shown stays as long as it means the same number.
  const shown = asNumber(text) === value ? text : asTyped(value);
  return <Field {...field} value={shown} clean={(raw) => typedNumber(raw, decimals, negative)} keyboard={decimals > 0 ? 'decimal-pad' : negative ? 'numbers-and-punctuation' : 'number-pad'} onChange={(next) => { setText(next); onChange(asNumber(next)); }} />;
}

export interface CodeFieldProps extends Omit<FieldProps, 'clean' | 'keyboard' | 'max' | 'rows'> {
  /** how many digits */
  digits: number;
  /** called once when the last digit is there */
  onFull?: (code: string) => void;
}

export function CodeField({ digits, onFull, onChange, textStyle, ...field }: CodeFieldProps) {
  return (
    <Field autoComplete="one-time-code" font="number" align="center" {...field} max={digits} keyboard="number-pad" clean={digitsOnly}
      textStyle={[{ letterSpacing: 6 }, textStyle]}
      onChange={(next) => { onChange(next); if (next.length === digits && next !== field.value) onFull?.(next); }} />
  );
}

export function LongField({ rows = 4, ...field }: FieldProps) {
  return <Field {...field} rows={rows} />;
}

export interface SearchProps extends Omit<FieldProps, 'keyboard' | 'after'> {
  /** the sign on the button that empties it, and what it is called; no button without both */
  clearIcon?: ReactNode;
  clearLabel?: string;
}

export function Search({ clearIcon, clearLabel, ...field }: SearchProps) {
  const clear = clearIcon && clearLabel && field.value !== ''
    ? <IconButton testID={`${field.testID}.clear`} label={clearLabel} icon={clearIcon} onPress={() => field.onChange('')} />
    : null;
  // its words stand inside it and a glass says what it is: a label above would make a form of a list
  return <Field showLabel={false} placeholder={field.label} before={<Icon name="search" size={20} tone="quiet" />} capitals="none" returnKey="search" {...field} keyboard="web-search" after={clear} />;
}
