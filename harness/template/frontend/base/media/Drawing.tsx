/** A line drawing made of SVG parts of react-native-svg; colours come from the theme as they are passed in. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';

export interface DrawingProps { /** size of the drawing's own field, for example [96, 88] */ field: [number, number]; width?: number; label?: string; testID?: string; children: ReactNode }

export function Drawing({ field, width = field[0], label, testID, children }: DrawingProps) {
  const height = (width * field[1]) / field[0];
  return (
    <View testID={testID} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${field[0]} ${field[1]}`}>{children}</Svg>
    </View>
  );
}
export { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Polyline, RadialGradient, Rect, Stop } from 'react-native-svg';
