/** Stand-ins while something loads for the first time. They come only after 300 ms, so a quick answer shows no flicker. */
import { useEffect, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { later } from '../runtime-link';

export interface LoadingProps {
  testID?: string;
  /** said to a screen reader */
  label: string;
  /** how many lines stand in, when no own shapes are given */
  rows?: number;
  children?: ReactNode;
  afterMs?: number;
  style?: StyleProp<ViewStyle>;
}

export function Bone({ width = '100%', height = 16, corner, style }: { width?: number | `${number}%`; height?: number; corner?: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View aria-hidden style={[{ width, height, borderRadius: corner ?? Math.min(theme.corner, height / 2), backgroundColor: theme.tone.line }, style]} />;
}

export function Loading({ testID, label, rows = 3, children, afterMs = 300, style }: LoadingProps) {
  const theme = useTheme();
  const [shown, setShown] = useState(afterMs <= 0);
  useEffect(() => (afterMs <= 0 ? undefined : later(afterMs, () => setShown(true))), [afterMs]);
  return (
    <View testID={testID} role="status" aria-busy aria-label={label} style={[{ gap: theme.space(1), opacity: shown ? 1 : 0 }, style]}>
      {children ?? Array.from({ length: rows }, (_, line) => (
        <View key={line} style={{ gap: theme.space(0.5) }}><Bone height={20} width={line % 2 === 0 ? '70%' : '55%'} /><Bone height={14} width="90%" /></View>
      ))}
    </View>
  );
}
