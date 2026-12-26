/**
 * A part that is made later than the part that needs it (gate <-> requests, checks <-> trials).
 * `late.part` can be handed over at once; it answers with the real part from the moment `bind` was called.
 */
import { HarnessError } from '../core/index.ts';

export interface Late<T extends object> { readonly part: T; bind(real: T): T; get(): T }

export function late<T extends object>(name: string): Late<T> {
  let bound: T | null = null;
  const get = (): T => {
    if (!bound) throw new HarnessError('harness', `The part "${name}" was used before it was made. Bind it in src/compose/index.ts first.`);
    return bound;
  };
  const part = new Proxy({} as T, {
    get(_empty, key) {
      const real = get();
      const value = Reflect.get(real, key) as unknown;
      return typeof value === 'function' ? value.bind(real) : value;
    },
    has: (_empty, key) => Reflect.has(get(), key),
  });
  return {
    part,
    get,
    bind(real) {
      if (bound) throw new HarnessError('harness', `The part "${name}" was bound twice.`);
      bound = real;
      return real;
    },
  };
}
