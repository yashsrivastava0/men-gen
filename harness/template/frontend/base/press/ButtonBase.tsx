/** A button with words. While it works it keeps its width and its words stay readable; it never fires twice; a grey one shows why. */
import type { ReactNode } from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, type Tones } from '@theme';
import { subId } from '../ids';
import { Txt } from '../layout/Txt';
import { Press, type PressProps } from './Press';

export interface ButtonBaseProps extends Pick<PressProps, 'testID' | 'onPress' | 'blocked' | 'onBlocked' | 'busy' | 'haptic' | 'veil' | 'onPressIn' | 'onPressOut' | 'className'> {
  /** the words on it */
  label: string;
  /** said instead of the words when they do not name the thing, for example “Done: Pack the kitchen” */
  about?: string;
  /** words while it works; the width stays that of the longer one */
  busyLabel?: string;
  icon?: ReactNode;
  iconAfter?: boolean;
  fill?: keyof Tones | 'none';
  letters?: keyof Tones;
  /** font role of the words */
  font?: string;
  /** false: the reason is only spoken, not written below */
  showReason?: boolean;
  /** which of the book's reasons it is: the reason line gets `<testID>.not_<n>` */
  reasonNumber?: number;
  /** as wide as its place */
  wide?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function ButtonBase({ testID, label, about, busyLabel, onPress, blocked, busy = false, icon, iconAfter, fill = 'main', letters, font = 'button', showReason = true, reasonNumber = 1, wide = true, className, style, ...press }: ButtonBaseProps) {
  const theme = useTheme();
  const grey = !!blocked;
  const on = { main: 'onMain', second: 'onSecond', card: 'onCard', error: 'onError', success: 'onSuccess', warning: 'onWarning' } as Partial<Record<string, keyof Tones>>;
  const colour = theme.tone[grey ? 'onDisabled' : (letters ?? on[fill] ?? 'onGround')];
  const reasonId = subId(testID, `not_${reasonNumber}`);
  const face: ViewStyle = {
    minHeight: 50, paddingHorizontal: theme.space(2), paddingVertical: theme.space(1), borderRadius: theme.buttonCorner,
    alignItems: 'center', justifyContent: 'center', alignSelf: wide ? 'stretch' : 'flex-start',
  };
  // only the main button of a screen lies above the ground; in a look without shadows it lies flat like the rest
  const lifted = fill === 'main' && !grey && theme.depth !== 'line' && theme.depth !== 'flat' ? theme.elevation(1) : null;
  const ground = grey ? { backgroundColor: theme.tone.disabled } : fill === 'none' || className?.includes('bg-') ? null : { backgroundColor: theme.tone[fill] };
  // Both texts lie in the same cell, so the button is always as wide as the longer one.
  const words = (text: string, shown: boolean) => (
    <Txt role={font} align="center" style={{ color: colour, opacity: shown ? 1 : 0, ...(shown ? null : { position: 'relative' }) }}>{text}</Txt>
  );
  return (
    <View style={{ alignSelf: wide ? 'stretch' : 'flex-start', gap: theme.space(0.25) }}>
      <Press give={0.97} testID={testID} label={about ?? (busy && busyLabel ? busyLabel : label)} onPress={onPress} blocked={blocked} busy={busy} describedBy={grey && showReason ? reasonId : undefined} className={className} style={[face, ground, lifted, style]} {...press}>
        <View style={{ flexDirection: iconAfter ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: theme.space(0.5) }}>
          {icon || busy ? (
            <View aria-hidden style={{ minWidth: 20, alignItems: 'center' }}>
              {busy ? <ActivityIndicator size="small" color={colour} animating={!theme.reducedMotion} hidesWhenStopped={false} /> : icon}
            </View>
          ) : null}
          <View style={{ flexShrink: 1 }}>
            {words(busy && busyLabel ? busyLabel : label, true)}
            {busyLabel ? <View aria-hidden style={{ height: 0, overflow: 'hidden' }}>{words(busy ? label : busyLabel, false)}</View> : null}
          </View>
          {/* holds the room of the spinner, so nothing moves when it appears */}
          {!icon && !iconAfter && !busy && busyLabel ? <View aria-hidden style={{ width: 20 }} /> : null}
        </View>
      </Press>
      {grey && showReason ? <Txt role="note" tone="quiet" testID={reasonId} nativeID={reasonId}>{blocked}</Txt> : null}
    </View>
  );
}
