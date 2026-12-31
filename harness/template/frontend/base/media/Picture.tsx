/** A picture. Its size is known before it loads, so nothing jumps; one that is missing or broken gives way to a stand-in. */
import { Image, type ImageSource } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { onServer } from '../runtime-link';
import { addressed } from './address';

type Words = { /** what it shows, for those who cannot see it */ alt: string; decorative?: false } | { decorative: true; alt?: undefined };
type Size = { ratio: number; width?: number; height?: undefined } | { width: number; height: number; ratio?: undefined };

export type PictureProps = Words & Size & {
  /** an address, a picture's ID in the data or `/files/<id>`, a bundled picture or nothing */
  source: string | number | ImageSource | null | undefined;
  /** shown while it loads, when there is none and when it is broken */
  standIn?: ReactNode;
  fit?: 'cover' | 'contain';
  corner?: number;
  testID?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
};

export function Picture({ source, alt, decorative, ratio, width, height, standIn, fit = 'cover', corner = 0, testID, className, style }: PictureProps) {
  const theme = useTheme();
  const [state, setState] = useState<{ of: unknown; is: 'there' | 'broken' } | null>(null);
  const is = state?.of === source ? state?.is : undefined;
  const none = source === null || source === undefined || source === '' || is === 'broken';
  return (
    <View
      testID={testID} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : alt} aria-hidden={decorative ? true : undefined} className={className}
      style={[{ width: width ?? '100%', overflow: 'hidden', borderRadius: corner }, ratio ? { aspectRatio: ratio } : { height }, is === 'there' ? null : { backgroundColor: theme.tone.line }, style]}
    >
      {is !== 'there' && standIn ? <View aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' }}>{standIn}</View> : null}
      {none ? null : (
        <Image source={addressed(source, onServer)} contentFit={fit} accessible={false} alt="" style={{ width: '100%', height: '100%' }} transition={theme.reducedMotion ? 0 : 120}
          onLoad={() => setState({ of: source, is: 'there' })} onError={() => setState({ of: source, is: 'broken' })} />
      )}
    </View>
  );
}
