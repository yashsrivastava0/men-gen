/** Around the whole app: listens to the phone while the app runs. */
import { useEffect, type ReactNode } from 'react';
import { listenToPhone } from './time/phone-events';
export function RuntimeProvider({ children }: { children: ReactNode }): ReactNode {
  useEffect(() => listenToPhone(), []);
  return children;
}
