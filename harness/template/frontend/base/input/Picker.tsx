/** One of many options, chosen in a sheet; with a search field when `searchLabel` is given. */
import { useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { useTheme } from '@theme';
import { itemId } from '../ids';
import { Txt } from '../layout/Txt';
import { Sheet } from '../overlay/Sheet';
import { Press } from '../press/Press';
import { Search } from './kinds';
import type { Option } from './marks';
import { Opener, type OpenerProps } from './Opener';

export interface PickerProps<V extends string = string> extends Omit<OpenerProps, 'shown'> {
  options: readonly Option<V>[];
  value: V | null;
  onChange: (value: V) => void;
  searchLabel?: string;
  /** shown when the search finds nothing */
  nothingFound?: string;
  option?: (option: Option<V>, on: boolean) => ReactNode;
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function Picker<V extends string>({ options, value, onChange, searchLabel, nothingFound, option: draw, ...opener }: PickerProps<V>) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState('');
  const close = () => { setOpen(false); setWanted(''); };
  const found = wanted.trim() === '' ? options : options.filter((one) => plain(`${one.label} ${one.hint ?? ''}`).includes(plain(wanted.trim())));
  const { testID, label } = opener;
  return (
    <>
      <Opener {...opener} shown={options.find((one) => one.value === value)?.label ?? null} open={open} onOpen={() => setOpen(true)} />
      <Sheet testID={`${testID}.sheet`} open={open} onClose={close} label={label} scroll={false}>
        <Txt role="heading" heading={2}>{label}</Txt>
        {searchLabel ? <Search testID={`${testID}.search`} label={searchLabel} placeholder={searchLabel} value={wanted} onChange={setWanted} /> : null}
        <FlatList
          data={found} keyExtractor={(one) => one.value} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }} accessibilityRole="list" extraData={value}
          ListEmptyComponent={nothingFound ? <Txt tone="quiet">{nothingFound}</Txt> : undefined}
          renderItem={({ item }) => (
            <Press testID={itemId(testID, item.value)} label={item.label} role="radio" checked={item.value === value} blocked={item.blocked} onPress={() => { onChange(item.value); close(); }} style={{ minHeight: 48, borderRadius: theme.corner, paddingHorizontal: theme.space(0.5), borderWidth: 2, borderColor: item.value === value ? theme.tone.main : 'transparent' }}>
              {draw ? draw(item, item.value === value) : (
                <View style={{ paddingVertical: theme.space(0.5) }}>
                  <Txt tone={item.blocked ? 'onDisabled' : 'onCard'}>{item.label}</Txt>
                  {item.blocked || item.hint ? <Txt role="note" tone="quiet">{item.blocked || item.hint}</Txt> : null}
                </View>
              )}
            </Press>
          )}
        />
      </Sheet>
    </>
  );
}
