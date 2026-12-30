/**
 * "Point at something" (design 8.4): the preview page of the harness frames the app and posts `mde:pick`. While it is on,
 * a tap is not given to the app: the screen and the element's test ID are posted back as `mde:picked`. Web only.
 */

/** Only the harness's own page, on this computer, may ask. */
const LOCAL = new Set(['127.0.0.1', 'localhost']);
/** A press is these, in this order; the app must see none of them while one is being pointed at. */
const PRESS = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'] as const;

const fromThisComputer = (origin: string): boolean => {
  try {
    return LOCAL.has(new URL(origin).hostname);
  } catch {
    return false;
  }
};

/** `screen` answers the ID of the screen in front. The answer goes only to the page that asked. */
export function listenForPick(page: Window, screen: () => string): () => void {
  let asker: string | null = null; // the origin that asked, while pointing is on

  const message = (e: MessageEvent) => {
    const data = e.data as { type?: unknown; on?: unknown } | null;
    if (page.parent === page || e.source !== page.parent || data?.type !== 'mde:pick' || !fromThisComputer(e.origin)) return;
    asker = data.on === true ? e.origin : null;
  };
  const press = (e: Event) => {
    if (!asker) return;
    e.stopImmediatePropagation();
    // No focus, no link, no form: the tap only points. A touch keeps its default, or no click would follow it.
    if (e.type === 'mousedown' || e.type === 'click') e.preventDefault();
    if (e.type !== 'click') return;
    const at = (e.target as Element | null)?.closest?.('[data-testid]')?.getAttribute('data-testid');
    const front = screen();
    page.parent.postMessage({ type: 'mde:picked', screen: front, element: at ?? front }, asker);
    asker = null;
  };

  page.addEventListener('message', message);
  for (const type of PRESS) page.addEventListener(type, press, true); // on the window, so before React and the gestures
  return () => {
    page.removeEventListener('message', message);
    for (const type of PRESS) page.removeEventListener(type, press, true);
  };
}
