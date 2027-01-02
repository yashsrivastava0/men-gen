/** A sign: one of Lucide by its name (`arrow-left`), or an icon picture of the app. Without `label` it is decoration. */
import { Image, type ImageSource } from 'expo-image';
import * as icons from 'lucide-react-native'; // with the names of earlier years: circle-alert, edit, home
import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTheme, type Tones } from '@theme';
import { toneOn, useLetters } from '../layout/on';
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
  /** filled with its own colour: a chosen heart, a given star */
  filled?: boolean;
  label?: string;
}

const known = icons as unknown as Record<string, LucideIcon | undefined>;
export const iconExists = (name: string): boolean => known[pascal(name)] !== undefined;

export function Icon({ name, source, size = 24, tone, colour, thickness = 2, filled, label }: IconProps) {
  const theme = useTheme();
  const letters = useLetters();
  // a colour given as such is one of the look's own: on a coloured surface it follows the same rule as its tone
  const named = colour ? (Object.keys(theme.tone) as (keyof Tones)[]).find((one) => theme.tone[one] === colour) : tone;
  const paint = colour && !named ? colour : theme.tone[toneOn(named, letters)];
  const Drawn = name ? known[pascal(name)] : undefined;
  useEffect(() => {
    if (name && !Drawn && source === undefined) noIcon(name, Object.keys(known));
  }, [name, Drawn, source]);
  return (
    <View role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ width: size, height: size }}>
      {source !== undefined ? <Image source={addressed(source, onServer)} tintColor={paint} contentFit="contain" style={{ width: size, height: size }} /> : Drawn ? <Drawn size={size} color={paint} strokeWidth={thickness} fill={filled ? paint : 'none'} /> : null}
    </View>
  );
}
