/**
 * How a row of a list comes and goes: the first rows arrive one after another, a new row fades in, and a row that is on
 * its way out dims while it keeps its place. With reduced motion there is no movement.
 */
import { useEffect, useState, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from 'react-native-reanimated';
import { useMotion } from '../motion/motion';

/** Rows beyond this are further down than a first view: they are simply there. */
const ARRIVING = 10;

export function RowMotion({ seen, id, place, leaving, children }: { seen: Set<string>; id: string; place: number; leaving: boolean; children: ReactNode }) {
  const move = useMotion('enter');
  const [fresh] = useState(() => !move.still && place < ARRIVING && !seen.has(id));
  const shown = useSharedValue(fresh ? 0 : 1);
  const kept = useSharedValue(1);
  useEffect(() => {
    seen.add(id);
    if (!fresh) return;
    move.started(place * 40);
    shown.set(withDelay(place * 40, move.to(1)));
  }, []);
  useEffect(() => {
    kept.set(move.to(leaving ? 0.35 : 1));
  }, [leaving]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value) * kept.value, transform: [{ translateY: (1 - shown.value) * 10 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
