/**
 * The bar of the main places. It knows no route by itself: it draws the places it is given and says which one was touched.
 * An app with its own bar (a kit component named PlaceBar or Bar) replaces it with the same props.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@theme';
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

export interface BarProps { places: readonly BarPlace[]; onGo: (route: string) => void; /** what a screen reader calls the bar */ label?: string; className?: string; style?: StyleProp<ViewStyle> }

export function Bar({ places, onGo, label, className, style }: BarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  if (places.length === 0) return null;
  // With very large letters five words do not fit side by side: they stand two by two.
  const two = theme.largeText && places.length > 2;
  return (
    <View role="tablist" aria-label={label} className={className} style={[{ flexDirection: 'row', flexWrap: two ? 'wrap' : 'nowrap', paddingBottom: Math.max(insets.bottom, 4), paddingHorizontal: 4, borderTopWidth: 1, borderColor: theme.tone.line }, className?.includes('bg-') ? null : { backgroundColor: theme.tone.ground }, style]}>
      {places.map((place) => {
        const tone = place.active ? 'onGround' : 'quiet';
        const badge = place.badge === null || place.badge === undefined || place.badge === 0 || place.badge === '' ? null : String(place.badge);
        return (
          <Press key={place.route} testID={place.testID ?? `bar.${place.route}`} role="tab" selected={place.active} label={badge ? `${place.label}, ${badge}` : place.label} onPress={() => onGo(place.route)} style={[{ minHeight: 56, minWidth: 0 }, two ? { width: '50%' } : { flex: 1 }]}>
            <View style={{ alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 6, paddingHorizontal: 6 }}>
              {/* not only colour: the place one is in has a mark above it */}
              <View aria-hidden style={{ height: 3, width: 28, borderRadius: 2, backgroundColor: place.active ? theme.tone.main : 'transparent' }} />
              {typeof place.icon === 'string' ? <Icon name={place.icon} tone={tone} /> : place.icon}
              <Txt role="note" tone={tone} align="center" style={place.active ? { fontWeight: '700' } : null}>{place.label}</Txt>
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
}
