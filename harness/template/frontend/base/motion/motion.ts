/** Durations and easing from the look's own motion styles; still when motion is reduced; the runtime knows while it runs. */
import { useEffect, useMemo, useRef } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTheme, type Theme } from '@theme';
import { moving } from '../runtime-link';

const INSTEAD: Record<string, string[]> = {
  enter: ['appear', 'transition', 'open'],
  press: ['touch', 'tap'],
  confirm: ['done', 'success', 'special'],
  swap: ['change', 'enter', 'appear'],
};

export type MotionValue = Theme['motion'][string];

/** The style of that name, or the one of this look that stands nearest. A look without any motion stands still. */
export function motionNamed(motion: Theme['motion'], name: string): MotionValue {
  for (const key of [name, ...(INSTEAD[name] ?? [])]) if (motion[key]) return motion[key];
  return Object.values(motion)[0] ?? { ms: 0, easing: 'linear' };
}

const CURVES = { 'ease-out': Easing.out(Easing.cubic), 'ease-in-out': Easing.inOut(Easing.cubic), linear: Easing.linear };

export interface Move {
  still: boolean;
  ms: number;
  /** animates a shared value to `value`; at once when motion is reduced */
  to(value: number): number;
  /** tells the runtime that something moves for as long as this style lasts */
  started(afterMs?: number): void;
}

export function useMotion(name: string): Move {
  const theme = useTheme();
  const style = motionNamed(theme.motion, name);
  const still = theme.reducedMotion || style.ms <= 0;
  const running = useRef(new Set<() => void>());
  useEffect(() => {
    const all = running.current;
    return () => { for (const end of [...all]) end(); };
  }, []);
  return useMemo(() => ({
    still,
    ms: still ? 0 : style.ms,
    to: (value: number) => still
      ? value
      : style.easing === 'spring'
        ? withSpring(value, { duration: style.ms, dampingRatio: 0.8 })
        : withTiming(value, { duration: style.ms, easing: CURVES[style.easing] }),
    started: (afterMs = 0) => {
      if (still) return;
      const finished = moving(name);
      // Real time on purpose: motion does not run on the app clock, which may be held.
      const timer = setTimeout(() => end(), afterMs + style.ms + 50);
      const end = () => { clearTimeout(timer); if (running.current.delete(end)) finished(); };
      running.current.add(end);
    },
  }), [name, still, style.ms, style.easing]);
}

/** A slight give under the finger: spread `handlers` on a Press and put `style` on an animated view inside it. */
export function usePressMotion(depth = 0.97) {
  const move = useMotion('press');
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const go = (value: number) => { move.started(); scale.set(move.to(move.still ? 1 : value)); };
  return { style, handlers: { onPressIn: () => go(depth), onPressOut: () => go(1) } };
}
