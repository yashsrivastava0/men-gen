import { monotonicFactory } from 'ulid';
import type { IdPrefix } from '../contracts/index.ts';

const next = monotonicFactory();

/** A sortable ID with a readable prefix: tsk_01JB2X… */
export function newId(prefix: IdPrefix): string {
  return `${prefix}_${next()}`;
}

export function isId(prefix: IdPrefix, value: string): boolean {
  return new RegExp(`^${prefix}_[0-9A-HJKMNP-TV-Z]{26}$`).test(value);
}
