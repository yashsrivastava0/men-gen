/**
 * A soft gradient between two tones of the look: a header, the card that matters, a foot. With less than full effects
 * (the web preview, a slow phone, less motion, the switch) it is its first tone, flat, and looks finished that way.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, type Tones } from '@theme';
import { Column, type BoxProps } from '../layout/pieces';
import { BEHIND } from './behind';

export interface GradientSurfaceProps extends Omit<BoxProps, 'tone'> {
  /** tones of the look; choose two that the same letters read well on */
  from?: keyof Tones;
  to?: keyof Tones;
  /** sideways instead of from top to bottom */
  across?: boolean;
}

export function GradientSurface({ from = 'card', to = 'ground', across, style, children, ...box }: GradientSurfaceProps) {
  const theme = useTheme();
  return (
    <Column {...box} tone={from} style={[{ overflow: 'hidden' }, style]}>
      {theme.effects === 'full' ? (
        <LinearGradient aria-hidden pointerEvents="none" colors={[theme.tone[from], theme.tone[to]]} start={{ x: 0, y: 0 }} end={across ? { x: 1, y: 0 } : { x: 0, y: 1 }} style={BEHIND} />
      ) : null}
      {children}
    </Column>
  );
}
