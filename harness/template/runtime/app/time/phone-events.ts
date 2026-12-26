/** What the phone tells: the app goes out of sight or comes back, the internet goes or returns. */
import { AppState } from 'react-native';
import * as Network from 'expo-network';
import { runtime } from '../the-runtime';

let open = true;
const watchers = new Set<() => void>();
export const appOpen = { get: () => open, subscribe: (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; } };
export function setAppOpen(to: boolean): void {
  if (to === open) return;
  open = to;
  if (to) runtime.show(); else runtime.hide();
  for (const w of [...watchers]) w();
}
export function listenToPhone(): () => void {
  const state = AppState.addEventListener('change', (s) => { if (s === 'active') setAppOpen(true); else if (s === 'background') setAppOpen(false); });
  const says = (s: Network.NetworkState) => runtime.internet.phoneSays(s.isConnected !== false);
  const net = Network.addNetworkStateListener(says);
  void Network.getNetworkStateAsync().then(says).catch(() => {}); // unknown: we go on as if there is internet, a call will tell
  return () => { state.remove(); net.remove(); };
}
