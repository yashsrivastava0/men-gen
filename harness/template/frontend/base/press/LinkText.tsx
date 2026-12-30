/** Words that lead somewhere. Underlined, so that colour is not the only mark. */
import type { StyleProp, TextStyle } from 'react-native';
import type { Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { Press, type PressProps } from './Press';

export interface LinkTextProps extends Pick<PressProps, 'testID' | 'onPress' | 'blocked' | 'busy' | 'className'> {
  label: string;
  about?: string;
  tone?: keyof Tones;
  font?: string;
  style?: StyleProp<TextStyle>;
}

export function LinkText({ label, about, tone, font = 'body', blocked, style, ...press }: LinkTextProps) {
  return (
    <Press {...press} blocked={blocked} label={about ?? label} role="link" style={{ alignSelf: 'flex-start' }}>
      <Txt role={font} tone={blocked ? 'onDisabled' : (tone ?? 'onGround')} style={[{ textDecorationLine: 'underline' }, style]}>{label}</Txt>
    </Press>
  );
}
