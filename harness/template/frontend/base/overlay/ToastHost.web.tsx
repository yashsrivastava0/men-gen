/**
 * The short messages in the web preview. A phone shows them with sonner-native (ToastHost.tsx), whose own authors advise
 * against it on the web. How long one stays is timed by the runtime's clock, not here.
 */
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { Appear } from '../motion/Appear';
import { useShown, useSpoken } from '../runtime-link';

const TONES: Record<'plain' | 'success' | 'warning' | 'error', [keyof Tones, keyof Tones]> = {
  plain: ['onGround', 'ground'], success: ['success', 'onSuccess'], warning: ['warning', 'onWarning'], error: ['error', 'onError'],
};

/** What `announce` says, for a screen reader on the web: there, but not seen. A new key makes the same words be said again. */
function Spoken() {
  const { n, text } = useSpoken();
  return <View aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}><Txt key={n}>{text}</Txt></View>;
}

/** `above`: points kept free at the bottom, for example the height of the bar. */
export function ToastHost({ above = 0 }: { above?: number }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const messages = useShown();
  return <><Spoken />{messages.length === 0 ? null : (
    <View style={{ position: 'absolute', start: 0, end: 0, bottom: insets.bottom + above + theme.space(1), paddingHorizontal: theme.space(1), gap: theme.space(0.5), pointerEvents: 'box-none' }}>
      {messages.map((message) => {
        const [ground, letters] = TONES[message.tone ?? 'plain'];
        return (
          <Appear key={message.key} style={{ backgroundColor: theme.tone[ground], borderRadius: theme.radius.m, paddingHorizontal: theme.space(2), paddingVertical: theme.space(1.5), ...theme.elevation(3), gap: theme.space(0.25) }}>
            <Txt testID={message.testID} tone={letters}>{message.text}</Txt>
          </Appear>
        );
      })}
    </View>
  )}</>;
}
