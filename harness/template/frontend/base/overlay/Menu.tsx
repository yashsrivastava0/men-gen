/** A few things one can do with something, in a sheet from below. Choosing one closes it first, then does it. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@theme';
import { Txt } from '../layout/Txt';
import { Press } from '../press/Press';
import { Sheet } from './Sheet';

export interface MenuItem { testID: string; label: string; icon?: ReactNode; danger?: boolean; blocked?: string | null; onPress: () => unknown }
export interface MenuProps { testID: string; open: boolean; onClose: () => void; label: string; items: readonly MenuItem[]; itemClassName?: string }

export function Menu({ testID, open, onClose, label, items, itemClassName }: MenuProps) {
  const theme = useTheme();
  return (
    <Sheet testID={testID} open={open} onClose={onClose} label={label}>
      <Txt role="heading" heading={2}>{label}</Txt>
      <View role="menu">
        {items.map((item) => (
          <Press key={item.testID} testID={item.testID} label={item.label} role="menuitem" blocked={item.blocked} className={itemClassName} onPress={() => { onClose(); return item.onPress(); }} style={{ minHeight: 48 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space(0.75), paddingVertical: theme.space(0.5) }}>
              {item.icon}
              <View style={{ flexShrink: 1 }}>
                <Txt tone={item.blocked ? 'onDisabled' : item.danger ? 'onError' : 'onCard'}>{item.label}</Txt>
                {item.blocked ? <Txt role="note" tone="quiet">{item.blocked}</Txt> : null}
              </View>
            </View>
          </Press>
        ))}
      </View>
    </Sheet>
  );
}
