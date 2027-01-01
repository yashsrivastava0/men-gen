/**
 * A value on a line: drag it or touch a place. A screen reader steps it up and down, the keyboard moves it with the
 * arrows, Page up and down, Home and End. A drag up or down still scrolls the page.
 */
import { useEffect, useRef, useState } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useTheme } from '@theme';
import { subId } from '../ids';
import { Txt } from '../layout/Txt';
import { useMotion } from '../motion/motion';
import { useFocusRing } from '../press/focus';
import { tell } from '../runtime-link';
import { clamp, raised, Reason, well } from './shared';

export interface SliderProps {
  testID: string;
  /** what is set */
  label: string;
  value: number;
  onChange: (value: number) => unknown;
  min?: number;
  max?: number;
  step?: number;
  /** how a value is written and said */
  shown?: (value: number) => string;
  showLabel?: boolean;
  /** words under the two ends */
  ends?: readonly [string, string];
  blocked?: string | null;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const THUMB = 28;
const TRACK = 8;

export function Slider({ testID, label, value, onChange, min = 0, max = 100, step = 1, shown = String, showLabel = true, ends, blocked, className, style }: SliderProps) {
  const theme = useTheme();
  const move = useMotion('press');
  const focus = useFocusRing();
  const width = useRef(0);
  const [held, setHeld] = useState(false);
  const span = max - min || 1;
  const now = clamp(value, min, max);
  const share = (now - min) / span;

  const set = (next: number) => {
    if (blocked) { tell(blocked); return; }
    const snapped = clamp(Math.round((min + Math.round((next - min) / step) * step) * 1e6) / 1e6, min, max);
    if (snapped !== now) onChange(snapped);
  };
  const at = (x: number) => {
    const room = width.current - THUMB;
    if (room > 0) set(min + clamp((x - THUMB / 2) / room, 0, 1) * span);
  };
  // Sideways is ours, up and down stays the page's. In the browser that needs `touchAction` on each gesture: the hooks
  // keep it but their types do not name it, and set on the detector alone it is lost when the slider draws itself again.
  const pan = usePanGesture({
    runOnJS: true,
    // @ts-expect-error missing from the type, see above
    touchAction: 'pan-y',
    activeOffsetX: [-6, 6], failOffsetY: [-12, 12],
    onActivate: (e) => { setHeld(true); at(e.x); }, onUpdate: (e) => { if (!blocked) at(e.x); }, onFinalize: () => setHeld(false),
  });
  const tap = useTapGesture({
    runOnJS: true,
    // @ts-expect-error missing from the type, see above
    touchAction: 'pan-y',
    onActivate: (e) => at(e.x),
  });
  const gesture = useCompetingGestures(pan, tap);

  const place = useSharedValue(share);
  const grown = useSharedValue(1);
  useEffect(() => {
    if (place.value === share) return;
    if (!held) move.started();
    place.set(held ? share : move.to(share)); // under the finger it follows at once
  }, [share, held, move, place]);
  useEffect(() => { grown.set(move.to(held ? 1.18 : 1)); }, [held, move, grown]);
  const filled = useAnimatedStyle(() => ({ width: `${place.value * 100}%` }));
  const thumb = useAnimatedStyle(() => ({ left: `${place.value * 100}%`, transform: [{ scale: grown.value }] }));

  const big = Math.max(step, span / 10);
  const keys: Record<string, number> = { ArrowRight: now + step, ArrowUp: now + step, ArrowLeft: now - step, ArrowDown: now - step, PageUp: now + big, PageDown: now - big, Home: min, End: max };
  const forWeb = Platform.OS !== 'web' ? null : {
    tabIndex: 0,
    onKeyDown: (event: { key: string; preventDefault?: () => void }) => {
      const next = keys[event.key];
      if (next === undefined) return;
      event.preventDefault?.();
      set(next);
    },
    onFocus: focus.onFocus,
    onBlur: focus.onBlur,
  };
  const written = shown(now);

  return (
    <View className={className} style={[{ gap: theme.space(0.25), alignSelf: 'stretch' }, style]}>
      {showLabel ? (
        <View aria-hidden style={{ flexDirection: theme.largeText ? 'column' : 'row', alignItems: theme.largeText ? 'flex-start' : 'baseline', justifyContent: 'space-between', gap: theme.space(0.5) }}>
          <Txt role="label">{label}</Txt>
          <Txt role="title" testID={subId(testID, 'value')}>{written}</Txt>
        </View>
      ) : null}
      <GestureDetector gesture={gesture} touchAction="pan-y">
        <View testID={testID} collapsable={false} accessible role="slider" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={now} aria-valuetext={written}
          aria-disabled={blocked ? true : undefined}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => set(now + (event.nativeEvent.actionName === 'increment' ? step : -step))}
          onLayout={(event) => { width.current = event.nativeEvent.layout.width; }}
          {...(forWeb as object | null)}
          style={[{ height: 44, justifyContent: 'center', direction: 'ltr', borderRadius: theme.radius.s, opacity: blocked ? 0.5 : 1 }, Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null, focus.ring]}>
          <View style={{ height: TRACK, borderRadius: TRACK / 2, backgroundColor: well(theme), pointerEvents: 'none' }}>
            <View style={{ position: 'absolute', left: 0, width: THUMB / 2 + 2, height: TRACK, borderTopLeftRadius: TRACK / 2, borderBottomLeftRadius: TRACK / 2, backgroundColor: theme.tone.main }} />
            <View style={{ position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: TRACK }}>
              <Animated.View testID={`${testID}.fill`} style={[{ height: TRACK, backgroundColor: theme.tone.main }, filled]} />
              <Animated.View style={[{ position: 'absolute', top: (TRACK - THUMB) / 2, width: THUMB, height: THUMB, marginLeft: -THUMB / 2 }, thumb]}>
                <View style={[{ width: THUMB, height: THUMB, borderRadius: THUMB / 2, alignItems: 'center', justifyContent: 'center' }, raised(theme, 2), { backgroundColor: theme.dark ? theme.tone.onGround : theme.tone.card }]}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: theme.tone.main }} />
                </View>
              </Animated.View>
            </View>
          </View>
        </View>
      </GestureDetector>
      {ends ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.space(1), direction: 'ltr' }}>
          <Txt role="note" tone="quiet">{ends[0]}</Txt>
          <Txt role="note" tone="quiet" align="end">{ends[1]}</Txt>
        </View>
      ) : null}
      <Reason testID={testID} blocked={blocked} />
    </View>
  );
}
