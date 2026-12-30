/** What a call costs, in whole micro-dollars, rounded up (design 6.13). Our price table is the authority. */
import type { ModelRecord } from '../contracts/index.ts';

export interface Tokens { input: number; output: number; cacheRead: number; cacheWrite: number; cacheWrite1h?: number }

/** Price steps are written with at most three decimals; whole numbers keep the sum exact. */
const thousandths = (n: number): bigint => BigInt(Math.round(n * 1000));

export function costOf(record: ModelRecord, t: Tokens): number {
  const p = record.price;
  const long = Math.min(t.cacheWrite1h ?? 0, t.cacheWrite);
  const inSide = BigInt(t.input) * BigInt(p.input) + BigInt(t.cacheRead) * BigInt(p.read)
    + BigInt(t.cacheWrite - long) * BigInt(p.write_short) + BigInt(long) * BigInt(p.write_long);
  const outSide = BigInt(t.output) * BigInt(p.output); // reasoning is inside output
  const step = record.price_step && t.input + t.cacheRead + t.cacheWrite > record.price_step.above ? record.price_step : null;
  const total = inSide * thousandths(step?.input_times ?? 1) + outSide * thousandths(step?.output_times ?? 1);
  const unit = 1_000_000_000n;
  return Number((total + unit - 1n) / unit);
}

/** The most a request can cost: what the cache holds at the read price, the rest at the dearest input price, a full answer. */
export function worstCase(record: ModelRecord, inputTokens: number, cached: number, output: number): number {
  const read = Math.min(cached, inputTokens);
  const fresh = inputTokens - read;
  const { input, write_short, write_long } = record.price;
  const dearest = Math.max(input, write_short, write_long);
  const rest = dearest === write_long ? { input: 0, cacheWrite: fresh, cacheWrite1h: fresh }
    : dearest === write_short ? { input: 0, cacheWrite: fresh } : { input: fresh, cacheWrite: 0 };
  return costOf(record, { ...rest, output, cacheRead: read });
}

/** Pi's rule: 3.5 characters a token, 4,800 characters a picture. */
export function estimateTokens(messages: readonly unknown[]): number {
  let chars = 0;
  const text = JSON.stringify(messages, (key, value: unknown) => {
    if (value && typeof value === 'object' && (value as { type?: string }).type === 'image') {
      chars += 4800;
      return undefined;
    }
    return key === 'timestamp' || key === 'usage' || key === 'details' ? undefined : value;
  });
  return Math.ceil(((text?.length ?? 0) + chars) / 3.5);
}
