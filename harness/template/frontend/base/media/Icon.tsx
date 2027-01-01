/** A sign: one of Lucide by its name (`arrow-left`), or an icon picture of the app. Without `label` it is decoration. */
import { Image, type ImageSource } from 'expo-image';
import * as icons from 'lucide-react-native'; // with the names of earlier years: circle-alert, edit, home
import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTheme, type Tones } from '@theme';
import { onServer } from '../runtime-link';
import { addressed } from './address';
import { noIcon, pascal } from './icon-names';

export interface IconProps {
  /** Lucide name, in either form: `arrow-left` or `ArrowLeft` */
  name?: string;
  /** an icon file of the app instead */
  source?: ImageSource | number | string;
  size?: number;
  tone?: keyof Tones;
  colour?: string;
  thickness?: number;
  label?: string;
}

const known = icons as unknown as Record<string, LucideIcon | undefined>;
export const iconExists = (name: string): boolean => known[pascal(name)] !== undefined;

export function Icon({ name, source, size = 24, tone = 'onGround', colour, thickness = 2, label }: IconProps) {
  const theme = useTheme();
  const paint = colour ?? theme.tone[tone];
  const Drawn = name ? known[pascal(name)] : undefined;
  useEffect(() => {
    if (name && !Drawn && source === undefined) noIcon(name, Object.keys(known));
  }, [name, Drawn, source]);
  return (
    <View role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ width: size, height: size }}>
      {source !== undefined ? <Image source={addressed(source, onServer)} tintColor={paint} contentFit="contain" style={{ width: size, height: size }} /> : Drawn ? <Drawn size={size} color={paint} strokeWidth={thickness} /> : null}
    </View>
  );
}
