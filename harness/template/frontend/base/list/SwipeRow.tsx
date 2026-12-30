/** A row with actions behind it. A swipe shows them, and so does a button that is always there, for those who cannot or do not swipe. */
import { useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useTheme } from '@theme';
import { Menu, type MenuItem } from '../overlay/Menu';
import { ButtonBase } from '../press/ButtonBase';
import { IconButton } from '../press/IconButton';

export interface SwipeRowProps {
  /** test ID of the button that shows the actions, with the entity: `SCR-006.more:task-1` */
  testID: string;
  children: ReactNode;
  actions: readonly MenuItem[];
  /** the button that does the same as the swipe: its sign and its name, which names the row too */
  moreIcon: ReactNode;
  moreLabel: string;
}

export function SwipeRow({ testID, children, actions, moreIcon, moreLabel }: SwipeRowProps) {
  const theme = useTheme();
  const swipe = useRef<SwipeableMethods | null>(null);
  const [open, setOpen] = useState(false);
  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>{children}</View>
      <IconButton testID={testID} label={moreLabel} icon={moreIcon} expanded={open} onPress={() => setOpen(true)} />
    </View>
  );
  return (
    <>
      {Platform.OS === 'web' ? row : (
        <ReanimatedSwipeable
          ref={swipe}
          overshootRight={false}
          renderRightActions={() => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space(0.25), paddingHorizontal: theme.space(0.25) }}>
              {actions.map((action) => (
                <ButtonBase key={action.testID} testID={`${action.testID}.swiped`} label={action.label} icon={action.icon} wide={false} showReason={false} blocked={action.blocked} fill={action.danger ? 'error' : 'second'}
                  onPress={() => { swipe.current?.close(); return action.onPress(); }} />
              ))}
            </View>
          )}
        >
          {row}
        </ReanimatedSwipeable>
      )}
      <Menu testID={`${testID}.menu`} open={open} onClose={() => setOpen(false)} label={moreLabel} items={actions} />
    </>
  );
}
