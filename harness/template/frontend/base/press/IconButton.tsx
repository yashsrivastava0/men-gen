/** A button that shows only a sign. `label` is required: without words, a screen reader needs them. */
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { Press, type PressProps } from './Press';

export interface IconButtonProps extends Omit<PressProps, 'children' | 'style'> {
  icon: ReactNode;
  /** touch place in points, at least 44 */
  size?: number;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({ icon, size = 44, style, ...press }: IconButtonProps) {
  const theme = useTheme();
  const side = Math.max(44, size);
  return (
    <Press {...press} style={[{ width: side, height: side, alignItems: 'center', justifyContent: 'center', borderRadius: theme.buttonCorner }, press.blocked ? { opacity: 0.5 } : null, style]}>
      {icon}
    </Press>
  );
}
