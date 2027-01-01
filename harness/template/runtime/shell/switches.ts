/** The shell's half of `window.__mde` (contract.ts, MdeSwitches): screen, go, permission, message, look. */
import { setLookSettings } from '@theme';
import type { MdeSwitches } from '../contract';
import { front } from '../app/moving/front';
import { jumpLock, jumpTo } from '../app/moving/go';
import type { Values } from '../app/moving/values';
import { arrive, makeMessage, touch } from '../app/messages';
import { consulted, forcePermission } from '../app/phone/types';
import { switchLook } from '../app/words/look';
import { installSwitches } from './seam';

/** useLook and @theme follow the same switch. */
export function setLook(o: Parameters<MdeSwitches['look']>[0]): void {
  switchLook(o);
  setLookSettings({
    ...(o.dark === undefined ? {} : { dark: o.dark }),
    ...(o.largeText === undefined ? {} : { textScale: o.largeText ? 1.6 : 1 }),
    ...(o.reducedMotion === undefined ? {} : { reducedMotion: o.reducedMotion }),
    ...(o.effects === undefined ? {} : { effects: o.effects ? 'full' as const : 'none' as const }),
  });
}

export const shellSwitches = {
  screen: () => {
    const { screen, route, values } = front.get();
    return { screen, route, values };
  },
  go: (route: string, values: Values = {}, how: { first?: boolean } = {}) => {
    jumpLock.arrived();
    if (!jumpTo(route, values, how)) throw new Error(`No route is named "${route}".`);
  },
  permission: forcePermission,
  consulted,
  message: (id: string, values: Values = {}) => {
    const message = makeMessage(id, values);
    if (!message) throw new Error(`No message has the ID "${id}".`);
    arrive(message);
    touch(message);
  },
  look: setLook,
} satisfies Partial<MdeSwitches>;

export function installShellSwitches(): void {
  installSwitches(shellSwitches);
}
