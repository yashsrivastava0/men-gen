/**
 * The small drawing of an empty place, in the look's colours: a sheet with nothing written on it, or with a mark that
 * something went wrong. Decoration only; the words beside it say what happened.
 */
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { alpha, useTheme } from '@theme';

export function EmptyArt({ failed = false }: { failed?: boolean }) {
  const theme = useTheme();
  const { main, second, card, line, onGround, error } = theme.tone;
  const soft = alpha(onGround, theme.dark ? 0.24 : 0.14);
  return (
    <View aria-hidden pointerEvents="none" style={{ alignSelf: 'center' }}>
      <Svg width={140} height={112} viewBox="0 0 140 112">
        <Circle cx={70} cy={56} r={50} fill={alpha(failed ? error : main, theme.dark ? 0.18 : 0.1)} />
        <G rotation={-8} origin="62, 60">
          <Rect x={36} y={30} width={52} height={62} rx={Math.min(theme.radius.m, 14)} fill={card} stroke={line} strokeWidth={1.5} />
        </G>
        <Rect x={50} y={22} width={54} height={66} rx={Math.min(theme.radius.m, 14)} fill={card} stroke={line} strokeWidth={1.5} />
        {failed ? (
          <>
            <Path d="M77 40v20" stroke={error} strokeWidth={5} strokeLinecap="round" />
            <Circle cx={77} cy={72} r={3.5} fill={error} />
          </>
        ) : (
          <>
            <Rect x={60} y={36} width={22} height={6} rx={3} fill={alpha(main, 0.85)} />
            <Path d="M60 53h34M60 63h34M60 73h20" stroke={soft} strokeWidth={4} strokeLinecap="round" />
          </>
        )}
        <Circle cx={112} cy={30} r={5} fill={second} />
        <Path d="M24 34v10M19 39h10" stroke={main} strokeWidth={2.5} strokeLinecap="round" />
        <Circle cx={32} cy={90} r={3} fill={alpha(second, 0.6)} />
      </Svg>
    </View>
  );
}
