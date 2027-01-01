/**
 * The short messages of the runtime on a phone, shown by sonner-native at the lower edge. How long one stays is timed by
 * the runtime's clock, not by the library. The web preview has ToastHost.web.tsx. A phone's screen reader is told by
 * `announce` itself, so there is no hidden region here.
 */
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toaster, toast } from 'sonner-native';
import { useTheme, type Tones } from '@theme';
import { Txt } from '../layout/Txt';
import { useShown, type ShownMessage } from '../runtime-link';

const TONES: Record<'plain' | 'success' | 'warning' | 'error', [keyof Tones, keyof Tones]> = {
  plain: ['onGround', 'ground'], success: ['success', 'onSuccess'], warning: ['warning', 'onWarning'], error: ['error', 'onError'],
};

function Message({ message }: { message: ShownMessage }) {
  const theme = useTheme();
  const [ground, letters] = TONES[message.tone ?? 'plain'];
  return (
    <View style={{ marginHorizontal: theme.space(1), backgroundColor: theme.tone[ground], borderRadius: theme.radius.m, paddingHorizontal: theme.space(2), paddingVertical: theme.space(1.5), ...theme.elevation(3) }}>
      <Txt testID={message.testID} tone={letters}>{message.text}</Txt>
    </View>
  );
}

/** `above`: points kept free at the bottom, for example the height of the bar. */
export function ToastHost({ above = 0 }: { above?: number }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const messages = useShown();
  const told = useRef(new Set<string>());
  useEffect(() => {
    for (const message of messages) {
      if (told.current.has(message.key)) continue;
      told.current.add(message.key);
      toast.custom(<Message message={message} />, { id: message.key, duration: Infinity, onDismiss: () => message.close() });
    }
    for (const key of [...told.current]) {
      if (messages.some((m) => m.key === key)) continue;
      told.current.delete(key);
      toast.dismiss(key);
    }
  }, [messages]);
  return <Toaster position="bottom-center" offset={insets.bottom + above + theme.space(1)} />;
}
