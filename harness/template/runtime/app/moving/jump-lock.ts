/** The same jump twice during one screen change is ignored (design 3.2). Pure. */
export function createJumpLock(windowMs = 600) {
  let last = '';
  let until = 0;
  return {
    /** true: do the jump */
    take(address: string, nowMs: number): boolean {
      if (address === last && nowMs < until) return false;
      last = address;
      until = nowMs + windowMs;
      return true;
    },
    /** the new screen stands: the next touch counts again */
    arrived(): void {
      last = '';
      until = 0;
    },
  };
}
