/** The closed form of Picker, DateField and TimeField: a label, what is chosen, and a touch that opens the sheet. */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { subId } from '../ids';
import { Txt } from '../layout/Txt';
import { Press } from '../press/Press';

export interface OpenerProps {
  testID: string;
  label: string;
  /** what is chosen, in words; null: nothing yet */
  shown: string | null;
  /** stands there while nothing is chosen */
  placeholder?: string;
  hint?: string;
  error?: string | null;
  errorCode?: string;
  blocked?: string | null;
  icon?: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export function Opener({ testID, label, shown, placeholder, hint, error, errorCode = 'error', blocked, icon, className, style, open, onOpen }: OpenerProps & { open: boolean; onOpen: () => void }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space(0.375), alignSelf: 'stretch' }}>
      <Txt role="label">{label}</Txt>
      {hint ? <Txt role="note" tone="quiet">{hint}</Txt> : null}
      <Press
        testID={testID} label={shown || placeholder ? `${label}: ${shown ?? placeholder}` : label} expanded={open} blocked={blocked} onPress={onOpen} className={className}
        style={[{ minHeight: 48, paddingHorizontal: theme.space(1.5), paddingVertical: theme.space(1), borderRadius: theme.radius.m, borderWidth: error ? 2 : 1, borderColor: error ? theme.tone.wrong : theme.tone.quiet }, className?.includes('bg-') ? null : { backgroundColor: blocked ? theme.tone.disabled : theme.tone.card }, style]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space(0.5) }}>
          <View style={{ flex: 1 }}><Txt tone={blocked ? 'onDisabled' : shown === null ? 'quiet' : 'onGround'}>{shown ?? placeholder ?? ''}</Txt></View>
          {icon}
        </View>
      </Press>
      {blocked ? <Txt role="note" tone="quiet" testID={subId(testID, 'not_1')}>{blocked}</Txt> : null}
      {error ? <Txt role="note" tone="wrong" testID={subId(testID, errorCode)} live>{error}</Txt> : null}
    </View>
  );
}
