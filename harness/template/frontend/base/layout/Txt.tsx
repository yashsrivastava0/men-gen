/** All text of the app. `role` is a font role of the look; it grows with the phone's text size and is never cut unless `lines` says so. */
import type { ReactNode } from 'react';
import { Platform, Text, type StyleProp, type TextStyle } from 'react-native';
import { useTheme, type Tones } from '@theme';

export interface TxtProps {
  children: ReactNode;
  /** display, title, heading, body, button, note … by the look's names */
  role?: string;
  tone?: keyof Tones;
  /** at most so many lines; leave it out wherever the words must show in full */
  lines?: number;
  align?: 'start' | 'center' | 'end';
  /** 1 to 6: read as a heading of that level */
  heading?: 1 | 2 | 3 | 4 | 5 | 6;
  /** read aloud when it changes */
  live?: boolean;
  testID?: string;
  nativeID?: string;
  className?: string;
  style?: StyleProp<TextStyle>;
}

export function Txt({ children, role = 'body', tone, lines, align, heading, live, testID, nativeID, className, style }: TxtProps) {
  const theme = useTheme();
  // A class name may bring the colour, so the default colour gives way to it.
  const colour = tone ? { color: theme.tone[tone] } : className?.includes('text-') ? null : { color: theme.tone.onGround };
  const place = align ? { textAlign: align === 'center' ? 'center' : align === 'end' ? 'right' : 'left' } as const : null;
  return (
    <Text
      testID={testID}
      nativeID={nativeID}
      className={className}
      numberOfLines={lines}
      accessibilityRole={heading ? 'header' : undefined}
      aria-level={heading}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[theme.letters(role), colour, place, Platform.OS === 'web' ? { overflowWrap: 'anywhere' } as unknown as TextStyle : null, style]}
    >
      {children}
    </Text>
  );
}
