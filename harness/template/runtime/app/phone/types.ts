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
    status: () => (forced.has(ability) ? Promise.resolve(forced.get(ability) ?? 'unavailable') : guard(status)),
    ask: () => {
      const set = forced.get(ability);
      if (set === 'not_asked') forced.set(ability, 'granted');
      return set ? Promise.resolve(forced.get(ability) ?? 'unavailable') : guard(ask);
    },
  };
}
