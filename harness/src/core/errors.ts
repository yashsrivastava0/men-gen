/** Every expected failure inside the harness. `code` is stable, `message` is plain words. */
export class HarnessError extends Error {
  readonly code: string;
  readonly detail: Record<string, unknown>;
  constructor(code: string, message: string, detail: Record<string, unknown> = {}) {
    super(message);
    this.name = 'HarnessError';
    this.code = code;
    this.detail = detail;
  }
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Tells the compiler and the reader that a case cannot happen. */
export function never(value: never): never {
  throw new HarnessError('harness', `Unexpected value: ${JSON.stringify(value)}`);
}
