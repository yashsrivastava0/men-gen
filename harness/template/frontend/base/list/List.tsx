/**
 * A long list: FlashList on the phone, React Native's own FlatList on the web (steadier there). The key is the entity's ID,
 * a row's test ID is `<rowID>:<entity ID>`, the next page is asked for once, and rows wait before they move up.
 */
import { FlashList } from '@shopify/flash-list';
import { useRef, type ReactElement, type ReactNode } from 'react';
import { FlatList, Platform, RefreshControl, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';
import { itemId } from '../ids';
import { usePageScroll } from '../layout/page';
import { useHeldRows, type HeldRow } from './held-rows';
import { RowMotion } from './RowMotion';

export interface ListProps<T> {
  /** the book's ID of the list, when its sheet names one */
  testID?: string;
  items: readonly T[];
  /** the entity's ID */
  keyOf: (item: T) => string;
  row: (item: T, place: number) => ReactNode;
  /** book ID of one row; the row's test ID is `<rowID>:<entity ID>`. None: the row gets no test ID */
  rowID?: string;
  head?: ReactElement | null;
  foot?: ReactElement | null;
  /** in place of the rows when there are none */
  empty?: ReactElement | null;
  /** asked once for each length of the list, when the end comes near */
  onEnd?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** distance between rows, in steps of the look's spacing */
  gap?: number;
  /** something other than the items that changes how rows look */
  extra?: unknown;
  /** how long a touched row keeps its place after it is gone; 1000 by the book's rule */
  holdMs?: number;
  /** the list is short and lies in a screen that scrolls itself: all rows are drawn, nothing scrolls here */
  inScreen?: boolean;
  label?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: ViewStyle;
}

export function List<T>({ testID, items, keyOf, row, rowID, head, foot, empty, onEnd, onRefresh, refreshing = false, gap = 0, extra, holdMs, inScreen, label, className, style, contentStyle }: ListProps<T>) {
  const theme = useTheme();
  const { rows, touched } = useHeldRows(items, keyOf, holdMs);
  const pageScroll = usePageScroll();
  const askedAt = useRef(-1);
  const space = theme.space(gap);
  // Keys already drawn: a row arrives once, not again each time the list draws it anew while scrolling.
  const seen = useRef(new Set<string>());

  const draw = ({ item: held, index }: { item: HeldRow<T>; index: number }) => (
    <View
      testID={rowID ? itemId(rowID, held.key) : undefined}
      role="listitem"
      aria-hidden={held.leaving || undefined}
      onTouchStart={() => touched(held.key)}
      onPointerDown={() => touched(held.key)}
      {...({ onKeyDown: () => touched(held.key) } as object)}
      style={{ paddingTop: index === 0 ? 0 : space, pointerEvents: held.leaving ? 'none' : 'auto' }}
    >
      <RowMotion seen={seen.current} id={held.key} place={index} leaving={held.leaving}>{row(held.item, index)}</RowMotion>
    </View>
  );
  const atEnd = onEnd
    ? () => {
        if (rows.length === 0 || askedAt.current === items.length) return;
        askedAt.current = items.length;
        onEnd();
      }
    : undefined;

  if (inScreen) {
    return (
      <View testID={testID} role="list" aria-label={label} className={className} style={[style, contentStyle]}>
        {head}
        {rows.length === 0 ? empty : rows.map((held, index) => <View key={held.key}>{draw({ item: held, index })}</View>)}
        {foot}
      </View>
    );
  }
  const shared = {
    testID, data: rows, renderItem: draw, keyExtractor: (held: HeldRow<T>) => held.key, extraData: extra,
    ListHeaderComponent: head ?? undefined, ListFooterComponent: foot ?? undefined, ListEmptyComponent: empty ?? undefined,
    onEndReached: atEnd, onEndReachedThreshold: 0.5, keyboardShouldPersistTaps: 'handled' as const,
    refreshControl: onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.tone.onGround} /> : undefined,
    contentContainerStyle: contentStyle,
    ...(pageScroll ? {
      scrollEventThrottle: 16,
      onScroll: ({ nativeEvent: at }: NativeSyntheticEvent<NativeScrollEvent>) => pageScroll(at.contentOffset.y, at.contentSize.height - at.layoutMeasurement.height),
    } : {}),
  };
  return (
    <View role="list" aria-label={label} className={className} style={[{ flex: 1 }, style]}>
      {Platform.OS === 'web' ? <FlatList {...shared} style={{ flex: 1 }} /> : <FlashList {...shared} />}
    </View>
  );
}
