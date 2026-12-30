/** `shared.<name>` and `useShared('<name>')`: the shared values, typed from the book. */
import { useSyncExternalStore } from 'react';
import { sharedSpecs } from '@generated/shared-values';
import type { SharedName, SharedTypes } from '@generated/shared-values';
import { runtime } from '../the-runtime';

export interface SharedValue<T> { get(): T | null; set(part: Partial<{ [K in keyof T]: T[K] | null }>): void; empty(): void }
export const shared = Object.fromEntries(Object.keys(sharedSpecs).map((name) => [name, {
  get: () => runtime.shared.get(name),
  set: (part: Record<string, unknown>) => runtime.shared.set(name, part),
  empty: () => runtime.shared.empty(name),
}])) as unknown as { readonly [K in SharedName]: SharedValue<SharedTypes[K]> };

export function useShared<K extends SharedName>(name: K): SharedTypes[K] | null {
  const get = () => runtime.shared.get(name) as SharedTypes[K] | null;
  return useSyncExternalStore((w) => runtime.shared.subscribe(name, w), get, get);
}
/** All shared values as they are now, for the gate and link rules. */
export const sharedNow = (): Record<string, unknown> => Object.fromEntries(runtime.shared.names().map((n) => [n, runtime.shared.get(n)]));
