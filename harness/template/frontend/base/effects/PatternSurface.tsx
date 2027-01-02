/**
 * A drawn pattern behind what is on it: checks of a tablecloth, tiles of a floor, rays of a sign. It is what gives a flat
 * colour the surface of a thing. Lines and shapes only, so it costs nothing and looks the same on every phone.
 */
import { useId, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { useTheme, type PatternKind, type Tones } from '@theme';
import { Letters, lettersOn } from '../layout/on';
import { Column, type BoxProps } from '../layout/pieces';
import { BEHIND } from './behind';

export interface PatternSurfaceProps extends BoxProps {
  kind: PatternKind;
  /** the colour of the pattern; left out: the letters of the surface, faint */
  ink?: keyof Tones;
  /** 0 to 1, how strongly it is seen; words must read on it */
  strength?: number;
  /** size of one repeat in points */
  size?: number;
}

export function PatternSurface({ kind, ink, strength, size, tone = 'card', style, children, ...box }: PatternSurfaceProps) {
  return (
    <Column {...box} tone={tone} style={[{ overflow: 'hidden' }, style]}>
      <Marks kind={kind} on={tone} ink={ink} strength={strength} size={size} />
      <Letters.Provider value={lettersOn(tone)}>{children}</Letters.Provider>
    </Column>
  );
}

const SIZE: Record<PatternKind, number> = { checks: 32, stripes: 20, tiles: 36, dots: 18, grid: 24, waves: 36, rays: 0 };

/** The pattern alone, over the whole of what holds it. */
export function Marks({ kind, on, ink, strength = 0.1, size }: { kind: PatternKind; on: keyof Tones; ink?: keyof Tones; strength?: number; size?: number }) {
  const theme = useTheme();
  const id = `marks${useId().replace(/\W/g, '')}`;
  const colour = theme.tone[ink ?? lettersOn(on)];
  const s = size ?? SIZE[kind];
  const shape: Record<Exclude<PatternKind, 'rays'>, ReactNode> = {
    // two crossing bands, darker where they meet: woven cloth
    checks: <G fill={colour}><Rect width={s / 2} height={s} fillOpacity={0.6} /><Rect width={s} height={s / 2} fillOpacity={0.6} /></G>,
    stripes: <Rect width={s / 2} height={s} fill={colour} />,
    // a four-pointed star between quarter circles: a cement tile
    tiles: (
      <G stroke={colour} strokeWidth={1.25} fill="none">
        <Path d={`M0 ${s / 2}A${s / 2} ${s / 2} 0 0 0 ${s / 2} 0M${s / 2} ${s}A${s / 2} ${s / 2} 0 0 1 ${s} ${s / 2}M0 ${s / 2}A${s / 2} ${s / 2} 0 0 1 ${s / 2} ${s}M${s / 2} 0A${s / 2} ${s / 2} 0 0 0 ${s} ${s / 2}`} />
        <Circle cx={s / 2} cy={s / 2} r={s / 9} fill={colour} stroke="none" />
      </G>
    ),
    dots: <Circle cx={s / 2} cy={s / 2} r={s / 9} fill={colour} />,
    grid: <Path d={`M${s} 0H0V${s}`} stroke={colour} strokeWidth={1} fill="none" />,
    waves: <Path d={`M0 ${s / 2}q${s / 4} ${-s / 4} ${s / 2} 0t${s / 2} 0`} stroke={colour} strokeWidth={1.5} fill="none" />,
  };
  return (
    <View aria-hidden style={[BEHIND, { opacity: strength, pointerEvents: 'none' }]}>
      {kind === 'rays' ? (
        // from the lower middle outwards, like the sun on a shop sign
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice">
          {Array.from({ length: 12 }, (_, i) => {
            const at = (turn: number): string => `${50 + 160 * Math.cos(Math.PI + (Math.PI * turn) / 24)} ${100 + 160 * Math.sin(Math.PI + (Math.PI * turn) / 24)}`;
            return <Path key={i} d={`M50 100L${at(i * 2)}L${at(i * 2 + 1)}Z`} fill={colour} />;
          })}
        </Svg>
      ) : (
        <Svg width="100%" height="100%">
          <Defs><Pattern id={id} width={s} height={s} patternUnits="userSpaceOnUse">{shape[kind]}</Pattern></Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}
