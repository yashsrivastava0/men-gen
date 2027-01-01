/**
 * Something arrives in the look's `enter` style: it fades in and, by `way`, rises, slides in from the side, grows or only
 * fades. `order` lets rows follow each other. With reduced motion it is there at once.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from 'react-native-reanimated';
import type { PageMotion } from '@theme';
import { useMotion } from './motion';

export interface AppearProps {
  children: ReactNode;
  /** name of the motion style; `enter` when left out */
  motion?: string;
  /** how far it travels, in points */
  from?: number;
  /** how it comes; `rise` when left out */
  way?: PageMotion;
  order?: number;
  style?: StyleProp<ViewStyle>;
}

export function Appear({ children, motion = 'enter', from = 12, way = 'rise', order = 0, style }: AppearProps) {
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
  const moved = useAnimatedStyle(() => {
    const left = 1 - shown.value;
    return {
      opacity: Math.min(1, shown.value),
      transform: way === 'slide' ? [{ translateX: left * from * 3 }]
        : way === 'zoom' ? [{ scale: 1 - left * 0.06 }]
        : way === 'fade' ? [] : [{ translateY: left * from }],
    };
  });
  return <Animated.View style={[style, moved]}>{children}</Animated.View>;
}
