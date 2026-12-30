/** Something arrives: it fades in and rises a little, in the look's `enter` style. `order` lets rows follow each other. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from 'react-native-reanimated';
import { useMotion } from './motion';

export interface AppearProps {
  children: ReactNode;
  /** name of the motion style; `enter` when left out */
  motion?: string;
  /** how far it rises, in points */
  from?: number;
  order?: number;
  style?: StyleProp<ViewStyle>;
}

export function Appear({ children, motion = 'enter', from = 12, order = 0, style }: AppearProps) {
  const move = useMotion(motion);
  const shown = useSharedValue(move.still ? 1 : 0);
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) { shown.set(1); return; } // only once, when it arrives
    arrived.current = true;
    const wait = Math.min(order, 8) * 40;
    move.started(wait);
    shown.set(move.still ? 1 : withDelay(wait, move.to(1)));
  }, [move, order, shown]);
  const moved = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value), transform: [{ translateY: (1 - shown.value) * from }] }));
  return <Animated.View style={[style, moved]}>{children}</Animated.View>;
}
