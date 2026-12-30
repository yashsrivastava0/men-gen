/** The ring around what the keyboard is on (web, and a phone with a keyboard). A touch or a mouse click shows none. */
import { useState } from 'react';
import { Platform, type ViewStyle } from 'react-native';
import { useTheme } from '@theme';

function reachedByKeyboard(event: unknown): boolean {
  if (Platform.OS !== 'web') return true;
  const target = (event as { target?: { matches?: (selector: string) => boolean } }).target;
  return target?.matches?.(':focus-visible') ?? false;
}

export function useFocusRing(always = false) {
  const theme = useTheme();
  const [on, setOn] = useState(false);
  const ring: ViewStyle = on
    ? { outlineStyle: 'solid', outlineWidth: 2, outlineColor: theme.tone.focus, outlineOffset: 2 }
    : { outlineWidth: 0 };
  return { on, ring, onFocus: (event: unknown) => setOn(always || reachedByKeyboard(event)), onBlur: () => setOn(false) };
}
