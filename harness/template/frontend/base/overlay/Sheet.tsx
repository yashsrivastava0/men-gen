/**
 * Sheet and Dialog on a phone. The Sheet is the phone's own bottom sheet (TrueSheet): it is dragged and swiped away as
 * the phone's users know it, and moves by itself (`motion` is for the web). The web preview has Sheet.web.tsx.
 */
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useTheme } from '@theme';
import { Overlay, type SheetProps } from './Overlay';

export type { SheetProps };

export function Sheet(p: SheetProps) {
  const theme = useTheme();
  const sheet = useRef<TrueSheet>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const open = useRef(p.open);
  const told = useRef(p.open); // what the native sheet was last told
  const [first] = useState(p.open ? 0 : -1);
  // as with a Modal: what is inside lives only while the sheet can be seen
  const [there, setThere] = useState(p.open);
  if (p.open && !there) setThere(true);
  useEffect(() => {
    open.current = p.open;
    if (told.current === p.open) return;
    told.current = p.open;
    void (p.open ? sheet.current?.present() : sheet.current?.dismiss())?.catch(() => undefined);
  }, [p.open]);
  const gone = () => {
    if (!open.current) { setThere(false); return; } // the app closed it itself
    told.current = false;
    p.onClose();
  };
  const room = { paddingHorizontal: theme.space(1), gap: theme.space(1) };
  return (
    <TrueSheet
      ref={sheet}
      detents={['auto']}
      initialDetentIndex={first}
      dismissible={!p.held}
      grabber={!p.held}
      cornerRadius={theme.radius.l}
      {...(p.className?.includes('bg-') ? {} : { backgroundColor: theme.tone.card })}
      {...(p.scroll === false ? {} : { scrollableRef: scroll })}
      {...(p.foot && there ? { footer: <View style={{ ...room, paddingBottom: theme.space(1) }}>{p.foot}</View> } : {})}
      onDidDismiss={gone}
    >
      {there ? (
        <View testID={p.testID} role="dialog" aria-label={p.label} className={p.className} style={[room, { paddingTop: theme.space(2), paddingBottom: theme.space(1) }, p.style]}>
          {p.scroll === false ? p.children : <ScrollView ref={scroll} nestedScrollEnabled keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: theme.space(1) }}>{p.children}</ScrollView>}
        </View>
      ) : null}
    </TrueSheet>
  );
}

export const Dialog = (props: SheetProps) => <Overlay {...props} place="middle" />;
