/**
 * A soft mesh of the look's colours behind what is on it: a greeting, the card that matters. An iPhone with iOS 18 draws
 * a real mesh; the browser, Android and older iPhones draw four soft spots of colour. With less than full effects it is
 * the flat card colour. The strengths are low on purpose: every text must read on it, light and dark.
 */
import { useId } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { alpha, useTheme } from '@theme';
import { Column, type BoxProps } from '../layout/pieces';
import { BEHIND } from './behind';

export type MeshSurfaceProps = Omit<BoxProps, 'tone'>;

export function MeshSurface({ testID, style, children, ...box }: MeshSurfaceProps) {
  const theme = useTheme();
  return (
    <Column {...box} testID={testID} tone="card" style={[{ overflow: 'hidden' }, style]}>
      {theme.effects === 'full' ? (
        <View testID={testID ? `${testID}.mesh` : undefined} aria-hidden pointerEvents="none" style={BEHIND}><Mesh /></View>
      ) : null}
      {children}
    </Column>
  );
}

function Mesh() {
  const theme = useTheme();
  const id = `mesh${useId().replace(/\W/g, '')}`;
  const { main, second } = theme.tone;
  const strong = theme.dark ? 0.22 : 0.19;
  const soft = theme.dark ? 0.14 : 0.11;
  // The four corners, from the top start going round: the colour and how strong it is there. The main colour leads.
  const corners = [[main, strong], [second, soft], [main, soft], [second, soft / 2]] as const;

  if (Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 18) {
    const { MeshGradientView } = require('expo-mesh-gradient') as typeof import('expo-mesh-gradient');
    const [topStart, topEnd, footEnd, footStart] = corners.map(([colour, strength]) => alpha(colour, strength));
    const none = alpha(main, 0);
    return (
      <MeshGradientView style={BEHIND} columns={3} rows={3} ignoresSafeArea={false}
        points={[[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.62, 0.42], [1, 0.5], [0, 1], [0.4, 1], [1, 1]]}
        colors={[topStart!, none, topEnd!, none, none, none, footStart!, none, footEnd!]} />
    );
  }

  const places = [['0%', '0%'], ['100%', '0%'], ['100%', '100%'], ['0%', '100%']] as const;
  return (
    <Svg width="100%" height="100%">
      <Defs>
        {corners.map(([colour, strength], i) => (
          <RadialGradient key={i} id={`${id}_${i}`} cx={places[i]![0]} cy={places[i]![1]} fx={places[i]![0]} fy={places[i]![1]} r="80%">
            <Stop offset="0" stopColor={colour} stopOpacity={strength} />
            <Stop offset="0.5" stopColor={colour} stopOpacity={strength * 0.45} />
            <Stop offset="1" stopColor={colour} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {corners.map((_, i) => <Rect key={i} width="100%" height="100%" fill={`url(#${id}_${i})`} />)}
    </Svg>
  );
}
