/** A thing the person did is confirmed: its content swells once when `when` turns true, in the look's `confirm` style. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { lightTap } from '../runtime-link';
import { useMotion } from './motion';

export interface ConfirmProps { when: boolean; children: ReactNode; haptic?: boolean; motion?: string; style?: StyleProp<ViewStyle> }

export function Confirm({ when, children, haptic = false, motion = 'confirm', style }: ConfirmProps) {
  const move = useMotion(motion);
  const size = useSharedValue(1);
  const before = useRef(when);
  useEffect(() => {
    const turnedOn = when && !before.current;
    before.current = when;
    if (!turnedOn) return;
    if (haptic) lightTap();
    if (move.still) return;
    size.set(0.85);
    move.started();
    size.set(move.to(1));
  }, [when, haptic, move, size]);
  const swollen = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={[style, swollen]}>{children}</Animated.View>;
}
