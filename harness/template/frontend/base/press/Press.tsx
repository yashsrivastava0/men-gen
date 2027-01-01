/**
 * Everything a person can touch is built from this: one touch counts once, at least 44 by 44 points, a veil while the
 * finger lies on it, a ring for the keyboard, and a grey one says why it is grey.
 */
import { useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, View, type Role, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTheme } from '@theme';
import { usePressMotion } from '../motion/motion';
import { lightTap, tell } from '../runtime-link';
import { useFocusRing } from './focus';

// The part itself gives under the finger, so no wrapper stands between it and the layout around it.
const Touch = Animated.createAnimatedComponent(Pressable);

export interface PressState { pressed: boolean; focused: boolean; blocked: boolean; busy: boolean }

export interface PressProps {
  testID: string;
  /** what a screen reader says; name the item too, for example “Done: Pack the kitchen” */
  label: string;
  /** may answer a promise: no second touch counts until it is over */
  onPress: () => unknown;
  children: ReactNode | ((state: PressState) => ReactNode);
  /** why it cannot be used now; a touch then says the reason and does nothing else */
  blocked?: string | null;
  onBlocked?: (reason: string) => void;
  busy?: boolean;
  role?: Role;
  selected?: boolean;
  checked?: boolean | 'mixed';
  expanded?: boolean;
  /** one light tap of the phone when touched */
  haptic?: boolean;
  /** the veil while touched: on unless false; a number is its strength from 0 to 1 */
  veil?: boolean | number;
  /** how far it shrinks under the finger, 1 not at all; left out 0.98. Nothing moves with reduced motion */
  give?: number;
  onPressIn?: () => void;
  onPressOut?: () => void;
  describedBy?: string;
  className?: string;
  style?: StyleProp<ViewStyle> | ((state: PressState) => StyleProp<ViewStyle>);
}

const isPromise = (value: unknown): value is Promise<unknown> => typeof (value as { then?: unknown } | null | undefined)?.then === 'function';

export function Press({ testID, label, onPress, children, blocked, onBlocked, busy = false, role = 'button', selected, checked, expanded, haptic, veil = true, give = 0.98, onPressIn, onPressOut, describedBy, className, style }: PressProps) {
  const theme = useTheme();
  const focus = useFocusRing();
  const motion = usePressMotion(give);
  const [pressed, setPressed] = useState(false);
  const down = () => { setPressed(true); if (blocked || busy) return; if (give !== 1) motion.handlers.onPressIn(); onPressIn?.(); };
  const up = () => { setPressed(false); if (give !== 1) motion.handlers.onPressOut(); onPressOut?.(); };
  const state = { pressed, focused: focus.on, blocked: !!blocked, busy };
  // A plain flag, set in the same tick: state would let two touches of one frame both pass.
  const locked = useRef(false);

  const touched = () => {
    if (blocked) {
      tell(blocked);
      onBlocked?.(blocked);
      return;
    }
    if (busy || locked.current) return;
    locked.current = true;
    const free = () => { locked.current = false; };
    let answer: unknown;
    try {
      if (haptic) lightTap();
      answer = onPress();
    } finally {
      if (isPromise(answer)) answer.then(free, free);
      else requestAnimationFrame(free);
    }
  };

  // The browser's Pressable hears Space only on a button, and says “disabled” only by its older name.
  const forWeb = Platform.OS !== 'web' ? null : {
    accessibilityDisabled: blocked || busy ? true : undefined,
    onKeyDown: (event: { key?: string; repeat?: boolean; preventDefault?: () => void }) => {
      if (event.key !== ' ' || role === 'button' || role === 'link') return;
      event.preventDefault?.();
      if (!event.repeat) touched();
    },
  };

  const strength = veil === true ? 0.1 : veil === false ? 0 : veil;
  return (
    <Touch
      testID={testID}
      role={role}
      aria-label={label}
      accessibilityHint={blocked ?? undefined}
      aria-describedby={describedBy}
      aria-disabled={blocked || busy ? true : undefined}
      aria-busy={busy || undefined}
      aria-selected={selected}
      aria-checked={checked}
      aria-expanded={expanded}
      {...(forWeb as object | null)}
      onPress={touched}
      onPressIn={down}
      onPressOut={up}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      className={className}
      style={[{ minHeight: 44, minWidth: 44, justifyContent: 'center' }, typeof style === 'function' ? style(state) : style, pressed ? { overflow: 'hidden' } : null, focus.ring, give === 1 ? null : motion.style]}
    >
      {typeof children === 'function' ? children(state) : children}
      {pressed && !blocked && !busy && strength > 0
        ? <View aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: theme.tone.onGround, opacity: strength, pointerEvents: 'none' }} />
        : null}
    </Touch>
  );
}
