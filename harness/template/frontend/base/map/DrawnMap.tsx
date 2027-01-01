/**
 * A map drawn in the look's colours, with the pins placed by their positions: what the browser shows, and a phone that
 * cannot draw a real map. The streets are a picture and say nothing about the place.
 */
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { alpha, useTheme } from '@theme';
import { Txt } from '../layout/Txt';
import { Press } from '../press/Press';
import { sidesOf, spotsOf, type MapViewProps, type Side } from './pins';

const MARK = 34;

export function DrawnMap({ testID, label, pins, onPin, selected = null, height = 240, empty }: MapViewProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const letters = theme.letters('note');
  const line = Math.ceil(letters.lineHeight ?? 20) + 6;
  const tall = Math.round(theme.largeText ? height * 1.3 : height); // large names need more map between them
  const widths = pins.map((pin) => Math.min(Math.max(168, Math.round(width * 0.7)), Math.ceil(pin.label.length * (letters.fontSize ?? 14) * 0.56 + theme.space(2.5))));
  // Room above the topmost pin too, so that its name can go there when the place below is taken.
  const spots = width ? spotsOf(pins, width, tall, { side: 48, top: MARK + line + 6, bottom: line + 10 }) : [];
  const sides = sidesOf(spots, widths, line, MARK, { width, height: tall }, pins.findIndex((pin) => pin.id === selected));

  return (
    <View testID={testID} role="list" aria-label={label} onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
      style={{ height: tall, overflow: 'hidden', borderRadius: theme.radius.l, borderWidth: 1, borderColor: theme.tone.line, backgroundColor: theme.tone.card }}>
      <Streets />
      {spots.map(({ x, y }, i) => {
        const pin = pins[i]!;
        const side: Side = sides[i] ?? null;
        const on = pin.id === selected;
        const wide = side ? Math.max(44, widths[i]!) : 44;
        const top = side === 'above' ? y - Math.max(44, line + MARK) : y - MARK;
        const name = (
          <View style={[{ maxWidth: wide, height: line, justifyContent: 'center', paddingHorizontal: theme.space(1), borderRadius: theme.radius.full, backgroundColor: on ? theme.tone.main : theme.tone.card }, on ? null : { borderWidth: 1, borderColor: theme.tone.line }]}>
            <Txt role="note" tone={on ? 'onMain' : 'onCard'} lines={1} align="center">{pin.label}</Txt>
          </View>
        );
        return (
          <View key={pin.id} role="listitem" style={{ position: 'absolute', left: x - 1 - wide / 2, top: top - 1, width: wide, zIndex: on ? 10000 : Math.max(1, Math.round(y)) }}>
            <Press testID={`${testID}:${pin.id}`} label={pin.label} onPress={() => onPin?.(pin.id)} selected={on} veil={false}
              style={({ pressed }) => ({ width: wide, alignItems: 'center', justifyContent: side === 'above' ? 'flex-end' : 'flex-start', opacity: pressed ? 0.7 : 1 })}>
              {side === 'above' ? name : null}
              <Mark on={on} />
              {side === 'below' ? name : null}
            </Press>
          </View>
        );
      })}
      {!pins.length && empty ? (
        <View testID={`${testID}.empty`} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.space(2) }}>
          <View style={{ paddingHorizontal: theme.space(1.5), paddingVertical: theme.space(0.75), borderRadius: theme.radius.m, backgroundColor: theme.tone.card, borderWidth: 1, borderColor: theme.tone.line }}>
            <Txt role="note" tone="quiet" align="center">{empty}</Txt>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** A pin whose tip is the middle of its lower edge; the one that stands out is larger, with a ring around its tip. */
function Mark({ on }: { on: boolean }) {
  const theme = useTheme();
  const size = on ? MARK : MARK - 4;
  return (
    <View aria-hidden style={{ height: MARK, justifyContent: 'flex-end', alignItems: 'center' }}>
      <Svg width={(size * 26) / 34} height={size} viewBox="0 0 26 34">
        <Path d="M13 1C6.4 1 1 6.2 1 12.7 1 21.6 13 33 13 33s12-11.4 12-20.3C25 6.2 19.6 1 13 1z" fill={on ? theme.tone.main : theme.tone.second} stroke={theme.tone.card} strokeWidth={2} />
        <Circle cx={13} cy={12.5} r={4.5} fill={on ? theme.tone.onMain : theme.tone.onSecond} />
      </Svg>
    </View>
  );
}

/** Water, parks, blocks and streets; it fills any box by cutting off what does not fit. */
function Streets() {
  const theme = useTheme();
  const ink = theme.tone.onGround;
  const road = theme.dark ? alpha(ink, 0.13) : theme.tone.card;
  const edge = alpha(ink, theme.dark ? 0.04 : 0.1);
  const main = ['M-20 96 C90 84 150 132 250 118 S370 66 420 74', 'M128 -20 C136 70 108 150 150 280', 'M286 -20 C270 60 318 150 306 280'];
  const side = 'M-20 42 H420 M-20 156 L170 170 L420 150 M-20 214 H420 M44 -20 V280 M208 -20 L220 120 L206 280 M356 -20 V280 M128 42 L286 30 M150 232 L306 190';
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
        <Rect x={-20} y={-20} width={440} height={300} fill={alpha(ink, theme.dark ? 0.03 : 0.055)} />
        <Rect x={50} y={104} width={66} height={46} rx={10} fill={alpha(theme.tone.success, 0.18)} />
        <Path d="M314 6 C356 -4 396 14 400 46 C404 66 380 62 352 58 C322 54 302 20 314 6z" fill={alpha(theme.tone.success, 0.18)} />
        <Path d="M-20 196 C40 180 78 234 150 236 S262 190 330 196 S400 226 420 220 L420 280 L-20 280z" fill={theme.dark ? alpha('#3D7EA6', 0.28) : alpha('#6FA8C9', 0.34)} />
        <Path d={side} fill="none" stroke={road} strokeWidth={5} />
        <G fill="none" strokeLinecap="round">
          {main.map((d) => <Path key={d} d={d} stroke={edge} strokeWidth={13} />)}
          {main.map((d) => <Path key={d} d={d} stroke={road} strokeWidth={10} />)}
        </G>
      </Svg>
    </View>
  );
}
