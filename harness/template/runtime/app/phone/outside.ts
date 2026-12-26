/** Share, clipboard, opening a link, mail and phone call, haptics on the phone. */
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
import { no, safely, yes } from './types';

export const share = {
  /** `known: false`: the phone does not say whether it was really shared (Android) */
  text: (m: { text: string; url?: string; title?: string }) => safely<{ known: boolean }>(async () => {
    const r = await Share.share({ message: m.url ? `${m.text}\n${m.url}` : m.text, ...(m.title ? { title: m.title } : {}) });
    if (r.action === Share.dismissedAction) return no('cancelled');
    return yes({ known: Platform.OS === 'ios' });
  }),
  file: (uri: string, type?: string) => safely<{ known: boolean }>(async () => {
    if (!(await Sharing.isAvailableAsync())) return no('not_available');
    await Sharing.shareAsync(uri, type ? { mimeType: type } : {});
    return yes({ known: false });
  }),
};
export const clipboard = {
  copy: (text: string) => safely<null>(async () => ((await Clipboard.setStringAsync(text)) ? yes(null) : no('failed'))),
};
async function openAddress(address: string) {
  if (!(await Linking.canOpenURL(address))) return no('not_available');
  await Linking.openURL(address);
  return yes(null);
}
export const open = {
  link: (address: string) => safely<null>(async () => (/^https?:\/\//i.test(address) ? openAddress(address) : no('failed', 'only web addresses'))),
  /** `not_available`: no mail app; show the address to copy */
  mail: (m: { to: string; subject?: string; text?: string }) => safely<null>(() => openAddress(mailAddress(m))),
  call: (number: string) => safely<null>(() => openAddress(`tel:${number.replace(/[^\d+*#]/g, '')}`)),
  settings: () => safely<null>(async () => {
    await Linking.openSettings();
    return yes(null);
  }),
};
export function mailAddress(m: { to: string; subject?: string; text?: string }): string {
  const parts = [m.subject ? `subject=${encodeURIComponent(m.subject)}` : '', m.text ? `body=${encodeURIComponent(m.text)}` : ''].filter(Boolean);
  return `mailto:${encodeURIComponent(m.to).replace('%40', '@')}${parts.length ? `?${parts.join('&')}` : ''}`;
}
export const haptics = {
  /** one short, light tick */
  tap: (): void => haptics.play('light'),
  /** a small tick; the phone may have it switched off, and that is fine */
  play: (kind: 'light' | 'medium' | 'good' | 'bad' = 'light'): void => {
    const job = kind === 'good' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : kind === 'bad' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
        : Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    job.catch(() => undefined);
  },
};
