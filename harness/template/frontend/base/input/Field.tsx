/**
 * Where a person types: label, hint, the sentence about what is wrong, the longest length. It keeps what is typed itself,
 * so a slow redraw above never loses a letter; a value from outside replaces it only when that value really changed.
 * Fits a `Controller` of react-hook-form: `<Field {...field} onChange={field.onChange} error={fieldState.error?.message} />`.
 */
import { useId, useState, type ReactNode, type Ref } from 'react';
import { Platform, TextInput, View, type KeyboardTypeOptions, type StyleProp, type TextInputInstance, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { subId } from '../ids';
import { OnGround } from '../layout/on';
import { Txt } from '../layout/Txt';
import { useFocusRing } from '../press/focus';
import { cutTo, heardFromAbove } from './typed';

export interface FieldProps {
  testID: string;
  label: string;
  value: string;
  onChange: (text: string) => void;
  onBlur?: () => void;
  onSubmit?: () => void;
  /** false: the label is only spoken */
  showLabel?: boolean;
  hint?: string;
  /** what is wrong with it, in words; shown below and read aloud */
  error?: string | null;
  /** the book's code of what is wrong: the line gets `<testID>.<code>`; `error` when left out */
  errorCode?: string;
  placeholder?: string;
  /** longest length, counted in whole characters (an emoji is one) */
  max?: number;
  /** shows how many are left once fewer than this many are */
  showLeftFrom?: number;
  /** words for that, for example (n) => say('left', { n }) */
  leftWords?: (left: number) => string;
  keyboard?: KeyboardTypeOptions;
  autoComplete?: TextInputProps['autoComplete'];
  capitals?: TextInputProps['autoCapitalize'];
  returnKey?: TextInputProps['returnKeyType'];
  secret?: boolean;
  /** rows shown at once; more than one makes it a long field that grows */
  rows?: number;
  /** can be read but not changed */
  locked?: boolean;
  before?: ReactNode;
  after?: ReactNode;
  /** keeps only what may stand here, for example digits */
  clean?: (text: string) => string;
  align?: TextStyle['textAlign'];
  font?: string;
  className?: string;
  boxStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  ref?: Ref<TextInputInstance>;
}

export function Field(props: FieldProps) {
  const { testID, label, value, onChange, onBlur, onSubmit, showLabel = true, hint, error, errorCode = 'error', placeholder, max, showLeftFrom, leftWords, keyboard, autoComplete, capitals, returnKey, secret, rows = 1, locked, before, after, clean, align, font = 'body', className, boxStyle, textStyle, ref } = props;
  const theme = useTheme();
  const focus = useFocusRing(true);
  const base = useId();
  const [text, setText] = useState(value);
  const [outside, setOutside] = useState(value);
  const [ours, setOurs] = useState<readonly string[]>([]);
  if (value !== outside) {
    const heard = heardFromAbove(value, ours);
    setOutside(value);
    setOurs(heard.ours);
    if (heard.take) setText(value);
  }

  const typed = (raw: string) => {
    const next = cutTo(clean ? clean(raw) : raw, max);
    if (next !== text) setOurs((sent) => [...sent, next]);
    setText(next);
    onChange(next);
  };

  const long = rows > 1;
  const letters = theme.letters(font);
  const left = max === undefined ? undefined : max - [...text].length;
  const showLeft = left !== undefined && leftWords && showLeftFrom !== undefined && left <= showLeftFrom;
  const hintId = `${base}-hint`;
  const errorId = `${base}-error`;
  const described = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  return (
    <View style={{ gap: theme.space(0.375), alignSelf: 'stretch' }}>
      {showLabel ? <Txt role="label">{label}</Txt> : null}
      {hint ? <Txt role="note" tone="quiet" nativeID={hintId}>{hint}</Txt> : null}
      <View
        className={className}
        style={[
          { flexDirection: 'row', alignItems: long ? 'flex-start' : 'center', gap: theme.space(0.5), minHeight: 48, paddingHorizontal: theme.space(1.5), borderRadius: theme.radius.m, borderWidth: error ? 2 : 1, borderColor: error ? theme.tone.wrong : theme.tone.quiet },
          className?.includes('bg-') ? null : { backgroundColor: locked ? theme.tone.disabled : theme.tone.ground },
          boxStyle, focus.ring,
        ]}
      >
        <OnGround>{before}</OnGround>
        <TextInput
          ref={ref}
          testID={testID}
          value={text}
          onChangeText={typed}
          onFocus={focus.onFocus}
          onBlur={() => { focus.onBlur(); onBlur?.(); }}
          onSubmitEditing={onSubmit}
          aria-label={label}
          accessibilityHint={error ?? hint}
          {...({ 'aria-describedby': described, 'aria-invalid': error ? true : undefined } as object)}
          editable={!locked}
          placeholder={placeholder}
          placeholderTextColor={theme.tone.quiet}
          keyboardType={keyboard}
          autoComplete={autoComplete}
          autoCapitalize={capitals}
          returnKeyType={returnKey}
          secureTextEntry={secret}
          multiline={long}
          selectionColor={theme.tone.main}
          style={[
            // On the web a text below 16 points makes a phone browser zoom in.
            letters, { flex: 1, minWidth: 0, minHeight: long ? (letters.lineHeight ?? 24) * rows + theme.space(1) : 46, paddingVertical: theme.space(0.5), color: theme.tone.onGround, textAlign: align, textAlignVertical: long ? 'top' : 'center' },
            Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle) : null, textStyle,
          ]}
        />
        <OnGround>{after}</OnGround>
      </View>
      {showLeft ? <Txt role="note" tone="quiet" align="end" live>{leftWords(left)}</Txt> : null}
      {error ? <Txt role="note" tone="wrong" testID={subId(testID, errorCode)} nativeID={errorId} live>{error}</Txt> : null}
    </View>
  );
}
