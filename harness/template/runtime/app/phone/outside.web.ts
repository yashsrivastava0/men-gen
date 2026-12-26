/** Web stand-ins: the browser's share and clipboard when it has them; no haptics. */
import { no, safely, yes } from './types';

const hasShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';
export const share = {
  /** `not_available`: show the text with "Copy" */
  text: (m: { text: string; url?: string; title?: string }) => safely<{ known: boolean }>(async () => {
    if (!hasShare()) return no('not_available');
    try {
      await navigator.share({ text: m.text, ...(m.url ? { url: m.url } : {}), ...(m.title ? { title: m.title } : {}) });
      return yes({ known: true });
    } catch {
      return no('cancelled');
    }
  }),
  file: (_uri: string, _type?: string) => safely<{ known: boolean }>(async () => no('not_available')),
};
export const clipboard = {
  copy: (text: string) => safely<null>(async () => {
    if (!navigator.clipboard) return no('not_available', 'the browser allows this only on https or localhost');
    await navigator.clipboard.writeText(text);
    return yes(null);
  }),
};
export const open = {
  link: (address: string) => safely<null>(async () => {
    if (!/^https?:\/\//i.test(address)) return no('failed', 'only web addresses');
    window.open(address, '_blank', 'noopener');
    return yes(null);
  }),
  mail: (m: { to: string; subject?: string; text?: string }) => safely<null>(async () => {
    window.location.href = mailAddress(m);
    return yes(null);
  }),
  call: (number: string) => safely<null>(async () => {
    window.location.href = `tel:${number.replace(/[^\d+*#]/g, '')}`;
    return yes(null);
  }),
  settings: () => safely<null>(async () => no('not_available')),
};
export function mailAddress(m: { to: string; subject?: string; text?: string }): string {
  const parts = [m.subject ? `subject=${encodeURIComponent(m.subject)}` : '', m.text ? `body=${encodeURIComponent(m.text)}` : ''].filter(Boolean);
  return `mailto:${encodeURIComponent(m.to).replace('%40', '@')}${parts.length ? `?${parts.join('&')}` : ''}`;
}
export const haptics = { tap: (): void => undefined, play: (_kind: 'light' | 'medium' | 'good' | 'bad' = 'light'): void => undefined };
