/**
 * The bar of the main places. It knows no route by itself: it draws the places it is given and says which one was touched.
 * An app with its own bar (a kit component named PlaceBar or Bar) replaces it with the same props.
 */
import type { ReactNode } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type Tones } from '@theme';
import { lettersOn } from './layout/on';
import { Txt } from './layout/Txt';
import { Icon } from './media/Icon';
import { Press } from './press/Press';

export interface BarPlace {
  route: string;
  label: string;
  /** a Lucide name or a drawn sign; none: words only */
  icon?: ReactNode;
  active: boolean;
  /** a number or a short word beside it */
  badge?: string | number | null;
  testID?: string;
}

export interface BarProps { places: readonly BarPlace[]; onGo: (route: string) => void; /** what a screen reader calls the bar */ label?: string; /** a pill that stands free above the lower edge, instead of a strip from side to side; left out: as the look says */ floating?: boolean; /** its surface: 'card', 'band' …; left out: the ground, and the card when it floats */ tone?: keyof Tones; /** how the place one is in is marked: a line above it, or a filled pill behind its sign; left out: as the look says */ mark?: 'line' | 'pill'; className?: string; style?: StyleProp<ViewStyle> }

export function Bar({ places, onGo, label, floating: floats, tone, mark: marked, className, style }: BarProps) {
  const theme = useTheme();
  const floating = floats ?? theme.bar.floating;
  const mark = marked ?? theme.bar.mark;
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  if (places.length === 0) return null;
  // With very large letters five words do not fit side by side: they stand two by two, and only then.
  const letter = (theme.letters('note').fontSize ?? 12) * (fontScale || 1) * 0.56;
  const room = (width - 8 - (floating ? 2 * theme.space(2) : 0)) / places.length;
  const two = theme.largeText && places.length > 2 && Math.max(...places.map((p) => p.label.length)) * letter + 12 > room;
  const surface = tone ?? (floating ? 'card' : 'ground');
  const own = className?.includes('bg-');
  const plain = surface === 'ground' || surface === 'card';
  const ground = own ? null : { backgroundColor: theme.tone[surface] };
  const bar = (
    <View role="tablist" aria-label={label} className={className} style={[
      { flexDirection: 'row', flexWrap: two ? 'wrap' : 'nowrap', paddingHorizontal: 4 },
      floating ? { borderRadius: two ? theme.radius.l : theme.radius.full, borderWidth: theme.depth === 'line' ? 1 : 0, borderColor: theme.tone.line, ...theme.elevation(2) }
        : { paddingBottom: Math.max(insets.bottom, 4), borderTopWidth: plain ? 1 : 0, borderColor: theme.tone.line },
      ground, style,
    ]}>
      {places.map((place) => {
        const pill = mark === 'pill' && place.active;
        // on a coloured bar every place has its letters, and the mark says which one is open
        const letters = place.active ? lettersOn(surface) : plain ? 'quiet' : lettersOn(surface);
        const sign = pill ? (surface === 'main' || surface === 'band' ? 'onSecond' : 'onMain') : letters;
        const badge = place.badge === null || place.badge === undefined || place.badge === 0 || place.badge === '' ? null : String(place.badge);
        return (
          <Press key={place.route} testID={place.testID ?? `bar.${place.route}`} role="tab" selected={place.active} label={badge ? `${place.label}, ${badge}` : place.label} onPress={() => onGo(place.route)} style={[{ minHeight: 56, minWidth: 0 }, two ? { width: '50%' } : { flex: 1 }]}>
            <View style={{ alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 6, paddingHorizontal: 6 }}>
              {/* not only colour: the place one is in has a mark */}
              {mark === 'line' ? <View aria-hidden style={{ height: 3, width: 28, borderRadius: 2, backgroundColor: place.active ? (plain ? theme.tone.main : theme.tone[letters]) : 'transparent' }} /> : null}
              {place.icon ? (
                <View style={{ paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999, backgroundColor: pill ? theme.tone[surface === 'main' || surface === 'band' ? 'second' : 'main'] : 'transparent' }}>
                  {typeof place.icon === 'string' ? <Icon name={place.icon} tone={sign} size={22} /> : place.icon}
                </View>
              ) : null}
              <Txt role="note" tone={letters} align="center" style={place.active ? { fontWeight: '700' } : null}>{place.label}</Txt>
              {badge ? (
                <View style={{ position: 'absolute', top: 6, end: 8, minWidth: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: theme.tone.main, alignItems: 'center' }}>
                  <Txt role="note" tone="onMain">{badge}</Txt>
                </View>
              ) : null}
            </View>
          </Press>
        );
      })}
    </View>
  );
  if (!floating) return bar;
  return <View style={{ backgroundColor: theme.tone.ground, paddingHorizontal: theme.space(2), paddingTop: theme.space(0.5), paddingBottom: Math.max(insets.bottom, theme.space(1)) }}>{bar}</View>;
}
