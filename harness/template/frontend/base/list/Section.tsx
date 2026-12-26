/** A group of things under a heading. */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { Txt } from '../layout/Txt';

export interface SectionProps { title: string; note?: string; /** beside the heading, for example a link */ side?: ReactNode; level?: 2 | 3 | 4; gap?: number; testID?: string; children: ReactNode; className?: string; style?: StyleProp<ViewStyle> }

export function Section({ title, note, side, level = 2, gap = 0.5, testID, children, className, style }: SectionProps) {
  const theme = useTheme();
  return (
    <View testID={testID} role="region" aria-label={title} className={className} style={[{ gap: theme.space(gap) }, style]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.space(0.5) }}>
        <View style={{ flexShrink: 1 }}>
          <Txt role="heading" heading={level}>{title}</Txt>
          {note ? <Txt role="note" tone="quiet">{note}</Txt> : null}
        </View>
        {side}
      </View>
      {children}
    </View>
  );
}
