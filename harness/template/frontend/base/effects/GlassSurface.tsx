/**
 * Blur over what lies behind: a panel or a bar on top of a picture or a list. An iPhone (liquid glass where the phone has
 * it) and the browser draw it with full effects. Android and a slow phone get a plain card with a line, so nothing may be
 * said by the effect alone.
 */
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Platform } from 'react-native';
import { useTheme } from '@theme';
import { Column, type BoxProps } from '../layout/pieces';
import { BEHIND } from './behind';

export interface GlassSurfaceProps extends Omit<BoxProps, 'tone'> {
  /** 1 to 100: how strong the blur is */
  strength?: number;
}

export function GlassSurface({ strength = 40, style, children, ...box }: GlassSurfaceProps) {
  const theme = useTheme();
  const drawn = Platform.OS !== 'android' && theme.effects === 'full';
  const scheme = theme.dark ? 'dark' : 'light';
  const round = box.corner === true ? theme.corner : typeof box.corner === 'string' ? theme.radius[box.corner] : box.corner || undefined;
  return (
    <Column {...box} {...(drawn ? {} : { tone: 'card' as const })} style={[{ overflow: 'hidden' }, drawn ? null : { borderWidth: 1, borderColor: theme.tone.line }, style]}>
      {!drawn ? null : isLiquidGlassAvailable() ? (
        <GlassView aria-hidden pointerEvents="none" colorScheme={scheme} style={[BEHIND, round ? { borderRadius: round } : null]} />
      ) : (
        <BlurView aria-hidden pointerEvents="none" intensity={strength} tint={scheme} style={BEHIND} />
      )}
      {children}
    </Column>
  );
}
