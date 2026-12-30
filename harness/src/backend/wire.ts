/** The two shapes of the app's wire this part reads. Same fields as template/runtime/contract.ts, which the harness cannot import. */
export interface Envelope { ok: boolean; code: string; value: unknown; requestId: string; now: string; data: string }
export interface CallLogRow { n: number; user: string; call: string; values: Record<string, unknown> }
