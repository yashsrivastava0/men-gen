/** @server: what a file in shared/calls may import. */
import type { Tables } from '@generated/types';
import type * as store from './store/contract';

export { handle } from './handle';
export type { CommonCode } from './handle';
export type { Handler, Job, Later, Me, Send } from './types';
export type Tx = store.Tx<Tables>;
export type Read = store.Read<Tables>;
/** `catch (e) { if (isNotUnique(e, 'name')) return fail('name_taken'); throw e }` */
export { isNotUnique } from './store/contract';
/** plain date and time sums; zones by name */
export { addDays, addSeconds, dayIn, daysBetween, momentIn, timeIn } from './times';
