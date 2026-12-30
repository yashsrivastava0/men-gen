/**
 * A ready-made animation. With reduced motion it stands still on its last picture, or on `stillAt` (0 to 1). When the
 * player or the file cannot be loaded, `standIn` is shown and the screen goes on.
 */
import type { LottieViewProps } from 'lottie-react-native';
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@theme';
import { moving } from '../runtime-link';

/** Loaded only when a screen has an animation, so a player that is missing breaks that one picture and nothing else. */
const Player = lazy(() => import('lottie-react-native'));

class Guard extends Component<{ standIn: ReactNode; onBroken: () => void; children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  override componentDidCatch() { this.props.onBroken(); }
  override render() { return this.state.broken ? this.props.standIn : this.props.children; }
}

export interface LottieProps {
  source: LottieViewProps['source'];
  width: number;
  height: number;
  loop?: boolean;
  stillAt?: number;
  /** shown while the player loads, and for good when it cannot */
  standIn?: ReactNode;
  label?: string;
  testID?: string;
  onEnd?: () => void;
}

export function Lottie({ source, width, height, loop = false, stillAt = 1, standIn = null, label, testID, onEnd }: LottieProps) {
  const { reducedMotion } = useTheme();
  const [failed, setFailed] = useState<unknown>(null);
  const finished = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (reducedMotion || loop) return undefined; // an endless one does not count as moving
    const end = moving('lottie');
    finished.current = end;
    return end;
  }, [reducedMotion, loop, source]);
  const broken = useCallback(() => { finished.current?.(); setFailed(source); }, [source]);
  return (
    <View testID={testID} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {failed === source ? standIn : (
        <Guard standIn={standIn} onBroken={broken}>
          <Suspense fallback={standIn}>
            <Player key={reducedMotion ? 'still' : 'moving'} source={source} autoPlay={!reducedMotion} loop={!reducedMotion && loop} progress={reducedMotion ? stillAt : undefined}
              onAnimationFailure={broken} onAnimationFinish={() => { finished.current?.(); onEnd?.(); }} style={{ width, height }} />
          </Suspense>
        </Guard>
      )}
    </View>
  );
}
