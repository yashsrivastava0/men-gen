/** Stops leaving a screen while something unsaved stands there: Android back, swipe, `go` and the web's back. */
import { useNavigation, usePreventRemove } from 'expo-router';
import { useRef } from 'react';
import { host } from './host';

/** `useLeaveGuard(dirty, () => ask('task_write.asks'))`: asks first; leaves only after yes. */
export function useLeaveGuard(dirty: boolean, ask: () => Promise<boolean>): void {
  const navigation = useNavigation();
  const asking = useRef(false);
  usePreventRemove(dirty, ({ data }: { data: { action: unknown } }) => {
    if (asking.current) return;
    asking.current = true;
    ask()
      .then((yes) => {
        if (yes) navigation.dispatch(data.action as Parameters<typeof navigation.dispatch>[0]);
      })
      .catch((error: unknown) => host.log('leave_guard_failed', { error: String(error) }))
      .finally(() => {
        asking.current = false;
      });
  });
}
