/** Whether the phone has internet. A test switch wins over what the phone says; "server_down" is still internet. */
export type InternetSwitch = 'on' | 'off' | 'server_down' | null;
export function createInternet() {
  let real = true;
  let forced: InternetSwitch = null;
  const watchers = new Set<() => void>();
  const online = () => (forced === null ? real : forced !== 'off');
  const change = (fn: () => void) => { const before = online(); fn(); if (online() !== before) for (const w of [...watchers]) w(); };
  return {
    online,
    reachable: () => online() && forced !== 'server_down',
    phoneSays: (on: boolean) => change(() => { real = on; }),
    force: (to: InternetSwitch) => change(() => { forced = to; }),
    subscribe: (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; },
  };
}
export type Internet = ReturnType<typeof createInternet>;
