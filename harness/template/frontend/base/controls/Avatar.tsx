/** A person or thing in a circle: the picture, or the initials on a wash of the main colour when there is none. */
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { alpha, useTheme } from '@theme';
import { Picture, type PictureProps } from '../media/Picture';
import { Press } from '../press/Press';
import { readable } from './shared';

export interface AvatarProps {
  testID: string;
  /** who or what it is; the initials come from it */
  name: string;
  /** what a screen reader says; the name when left out */
  label?: string;
  source?: PictureProps['source'];
  size?: number;
  /** only decoration, because the name is written beside it */
  decorative?: boolean;
  /** makes it a button */
  onPress?: () => unknown;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

/** The first letter of the first and of the last word. */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).map((word) => Array.from(word.replace(/^[("'[{.\-]+/, ''))[0]).filter(Boolean) as string[];
  return (words.length > 1 ? `${words[0]}${words[words.length - 1]}` : (words[0] ?? '')).toLocaleUpperCase();
}

export function Avatar({ testID, name, label = name, source, size = 44, decorative, onPress, className, style }: AvatarProps) {
  const theme = useTheme();
  const wash = theme.dark ? 0.22 : 0.13;
  const letters = Math.round(size * 0.38);
  const face = (
    <Picture source={source} decorative width={size} height={size} corner={size / 2}
      style={{ backgroundColor: alpha(theme.tone.main, wash), borderWidth: 1, borderColor: alpha(theme.tone.onGround, 0.08) }}
      standIn={(
        // The circle does not grow with the text size, so its letters do not either; the name is said in full.
        <Text allowFontScaling={false} style={[theme.letters('button'), { fontSize: letters, lineHeight: Math.ceil(letters * 1.25), letterSpacing: 0.5, color: readable(theme.tone.main, theme.tone.card, wash, theme.tone.onGround) }]}>
          {initialsOf(name)}
        </Text>
      )}
    />
  );
  if (onPress) {
    return (
      <Press testID={testID} label={label} onPress={onPress} className={className} style={[{ width: Math.max(44, size), height: Math.max(44, size), alignItems: 'center', justifyContent: 'center', borderRadius: size }, style]}>
        {face}
      </Press>
    );
  }
  return (
    <View testID={testID} accessible={!decorative} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : label} aria-hidden={decorative || undefined} className={className} style={[{ width: size, height: size }, style]}>
      {face}
    </View>
  );
}
