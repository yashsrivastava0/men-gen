/** Named failures and their statuses (design 3.5). */
import type { CallSpec } from '../contract';
import { StoreError } from './store/contract';

export class CallFailure extends Error {
  code: string; value: Record<string, unknown> | null; keep: boolean;
  constructor(code: string, value: Record<string, unknown> | null = null, keep = false) {
    super(code); this.name = 'CallFailure'; this.code = code; this.value = value; this.keep = keep;
  }
}
const COMMON: Record<string, number> = {
  signed_out: 401, wrong_sign_in: 401, not_allowed: 403, not_found: 404, changed_meanwhile: 409, already_exists: 409, not_valid: 422, too_many_tries: 429, failed: 500,
};
export const statusOf = (spec: CallSpec | null, code: string): number => COMMON[code] ?? spec?.errors[code] ?? 409;
export const isKnown = (spec: CallSpec, code: string): boolean => code in COMMON || code in spec.errors;
/** What a fault of ours is called to the app: the book's own name for a broken server, so that its words show; else `failed`. */
export const crashCode = (spec: CallSpec): string => Object.keys(spec.errors).find((code) => spec.errors[code] === 500) ?? 'failed';

/** A store error a handler let through; null means it is a fault of ours. */
export function asFailure(spec: CallSpec, error: unknown): CallFailure | null {
  if (error instanceof CallFailure) return isKnown(spec, error.code) ? error : null;
  if (!(error instanceof StoreError)) return null;
  if (error.code === 'not_found') return new CallFailure('not_found');
  if (error.code === 'not_unique' && 'already_exists' in spec.errors) return new CallFailure('already_exists');
  if (error.code === 'bad_cursor') return new CallFailure('not_valid', { field: error.fields[0] ?? 'after', fields: error.fields });
  return null;
}
