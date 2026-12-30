/** A very small store with a hook, used by the shell's own state (front screen, toasts, questions, look). */
import { useSyncExternalStore } from 'react';

export interface SmallStore<T> {
  get(): T;
  set(next: T | ((now: T) => T)): void;
  subscribe(fn: () => void): () => void;
  /** The name starts with `use` and more, or the React Compiler does not see a hook and calls it only once. */
  useValue(): T;
}

export function createStore<T>(start: T): SmallStore<T> {
  let value = start;
  const listeners = new Set<() => void>();
  const get = () => value;
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };
  return {
    get,
    subscribe,
    set(next) {
      const after = typeof next === 'function' ? (next as (now: T) => T)(value) : next;
      if (Object.is(after, value)) return;
      value = after;
      for (const fn of [...listeners]) fn();
    },
    useValue: () => useSyncExternalStore(subscribe, get, get),
  };
}
