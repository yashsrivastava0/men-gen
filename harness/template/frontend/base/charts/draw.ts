/** From 0 to 1 once, when a chart first shows, in the look's `enter` motion; 1 at once when motion is reduced. */
import { useEffect, useRef } from 'react';
import { useSharedValue } from 'react-native-reanimated';
import { useMotion } from '../motion/motion';

export function useDrawIn() {
  const move = useMotion('enter');
  const drawn = useSharedValue(move.still ? 1 : 0);
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current) { drawn.set(1); return; } // only once: later values are simply there
    begun.current = true;
    move.started();
    drawn.set(move.to(1));
  }, [move, drawn]);
  return drawn;
}
