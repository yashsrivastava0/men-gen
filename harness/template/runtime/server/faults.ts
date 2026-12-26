/** Failures and delays a test asks for. '' loses the answer after saving, '!' is a crash, anything else is that code. */
export interface Faults {
  set(call: string, code: string, times?: number): void; take(call: string): string | null; delay(call: string, ms: number): void; delayOf(call: string): number;
  clear(): void; list(): { call: string; code: string; times: number | null }[];
}
export function createFaults(): Faults {
  let faults: { call: string; code: string; times: number | null }[] = [];
  const delays = new Map<string, number>();
  return {
    // no `times`: until it is cleared; 0 clears it
    set(call, code, times) { faults = faults.filter((f) => f.call !== call || f.code !== code); if (times !== 0) faults.push({ call, code, times: times ?? null }); },
    take(call) {
      const f = faults.find((x) => x.call === call);
      if (!f) return null;
      if (f.times !== null && --f.times <= 0) faults = faults.filter((x) => x !== f);
      return f.code;
    },
    delay(call, ms) { if (ms > 0) delays.set(call, ms); else delays.delete(call); },
    delayOf: (call) => delays.get(call) ?? 0,
    clear() { faults = []; delays.clear(); },
    list: () => faults.map((f) => ({ ...f })),
  };
}
