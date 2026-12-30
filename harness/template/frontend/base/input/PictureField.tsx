/** Takes a picture with the `pick` it is given (camera or photos of the runtime) and shows it. Holds no phone module itself. */
import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { subId } from '../ids';
import { Txt } from '../layout/Txt';
import { Picture } from '../media/Picture';
import { LinkText } from '../press/LinkText';
import { Press } from '../press/Press';

export interface PictureFieldProps {
  testID: string;
  label: string;
  value: string | null;
  onChange: (uri: string | null) => void;
  /** answers the address of the picture, or null when the person chose none */
  pick: () => Promise<string | null>;
  words: { add: string; change: string; remove?: string; /** said to a screen reader when a picture is there */ there: string };
  icon?: ReactNode;
  /** width by height */
  ratio?: number;
  error?: string | null;
  errorCode?: string;
  blocked?: string | null;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export function PictureField({ testID, label, value, onChange, pick, words, icon, ratio = 4 / 3, error, errorCode = 'error', blocked, className, style }: PictureFieldProps) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const choose = async () => {
    setBusy(true);
    try {
      const uri = await pick();
      if (uri !== null) onChange(uri);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: theme.space(0.375) }}>
      <Txt role="label">{label}</Txt>
      <Press testID={testID} label={`${label}: ${value ? words.change : words.add}`} onPress={choose} busy={busy} blocked={blocked} className={className}
        style={[{ borderRadius: theme.corner, borderWidth: 1, borderStyle: value ? 'solid' : 'dashed', borderColor: error ? theme.tone.onError : theme.tone.quiet, overflow: 'hidden' }, style]}>
        {value
          ? <Picture source={value} alt={words.there} ratio={ratio} />
          : <View style={{ aspectRatio: ratio, alignItems: 'center', justifyContent: 'center', gap: theme.space(0.5), padding: theme.space(1) }}>{icon}<Txt align="center">{words.add}</Txt></View>}
      </Press>
      {value && words.remove && !blocked ? <LinkText testID={subId(testID, 'remove')} label={words.remove} onPress={() => onChange(null)} /> : null}
      {blocked ? <Txt role="note" tone="quiet" testID={subId(testID, 'not_1')}>{blocked}</Txt> : null}
      {error ? <Txt role="note" tone="onError" testID={subId(testID, errorCode)} live>{error}</Txt> : null}
    </View>
  );
}
