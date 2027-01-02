/** The plain layout pieces: Row, Column, Spacer, Rule (Divider) and Scroll. Distances are steps of the look's spacing. */
import type { ReactNode, Ref } from 'react';
import { ScrollView, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, type Level, type Tones } from '@theme';
import { Letters, SideRoom, lettersOn, useSideRoom } from './on';

type Place = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
type Spread = 'start' | 'center' | 'end' | 'between' | 'around';
const ALIGN = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', baseline: 'baseline' } as const;
const JUSTIFY = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', around: 'space-around' } as const;

export interface BoxProps {
  children?: ReactNode;
  /** distance between the children, in steps of the look's spacing */
  gap?: number;
  /** room inside, in steps */
  pad?: number;
  padX?: number;
  padY?: number;
  align?: Place;
  spread?: Spread;
  /** takes the room that is left */
  grow?: boolean;
  /** where it sits across its parent; 'start' makes it only as wide as what is in it (a tag, a pill) */
  self?: Exclude<Place, 'baseline'>;
  tone?: keyof Tones;
  /** true or 'm': the look's corner; 's' small things, 'l' cards and sheets, 'full' round; or points */
  corner?: boolean | number | 's' | 'm' | 'l' | 'full';
  /** lifts it off the ground in the look's own way: 1 a card, 2 floating, 3 over everything. Ground colour: card */
  raised?: Level;
  testID?: string;
  label?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

function useBox(p: BoxProps): ViewStyle {
  const theme = useTheme();
  const box: { -readonly [K in keyof ViewStyle]: ViewStyle[K] } = {};
  if (p.gap !== undefined) box.gap = theme.space(p.gap);
  if (p.pad !== undefined) box.padding = theme.space(p.pad);
  if (p.padX !== undefined) box.paddingHorizontal = theme.space(p.padX);
  if (p.padY !== undefined) box.paddingVertical = theme.space(p.padY);
  if (p.align) box.alignItems = ALIGN[p.align];
  if (p.spread) box.justifyContent = JUSTIFY[p.spread];
  if (p.grow) { box.flexGrow = 1; box.flexShrink = 1; box.minWidth = 0; }
  if (p.self) box.alignSelf = ALIGN[p.self];
  if (p.tone) box.backgroundColor = theme.tone[p.tone];
  else if (p.raised) box.backgroundColor = theme.tone.card;
  if (p.corner) box.borderRadius = p.corner === true ? theme.corner : typeof p.corner === 'number' ? p.corner : theme.radius[p.corner];
  // A card with round corners keeps what is in it inside them.
  if (p.corner && (p.tone || p.raised)) box.overflow = 'hidden';
  return p.raised ? Object.assign(box, theme.elevation(p.raised)) : box;
}

/** Words and signs in a coloured box take the letters of its colour, unless they name a tone themselves. */
const On = ({ box, children }: { box: BoxProps; children: ReactNode }) => {
  const surface = box.tone ?? (box.raised ? 'card' : undefined);
  return surface ? <Letters.Provider value={lettersOn(surface)}><SideRoom.Provider value={0}>{children}</SideRoom.Provider></Letters.Provider> : children;
};

export function Column(props: BoxProps) {
  const box = useBox(props);
  return <View testID={props.testID} aria-label={props.label} className={props.className} style={[box, props.style]}><On box={props}>{props.children}</On></View>;
}

export interface RowProps extends BoxProps {
  wrap?: boolean;
  /** goes below each other when the text is very large (on unless set to false) */
  stack?: boolean;
}

export function Row({ wrap, stack = true, ...props }: RowProps) {
  const theme = useTheme();
  const box = useBox(props);
  const below = stack && theme.largeText;
  const way: ViewStyle = below ? { flexDirection: 'column', alignItems: 'stretch' } : { flexDirection: 'row', alignItems: box.alignItems ?? 'center', flexWrap: wrap ? 'wrap' : 'nowrap' };
  return <View testID={props.testID} aria-label={props.label} className={props.className} style={[box, way, props.style]}><On box={props}>{props.children}</On></View>;
}

/** Empty room: `size` steps, or all that is left when no size is given. */
export function Spacer({ size }: { size?: number }) {
  const theme = useTheme();
  const points = size === undefined ? undefined : theme.space(size);
  return <View aria-hidden style={points === undefined ? { flexGrow: 1 } : { width: points, height: points, flexShrink: 0 }} />;
}

export interface RuleProps { thickness?: number; tone?: keyof Tones; upright?: boolean; className?: string; style?: StyleProp<ViewStyle> }

export function Rule({ thickness = 1, tone = 'line', upright, className, style }: RuleProps) {
  const theme = useTheme();
  const size: ViewStyle = upright ? { width: thickness, alignSelf: 'stretch' } : { height: thickness, alignSelf: 'stretch' };
  return <View aria-hidden className={className} style={[size, { backgroundColor: theme.tone[tone] }, style]} />;
}
export const Divider = Rule;

export interface ScrollProps { children: ReactNode; sideways?: boolean; testID?: string; className?: string; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle>; ref?: Ref<ScrollViewInstance> }

export function Scroll({ children, sideways, testID, className, style, contentStyle, ref }: ScrollProps) {
  const room = useSideRoom();
  // a line that goes sideways runs to the edges of the page, and its first thing stands where the text stands
  const edge: [ViewStyle, ViewStyle] | null = sideways && room ? [{ marginHorizontal: -room }, { paddingHorizontal: room }] : null;
  return (
    <ScrollView ref={ref} testID={testID} className={className} horizontal={sideways} showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" style={[sideways ? { flexGrow: 0 } : null, edge?.[0], style]} contentContainerStyle={[edge?.[1], contentStyle]}>
      {children}
    </ScrollView>
  );
}
