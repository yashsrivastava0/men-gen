/** Short messages at the edge of the screen, and what the screen reader says. Drawn by frontend/base. */
import { AccessibilityInfo, Platform } from 'react-native';
import { host } from '../moving/host';
import { createStore } from '../moving/store';

export type ToastKind = 'plain' | 'good' | 'bad';
export interface Toast { id: number; text: string; kind: ToastKind; testID?: string }

const toasts = createStore<readonly Toast[]>([]);
/** The web has no announcement of its own: the toast host shows this text in a live region. */
export const spoken = createStore<{ n: number; text: string }>({ n: 0, text: '' });
let last = 0;

/** Tells the screen reader what changed; with `show` it also stands on the screen for a few seconds. */
export function announce(text: string, o: { show?: boolean; kind?: ToastKind; testID?: string; ms?: number } = {}): void {
  if (!text) return;
  if (Platform.OS === 'web') spoken.set((s) => ({ n: s.n + 1, text }));
  else AccessibilityInfo.announceForAccessibility(text);
  if (o.show) {
    const id = ++last;
    toasts.set((all) => [...all.slice(-2), { id, text, kind: o.kind ?? 'plain', ...(o.testID ? { testID: o.testID } : {}) }]);
    host.after(o.ms ?? 4000, () => closeToast(id));
  }
}
export const closeToast = (id: number) => toasts.set((all) => all.filter((t) => t.id !== id));
export const dropToasts = () => toasts.set([]);
/** For the toast host of frontend/base. */
export const useToasts = () => ({ toasts: toasts.useValue(), spoken: spoken.useValue(), close: closeToast });

export interface ShownMessage { key: string; testID?: string; text: string; tone: 'plain' | 'success' | 'error'; close(): void }
const tones = { plain: 'plain', good: 'success', bad: 'error' } as const;
/** The same list in the shape the ready message bar of frontend/base draws. */
export const useShownMessages = (): ShownMessage[] => toasts.useValue().map((t) => ({
  key: String(t.id), text: t.text, tone: tones[t.kind], close: () => closeToast(t.id), ...(t.testID ? { testID: t.testID } : {}),
}));
