/** Expected failures of a tool: `error <code>: <what>. <how to fix>` (design 5.3). */
import type { ToolErrorCode, ToolResult } from '../../contracts/index.ts';

export class ToolFail extends Error {
  readonly code: ToolErrorCode;
  constructor(code: ToolErrorCode, what: string, fix: string) {
    super(`${what.replace(/[.\s]+$/, '')}. ${fix}`);
    this.code = code;
  }
}

export function fail(code: ToolErrorCode, what: string, fix: string): never {
  throw new ToolFail(code, what, fix);
}

export function errorResult(code: ToolErrorCode, message: string): ToolResult {
  return { text: `error ${code}: ${message}`, error: code };
}
