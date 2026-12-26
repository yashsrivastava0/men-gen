/** Vendor error -> our name, by the code inside the error, never by the HTTP status alone (design 6.12). */
import type { VendorProblem } from '../contracts/index.ts';

const has = (text: string, ...parts: RegExp[]): boolean => parts.some((p) => p.test(text));

export function sortProblem(message: { stopReason?: string; errorMessage?: string; rawStopReason?: string; provider?: string } | Error): VendorProblem {
  const failed = message instanceof Error ? { errorMessage: message.message } : message;
  if ('stopReason' in failed && failed.stopReason === 'aborted') return 'aborted';
  const text = failed.errorMessage ?? '';
  const raw = 'rawStopReason' in failed ? (failed.rawStopReason ?? '') : '';
  if (has(text, /^error silent/)) return 'try_again';
  if (has(text, /^error outage/)) return 'offline';
  if (has(text, /^error budget/)) return 'billing';
  if (has(text, /^error key/)) return 'key';
  if (has(text, /^error (harness|config)/)) return 'bad_request';
  if (/refusal|content_filter/.test(raw) || has(text, /refused to complete the request/i, /content_filter|content_policy|"refusal"/i, /stopped with: (sensitive|safety|prohibited)/i)) return 'refused';
  if (has(text, /ramp/i)) return 'ramp';
  // Some vendors use this code for tokens a minute, not for money.
  if (has(text, /insufficient_quota/i)) return failed.provider !== undefined && /qwen/i.test(String(failed.provider)) ? 'try_again' : 'billing';
  if (has(text, /enforced_spend_limit_reached/i, /specified API usage limits/i, /billing/i, /credit balance/i, /insufficient.?balance/i, /no balance/i, /(?<![\w.])402(?!\w)/)) return 'billing';
  if (has(text, /authentication_error|permission_error|invalid_api_key|api key not valid|incorrect api key/i, /(?<![\w.])40[13](?!\w)/)) return 'key';
  if (has(text, /model_context_window_exceeded|context_length_exceeded|request_too_large/i, /prompt (is )?too long/i, /exceeds the context window/i, /maximum context length/i, /input token count.*exceeds/i, /(?<![\w.])413(?!\w)/)) return 'too_long';
  if (has(text, /rate.?limit|too many requests|slow_down|overloaded|resource_?exhausted/i, /(?<![\w.])(429|408|409|500|502|503|504|529)(?!\w)/, /api_error|server.?error|internal.?error|unavailable/i, /ended (before|without)|stream was interrupted|terminated|timed? ?out/i, /schema_enforcement_failed/)) return 'try_again';
  if (has(text, /connection|network|fetch failed|socket|ECONN|ENOTFOUND|EAI_AGAIN|EPIPE|ETIMEDOUT/i)) return 'offline';
  return 'bad_request';
}

/** What the server asked for, else 1 s doubling with jitter. null: do not wait, go to the backup or stop. */
export function waitMs(problem: VendorProblem, attempt: number, message: string, retry: { per_request: number; first_wait_s: number; max_wait_s: number }, jitter: number): number | null {
  if (problem !== 'try_again' && problem !== 'ramp' && problem !== 'offline') return null;
  if (/^error outage/.test(message) || attempt > retry.per_request) return null;
  const asked = /\[retry after (\d+) ms\]/.exec(message)?.[1];
  const wait = asked ? Number(asked) : retry.first_wait_s * 1000 * 2 ** (attempt - 1) * (problem === 'ramp' ? 4 : 1) * (0.75 + jitter * 0.5);
  return wait > retry.max_wait_s * 1000 ? null : Math.ceil(wait);
}
