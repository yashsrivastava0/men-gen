/** One thing takes the place of another: when `of` changes, the new content fades in where the old one was. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useMotion } from './motion';

export interface SwapProps { of: string | number | boolean; children: ReactNode; motion?: string; style?: StyleProp<ViewStyle> }

export function Swap({ of, children, motion = 'swap', style }: SwapProps) {
  const move = useMotion(motion);
  const shown = useSharedValue(1);
  const last = useRef(of);
  useEffect(() => {
    if (last.current === of) return;
    last.current = of;
    if (move.still) return;
    shown.set(0);
    move.started();
    shown.set(move.to(1));
  }, [of, move, shown]);
  const faded = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value) }));
  return <Animated.View style={[style, faded]}>{children}</Animated.View>;
}
