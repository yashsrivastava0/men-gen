/** What every phone ability answers. */
import type { Result } from '../../contract';

export type Permission = 'not_asked' | 'granted' | 'denied' | 'blocked' | 'unavailable';
export type PhoneCode = 'not_available' | 'not_allowed' | 'cancelled' | 'failed';
export type PhoneResult<T = null> = Result<T, PhoneCode>;
export interface Picked { uri: string; name: string; type: string; width?: number; height?: number; size?: number }

export const yes = <T>(value: T): PhoneResult<T> => ({ ok: true, value });
export const no = (code: PhoneCode, why?: string): PhoneResult<never> =>
  ({ ok: false, code, value: why ? { why } : null });

/** Nothing here throws: a bug of a phone library becomes `failed`. */
export async function safely<T>(job: () => Promise<PhoneResult<T>>): Promise<PhoneResult<T>> {
  try {
    return await job();
  } catch (error) {
    return no('failed', error instanceof Error ? error.message : String(error));
  }
}

export function permissionOf(p: { granted: boolean; canAskAgain: boolean; status: string }): Permission {
  if (p.granted) return 'granted';
  if (p.status === 'undetermined') return 'not_asked';
  return p.canAskAgain ? 'denied' : 'blocked';
}

/** How often the app asked the phone about each ability: a test reads it to know which touch needs a permission. */
const times = new Map<string, number>();
export const noted = (ability: string): void => { times.set(ability, (times.get(ability) ?? 0) + 1); };
export const consulted = (): Record<string, number> => Object.fromEntries(times);

/** Answers forced by a test or the demo panel, by ability name. */
const forced = new Map<string, Permission>();
export function forcePermission(ability: string, answer: 'granted' | 'denied' | 'undetermined'): void {
  forced.set(ability, answer === 'undetermined' ? 'not_asked' : answer === 'denied' ? 'blocked' : 'granted');
}
export const clearForced = () => forced.clear();

export interface Asked { status(): Promise<Permission>; ask(): Promise<Permission> }
export function permission(ability: string, status: () => Promise<Permission>, ask: () => Promise<Permission>): Asked {
  const guard = async (job: () => Promise<Permission>): Promise<Permission> => {
    try {
      return await job();
    } catch {
      return 'unavailable';
    }
  };
  return {
    status: () => {
      noted(ability);
      return forced.has(ability) ? Promise.resolve(forced.get(ability) ?? 'unavailable') : guard(status);
    },
    ask: () => {
      noted(ability);
      const set = forced.get(ability);
      if (set === 'not_asked') forced.set(ability, 'granted');
      return set ? Promise.resolve(forced.get(ability) ?? 'unavailable') : guard(ask);
    },
  };
}
