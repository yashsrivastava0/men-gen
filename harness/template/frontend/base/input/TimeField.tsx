/** A time of day, chosen from a list in steps. The value is `HH:mm`, the same on the web and on the phone. */
import { Picker, type PickerProps } from './Picker';

export interface TimeFieldProps extends Omit<PickerProps, 'options' | 'option'> {
  /** minutes between two offered times */
  step?: number;
  min?: string;
  max?: string;
  /** how a time is written; `HH:mm` when left out */
  format?: (time: string) => string;
}

export function TimeField({ step = 15, min = '00:00', max = '23:59', format, value, ...picker }: TimeFieldProps) {
  const times: string[] = [];
  for (let minute = 0; minute < 24 * 60; minute += Math.max(1, step)) {
    const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    if (time >= min && time <= max) times.push(time);
  }
  // A time from elsewhere that is between two steps is still shown and can be kept.
  if (value !== null && !times.includes(value)) times.push(value);
  return <Picker {...picker} value={value} options={times.sort().map((time) => ({ value: time, label: format ? format(time) : time }))} />;
}
